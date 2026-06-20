const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const authRoutes = require('./routes/authRoutes');
const contactRoutes = require('./routes/contactRoutes');
const userRoutes = require('./routes/userRoutes');        // 👈 nuevo
const authMiddleware = require('./middleware/authMiddleware');
const pool = require('./db');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: 'http://localhost:5173',
    methods: ['GET', 'POST'],
  },
});

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));           // 👈 servir archivos estáticos

app.use('/api/auth', authRoutes);
app.use('/api/contacts', contactRoutes);
app.use('/api/users', userRoutes);                         // 👈 rutas de usuario

// Conversaciones
app.get('/api/conversations', authMiddleware, async (req, res) => {
  const myId = req.user.id;
  try {
    const [conversations] = await pool.execute(
      `SELECT 
        u.id, u.username, u.email, u.avatar,
        m.content AS last_message,
        m.created_at AS last_time,
        m.sender_id AS last_sender_id
       FROM users u
       INNER JOIN (
         SELECT 
           CASE WHEN sender_id = ? THEN receiver_id ELSE sender_id END AS other_id,
           MAX(created_at) AS max_time
         FROM messages
         WHERE ? IN (sender_id, receiver_id)
         GROUP BY other_id
       ) last_msg ON u.id = last_msg.other_id
       LEFT JOIN messages m ON (
         (m.sender_id = ? AND m.receiver_id = u.id) OR
         (m.sender_id = u.id AND m.receiver_id = ?)
       ) AND m.created_at = last_msg.max_time
       ORDER BY last_time DESC`,
      [myId, myId, myId, myId]
    );
    res.json(conversations);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener conversaciones' });
  }
});

// Búsqueda de usuarios
app.get('/api/users/search', authMiddleware, async (req, res) => {
  const { q } = req.query;
  if (!q) return res.json([]);
  try {
    const [users] = await pool.execute(
      'SELECT id, username, email, avatar FROM users WHERE (username LIKE ? OR email LIKE ?) AND id != ?',
      [`%${q}%`, `%${q}%`, req.user.id]
    );
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: 'Error al buscar usuarios' });
  }
});

// Historial de mensajes
app.get('/api/messages/:otherUserId', authMiddleware, async (req, res) => {
  const otherUserId = req.params.otherUserId;
  const myId = req.user.id;
  try {
    const [messages] = await pool.execute(
      `SELECT m.*, u.username as sender_name, u.avatar as sender_avatar
       FROM messages m
       JOIN users u ON m.sender_id = u.id
       WHERE (m.sender_id = ? AND m.receiver_id = ?)
          OR (m.sender_id = ? AND m.receiver_id = ?)
       ORDER BY m.created_at ASC`,
      [myId, otherUserId, otherUserId, myId]
    );
    res.json(messages);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener mensajes' });
  }
});

// Estado de usuarios conectados
const onlineUsers = new Map();

io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) return next(new Error('Token no proporcionado'));
  try {
    const user = jwt.verify(token, process.env.JWT_SECRET);
    socket.user = user;
    next();
  } catch (err) {
    next(new Error('Token inválido'));
  }
});

io.on('connection', (socket) => {
  console.log(`✅ Conectado: ${socket.user.username}`);

  socket.join(`user_${socket.user.id}`);
  onlineUsers.set(socket.user.id, socket.id);

  const onlineIds = Array.from(onlineUsers.keys());
  socket.emit('online_users', onlineIds);
  socket.broadcast.emit('user_status', { userId: socket.user.id, status: 'online' });

  socket.on('private_message', async (data) => {
    const senderId = socket.user.id;
    const receiverId = data.to;
    const content = data.content;

    try {
      const [result] = await pool.execute(
        'INSERT INTO messages (sender_id, receiver_id, content) VALUES (?, ?, ?)',
        [senderId, receiverId, content]
      );
      const newMsg = {
        id: result.insertId,
        sender_id: senderId,
        receiver_id: receiverId,
        content,
        created_at: new Date(),
        sender_name: socket.user.username,
        sender_avatar: 'default.png',   // luego se podría obtener el avatar real
      };

      io.to(`user_${receiverId}`).emit('private_message', newMsg);
      socket.emit('private_message', newMsg);
    } catch (error) {
      console.error('Error guardando mensaje:', error);
    }
  });

  socket.on('disconnect', () => {
    console.log(`❌ Desconectado: ${socket.user.username}`);
    onlineUsers.delete(socket.user.id);
    socket.broadcast.emit('user_status', { userId: socket.user.id, status: 'offline' });
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`🚀 Servidor en http://localhost:${PORT}`);
});