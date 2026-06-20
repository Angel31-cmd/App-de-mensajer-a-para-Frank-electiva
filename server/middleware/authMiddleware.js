// server/middleware/authMiddleware.js
const jwt = require('jsonwebtoken');

module.exports = (req, res, next) => {
  // El frontend envía el token en el encabezado Authorization: "Bearer <token>"
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'No se envió token de autenticación' });
  }

  const token = authHeader.split(' ')[1]; // quitamos "Bearer "

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    // Guardamos los datos del usuario en req.user para usarlos después
    req.user = decoded;
    next(); // pasamos a la siguiente función (la ruta)
  } catch (error) {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
};