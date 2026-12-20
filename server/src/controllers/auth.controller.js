const jwt = require('jsonwebtoken');
const User = require('../models/User');

const ensureJwtSecret = () => {
  if (!process.env.JWT_SECRET) {
    const error = new Error('JWT_SECRET is not configured');
    error.statusCode = 500;
    throw error;
  }
};

const createToken = (user) => {
  return jwt.sign({ id: user._id.toString() }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });
};

const userInfo = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
});

const register = async (req, res, next) => {
  try {
    ensureJwtSecret();
    const user = await User.create({
      name: req.body.name,
      email: req.body.email,
      password: req.body.password,
    });

    res.status(201).json({ token: createToken(user), user: userInfo(user) });
  } catch (error) {
    const duplicateEmail =
      error.code === 11000 &&
      ((error.keyPattern && error.keyPattern.email) ||
        (error.keyValue && error.keyValue.email));
    if (duplicateEmail) {
      const conflict = new Error('Email already registered');
      conflict.statusCode = 409;
      return next(conflict);
    }
    next(error);
  }
};

const login = async (req, res, next) => {
  try {
    ensureJwtSecret();
    const user = await User.findOne({ email: req.body.email }).select('+password');
    if (!user || !(await user.comparePassword(req.body.password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    res.json({ token: createToken(user), user: userInfo(user) });
  } catch (error) {
    next(error);
  }
};

module.exports = { register, login };
