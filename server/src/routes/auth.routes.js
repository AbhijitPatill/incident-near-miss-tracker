const express = require('express');
const { body, validationResult } = require('express-validator');
const { register, login } = require('../controllers/auth.controller');

const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      message: 'Validation failed',
      errors: errors.array().map(({ path, msg }) => ({
        field: path,
        message: msg,
      })),
    });
  }
  next();
};

const emailValidation = body('email')
  .isString()
  .withMessage('Email must be a string')
  .bail()
  .trim()
  .toLowerCase()
  .isEmail()
  .withMessage('A valid email is required');

router.post(
  '/register',
  body('name')
    .isString()
    .withMessage('Name must be a string')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Name is required'),
  emailValidation,
  body('password')
    .isString()
    .withMessage('Password must be a string')
    .bail()
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters')
    .bail()
    .custom((password) => Buffer.byteLength(password, 'utf8') <= 72)
    .withMessage('Password must not exceed 72 UTF-8 bytes'),
  validate,
  register
);

router.post(
  '/login',
  emailValidation,
  body('password')
    .isString()
    .withMessage('Password must be a string')
    .bail()
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters')
    .bail()
    .custom((password) => Buffer.byteLength(password, 'utf8') <= 72)
    .withMessage('Password must not exceed 72 UTF-8 bytes'),
  validate,
  login
);

module.exports = router;
