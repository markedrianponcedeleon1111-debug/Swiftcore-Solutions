import { useState } from 'react';
import Link from 'next/link';
import FormField from '@/components/FormField';
import Logo from '@/components/Logo';
import { apiRequest } from '@/lib/api';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/auth/forgot-password', { method: 'POST', body: { email } });
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="bg-white rounded-xl shadow p-8 max-w-md w-full">
        <Logo className="justify-center mb-6" />
        <h1 className="text-2xl font-bold text-brand-dark mb-1">Reset your password</h1>
        <p className="text-sm text-gray-500 mb-6">
          Enter the email on your account and we&apos;ll send a reset link.
        </p>

        {sent ? (
          <div className="rounded-lg bg-green-50 border border-green-200 px-3 py-3 text-sm text-green-700">
            If an account with that email exists, a reset link has been sent. Check your inbox.
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}
            <FormField
              label="Email Address"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-brand hover:bg-brand-dark disabled:opacity-60 text-white font-medium py-2.5 rounded-lg transition"
            >
              {submitting ? 'Sending...' : 'Send reset link'}
            </button>
          </form>
        )}

        <p className="mt-4 text-center text-sm text-gray-500">
          <Link href="/login" className="text-brand font-medium hover:underline">
            Back to login
          </Link>
        </p>
      </div>
    </main>
  );
}
