import { useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import FormField from '@/components/FormField';
import Logo from '@/components/Logo';
import { apiRequest } from '@/lib/api';

export default function ResetPassword() {
  const router = useRouter();
  const { token } = router.query;

  const [values, setValues] = useState({ password: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  function handleChange(e) {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!token) {
      setError('This reset link is missing its token. Please request a new one.');
      return;
    }
    if (values.password !== values.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: { token, password: values.password, confirmPassword: values.confirmPassword },
      });
      setSuccess(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="bg-white rounded-xl shadow p-8 max-w-md w-full text-center">
          <h1 className="text-2xl font-bold text-brand-dark mb-2">Password updated ✅</h1>
          <Link href="/login" className="text-brand font-medium hover:underline">
            Go to login
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow p-8 max-w-md w-full" noValidate>
        <Logo className="justify-center mb-6" />
        <h1 className="text-2xl font-bold text-brand-dark mb-1">Set a new password</h1>
        <p className="text-sm text-gray-500 mb-6">Choose a strong new password for your account.</p>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <FormField
          label="New Password"
          name="password"
          type="password"
          value={values.password}
          onChange={handleChange}
          placeholder="At least 8 characters"
        />
        <FormField
          label="Confirm New Password"
          name="confirmPassword"
          type="password"
          value={values.confirmPassword}
          onChange={handleChange}
          placeholder="Re-enter your new password"
        />

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-brand hover:bg-brand-dark disabled:opacity-60 text-white font-medium py-2.5 rounded-lg transition"
        >
          {submitting ? 'Updating...' : 'Update password'}
        </button>
      </form>
    </main>
  );
}
