const router = require('express').Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');

// Obtener lista de contactos (no la usaremos directamente, pero la dejamos)
router.get('/', authMiddleware, async (req, res) => {
  try {
    const [contacts] = await pool.execute(
      `SELECT u.id, u.username, u.email, u.avatar
       FROM contacts c
       JOIN users u ON c.contact_id = u.id
       WHERE c.user_id = ?`,
      [req.user.id]
    );
    res.json(contacts);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener contactos' });
  }
});

// Agregar un nuevo contacto (buscando por email o username)
router.post('/add', authMiddleware, async (req, res) => {
  const { identifier } = req.body;
  if (!identifier) return res.status(400).json({ error: 'Se requiere email o username' });

  try {
    const [users] = await pool.execute(
      'SELECT id, username, email, avatar FROM users WHERE (email = ? OR username = ?) AND id != ?',
      [identifier, identifier, req.user.id]
    );
    if (users.length === 0) return res.status(404).json({ error: 'Usuario no encontrado' });

    const contact = users[0];

    const [exists] = await pool.execute(
      'SELECT * FROM contacts WHERE user_id = ? AND contact_id = ?',
      [req.user.id, contact.id]
    );
    if (exists.length > 0) return res.status(400).json({ error: 'Ya tenés agregado a ese usuario' });

    await pool.execute(
      'INSERT INTO contacts (user_id, contact_id) VALUES (?, ?)',
      [req.user.id, contact.id]
    );

    res.status(201).json({ message: 'Contacto agregado', contact });
  } catch (error) {
    res.status(500).json({ error: 'Error al agregar contacto' });
  }
});

// Eliminar contacto
router.delete('/:contactId', authMiddleware, async (req, res) => {
  try {
    await pool.execute(
      'DELETE FROM contacts WHERE user_id = ? AND contact_id = ?',
      [req.user.id, req.params.contactId]
    );
    res.json({ message: 'Contacto eliminado' });
  } catch (error) {
    res.status(500).json({ error: 'Error al eliminar contacto' });
  }
});

module.exports = router;