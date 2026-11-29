import { env } from '../config/env.js';
import { authenticateToken } from '../services/auth.js';

export async function requireAuth(req, res, next) {
  if (env.demoMode) return next();
  const authorization = req.header('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : null;
  const user = await authenticateToken(token);
  if (!user) return res.status(401).json({ error: 'Sesión inválida o expirada' });
  req.user = user;
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    const role = env.demoMode ? (req.header('x-role') || 'cliente') : req.user?.rol;
    if (!roles.includes(role)) return res.status(403).json({ error: 'No tienes permisos para esta operación' });
    next();
  };
}
