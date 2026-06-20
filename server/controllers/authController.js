// server/controllers/authController.js
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../db');

// REGISTRO
exports.register = async (req, res) => {
  const { username, email, password } = req.body; // datos enviados desde el frontend
  try {
    // 1. Encriptamos la contraseña con bcrypt (10 rondas de sal)
    const hashedPassword = await bcrypt.hash(password, 10);

    // 2. Insertamos el nuevo usuario en la tabla 'users'
    const [result] = await pool.execute(
      'INSERT INTO users (username, email, password) VALUES (?, ?, ?)',
      [username, email, hashedPassword]
    );

    // 3. Respondemos con los datos del usuario creado (sin la contraseña)
    res.status(201).json({
      id: result.insertId,
      username,
      email,
      avatar: 'default.png'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al registrar usuario' });
  }
};

// INICIO DE SESIÓN
exports.login = async (req, res) => {
  const { email, password } = req.body;
  try {
    // 1. Buscamos el usuario por email
    const [rows] = await pool.execute('SELECT * FROM users WHERE email = ?', [email]);
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Email o contraseña incorrectos' });
    }

    const user = rows[0];

    // 2. Comparamos la contraseña ingresada con la encriptada
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(401).json({ error: 'Email o contraseña incorrectos' });
    }

    // 3. Creamos un token JWT que contiene el id y username del usuario
    const token = jwt.sign(
      { id: user.id, username: user.username },
      process.env.JWT_SECRET,
      { expiresIn: '7d' } // expira en 7 días
    );

    // 4. Enviamos el token y los datos del usuario al frontend
    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        avatar: user.avatar
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al iniciar sesión' });
  }
};