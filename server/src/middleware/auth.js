import jwt from 'jsonwebtoken';

/**
 * Extracts a cookie value by name from request headers.
 * 
 * @param {import('express').Request} req 
 * @param {string} name 
 * @returns {string|null}
 */
function getCookie(req, name) {
  if (req.cookies && req.cookies[name]) {
    return req.cookies[name];
  }
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

/**
 * Middleware to authenticate requests using JWT.
 * Checks the Authorization header (Bearer <token>) OR a cookie named 'token'.
 * Attaches user payload (id, username, role) to req.user.
 */
export function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  let token = null;

  if (authHeader) {
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else {
      token = authHeader.trim();
    }
  }

  if (!token) {
    token = getCookie(req, 'token');
  }

  if (!token) {
    return res.status(401).json({ error: 'Authentication token required' });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    console.error('JWT_SECRET is not configured in environment variables');
    return res.status(500).json({ error: 'Server authentication configuration error' });
  }

  try {
    const decoded = jwt.verify(token, secret);
    req.user = {
      id: decoded.id,
      username: decoded.username,
      role: decoded.role
    };
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/**
 * Role-based authorization middleware factory.
 * Checks if req.user.role matches one of the allowed roles.
 * 
 * @param  {...string} roles - Allowed roles (e.g. 'organizer', 'door_staff')
 * @returns {import('express').RequestHandler}
 */
export function authorizeRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Insufficient permissions' });
    }

    return next();
  };
}
