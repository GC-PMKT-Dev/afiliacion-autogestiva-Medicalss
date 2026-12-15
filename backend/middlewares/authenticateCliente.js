const jwt = require('jsonwebtoken');
const ClienteModel = require('../models/clientes/clienteModel');

const CLIENTE_ISSUER = `${process.env.BUSINESS_UNIT}-cliente`;

/**
 * Middleware de autenticación PARALELO a authenticateToken (authMiddleware.js),
 * completamente aislado del JWT de staff en 3 capas independientes (cualquiera
 * alcanza para que un token nunca cruce de dominio):
 *   1. Secreto propio (CLIENTE_JWT_SECRET !== JWT_SECRET).
 *   2. Issuer propio (`${BUSINESS_UNIT}-cliente` !== BUSINESS_UNIT).
 *   3. Claim `scope: 'cliente'` chequeado explícitamente.
 * Nunca toca `users`/req.user.role — resuelve todo contra `clientes`.
 */
const authenticateCliente = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader?.split(' ')[1];

    if (!token) {
      return res.status(401).json({ message: 'Sesión no iniciada', code: 'CLIENTE_NO_TOKEN' });
    }

    jwt.verify(token, process.env.CLIENTE_JWT_SECRET, { issuer: CLIENTE_ISSUER }, async (err, decoded) => {
      if (err || decoded.scope !== 'cliente') {
        return res.status(403).json({ message: 'Sesión inválida o expirada', code: 'CLIENTE_INVALID_TOKEN' });
      }

      const cliente = await ClienteModel.findById(decoded.sub);
      if (!cliente || !cliente.telefono_verificado || cliente.estado === 'bloqueado') {
        return res.status(403).json({ message: 'Cuenta no habilitada', code: 'CLIENTE_DISABLED' });
      }

      req.cliente = cliente;
      next();
    });
  } catch (error) {
    console.error('❌ Error en authenticateCliente:', error);
    return res.status(500).json({ message: 'Error de autenticación', code: 'CLIENTE_AUTH_ERROR' });
  }
};

module.exports = { authenticateCliente };
