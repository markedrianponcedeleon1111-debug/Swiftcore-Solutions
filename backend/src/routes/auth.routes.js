const express = require('express');
const router = express.Router();

const { register, login, refresh, logout, me, forgotPassword, resetPassword } = require('../controllers/auth.controller');
const {
  registerValidationRules,
  loginValidationRules,
  forgotPasswordValidationRules,
  resetPasswordValidationRules,
  handleValidationErrors,
} = require('../validators/auth.validator');
const { registerLimiter, loginLimiter, forgotPasswordLimiter } = require('../middleware/rateLimiters');
const { requireAuth } = require('../middleware/auth.middleware');

// POST /api/auth/register
router.post('/register', registerLimiter, registerValidationRules, handleValidationErrors, register);

// POST /api/auth/login
router.post('/login', loginLimiter, loginValidationRules, handleValidationErrors, login);

// POST /api/auth/refresh — no requireAuth: this is exactly what runs when
// the access token is missing/expired, using the long-lived device cookie instead.
router.post('/refresh', refresh);

// POST /api/auth/logout
router.post('/logout', requireAuth, logout);

// GET /api/auth/me — used by the frontend to check current session on load
router.get('/me', requireAuth, me);

// POST /api/auth/forgot-password
router.post(
  '/forgot-password',
  forgotPasswordLimiter,
  forgotPasswordValidationRules,
  handleValidationErrors,
  forgotPassword
);

// POST /api/auth/reset-password
router.post('/reset-password', resetPasswordValidationRules, handleValidationErrors, resetPassword);

module.exports = router;
