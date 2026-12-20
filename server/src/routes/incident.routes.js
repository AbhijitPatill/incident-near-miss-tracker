const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const auth = require('../middlewares/auth');
const {
  createIncident,
  listIncidents,
  getIncident,
  updateIncident,
  deleteIncident,
  validateObjectId,
} = require('../controllers/incident.controller');

const router = express.Router();
const types = ['incident', 'near-miss'];
const severities = ['low', 'medium', 'high', 'critical'];
const statuses = ['Open', 'Investigating', 'Closed'];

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

const requiredString = (field, maxLength) => {
  let validation = body(field)
    .isString()
    .withMessage(`${field} must be a string`)
    .bail()
    .trim()
    .notEmpty()
    .withMessage(`${field} is required`);
  if (maxLength) {
    validation = validation
      .bail()
      .isLength({ max: maxLength })
      .withMessage(`${field} must be at most ${maxLength} characters`);
  }
  return validation;
};

const enumBody = (field, values) =>
  body(field).optional().isIn(values).withMessage(`Invalid ${field}`);

const creationValidators = [
  requiredString('title', 120),
  requiredString('description'),
  body('type').isIn(types).withMessage('Invalid type'),
  body('severity').isIn(severities).withMessage('Invalid severity'),
  body('status').optional().isIn(statuses).withMessage('Invalid status'),
  requiredString('location'),
  body()
    .custom((value) => {
      const allowed = ['title', 'description', 'type', 'severity', 'status', 'location'];
      return (
        value !== null &&
        typeof value === 'object' &&
        !Array.isArray(value) &&
        Object.keys(value).every((field) => allowed.includes(field))
      );
    })
    .withMessage('Unknown fields are not allowed'),
];

const updateValidators = [
  body()
    .custom((value) => {
      const allowed = ['title', 'description', 'type', 'severity', 'status', 'location'];
      return (
        value !== null &&
        typeof value === 'object' &&
        !Array.isArray(value) &&
        Object.keys(value).length > 0 &&
        Object.keys(value).every((field) => allowed.includes(field))
      );
    })
    .withMessage('Only incident fields may be updated'),
  body('title')
    .optional()
    .isString()
    .withMessage('title must be a string')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('title is required')
    .bail()
    .isLength({ max: 120 })
    .withMessage('title must be at most 120 characters'),
  body('description')
    .optional()
    .isString()
    .withMessage('description must be a string')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('description is required'),
  enumBody('type', types),
  enumBody('severity', severities),
  enumBody('status', statuses),
  body('location')
    .optional()
    .isString()
    .withMessage('location must be a string')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('location is required'),
];

router.use(auth);

router.post('/', creationValidators, validate, createIncident);

router.get(
  '/',
  query('severity').optional().isIn(severities).withMessage('Invalid severity'),
  query('status').optional().isIn(statuses).withMessage('Invalid status'),
  query('type').optional().isIn(types).withMessage('Invalid type'),
  query('q').optional().isString().withMessage('q must be a string'),
  query('page').optional().isInt({ min: 1 }).withMessage('page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('limit must be an integer from 1 to 50'),
  validate,
  listIncidents
);

router.get(
  '/:id',
  param('id').isMongoId().withMessage('Invalid id'),
  validate,
  validateObjectId,
  getIncident
);
router.put(
  '/:id',
  param('id').isMongoId().withMessage('Invalid id'),
  ...updateValidators,
  validate,
  validateObjectId,
  updateIncident
);
router.delete(
  '/:id',
  param('id').isMongoId().withMessage('Invalid id'),
  validate,
  validateObjectId,
  deleteIncident
);

module.exports = router;
