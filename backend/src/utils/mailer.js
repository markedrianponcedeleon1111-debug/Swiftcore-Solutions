const env = require('../config/env');

/**
 * Placeholder mailer. Swap this out for a real provider (e.g. Resend,
 * SendGrid, Amazon SES) when deploying — the function signature is the
 * only thing the rest of the app depends on, so nothing else needs to
 * change when a real provider is wired in.
 */
async function sendPasswordResetEmail(toEmail, resetLink) {
  if (env.nodeEnv !== 'production') {
    console.log(`\n[DEV MAILER] Password reset link for ${toEmail}:\n${resetLink}\n`);
    return;
  }
  // TODO: replace with a real email provider before going live.
  console.warn('No email provider configured — password reset email was NOT sent.');
}

module.exports = { sendPasswordResetEmail };
