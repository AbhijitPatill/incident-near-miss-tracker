const jwt = require('jsonwebtoken');

const auth = (req, res, next) => {
  const authorization = req.get('authorization');
  const parts = authorization ? authorization.split(' ') : [];
  const [scheme, token] = parts;

  if (!process.env.JWT_SECRET) {
    const error = new Error('JWT_SECRET is not configured');
    error.statusCode = 500;
    return next(error);
  }

  if (scheme !== 'Bearer' || !token || parts.length !== 2) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded.id) {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }
    req.user = { id: decoded.id };
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
};

module.exports = auth;
