const { body, validationResult } = require('express-validator');

// Matches letters (incl. accented), spaces, hyphens, and apostrophes only —
// no digits or symbols. Covers names like "Anne-Marie" or "O'Connor".
const NAME_REGEX = /^[A-Za-zÀ-ÖØ-öø-ÿ' -]+$/;

// Accepts optional leading + then 8-15 digits (loose E.164-style check).
// Exact carrier validation isn't practical server-side, so this focuses
// on catching obviously invalid input (letters, too short, symbols).
const PHONE_REGEX = /^\+?[0-9]{8,15}$/;

// At least 8 characters, one uppercase, one lowercase, one number,
// one special character.
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

const registerValidationRules = [
  body('fullName')
    .trim()
    .notEmpty().withMessage('Full name is required.')
    .isLength({ min: 2, max: 120 }).withMessage('Full name must be between 2 and 120 characters.')
    .matches(NAME_REGEX).withMessage('Full name can only contain letters, spaces, hyphens, and apostrophes.'),

  body('phoneNumber')
    .trim()
    .notEmpty().withMessage('Phone number is required.')
    .matches(PHONE_REGEX).withMessage('Enter a valid phone number (digits only, optional + prefix).'),

  body('email')
    .trim()
    .notEmpty().withMessage('Email address is required.')
    .isEmail().withMessage('Enter a valid email address.')
    .normalizeEmail(),

  body('password')
    .notEmpty().withMessage('Password is required.')
    .matches(PASSWORD_REGEX)
    .withMessage(
      'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a special character.'
    ),

  body('confirmPassword')
    .notEmpty().withMessage('Please confirm your password.')
    .custom((value, { req }) => value === req.body.password)
    .withMessage('Passwords do not match.'),
];

const loginValidationRules = [
  body('identifier')
    .trim()
    .notEmpty().withMessage('Email or phone number is required.'),

  body('password')
    .notEmpty().withMessage('Password is required.'),

  body('rememberDevice')
    .optional()
    .isBoolean().withMessage('rememberDevice must be true or false.'),
];

const forgotPasswordValidationRules = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email address is required.')
    .isEmail().withMessage('Enter a valid email address.')
    .normalizeEmail(),
];

const resetPasswordValidationRules = [
  body('token')
    .notEmpty().withMessage('Reset token is missing.'),

  body('password')
    .notEmpty().withMessage('Password is required.')
    .matches(PASSWORD_REGEX)
    .withMessage(
      'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a special character.'
    ),

  body('confirmPassword')
    .notEmpty().withMessage('Please confirm your password.')
    .custom((value, { req }) => value === req.body.password)
    .withMessage('Passwords do not match.'),
];

// Collects express-validator's results into a single, clean error response.
// Returns a map of field -> first error message, easy for the frontend to render.
function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const fieldErrors = {};
    for (const err of errors.array()) {
      if (!fieldErrors[err.path]) fieldErrors[err.path] = err.msg;
    }
    return res.status(400).json({ error: 'Validation failed', fields: fieldErrors });
  }
  next();
}

module.exports = {
  registerValidationRules,
  loginValidationRules,
  forgotPasswordValidationRules,
  resetPasswordValidationRules,
  handleValidationErrors,
};
