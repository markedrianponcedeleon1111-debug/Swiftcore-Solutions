import { useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import FormField from '@/components/FormField';
import Logo from '@/components/Logo';
import { apiRequest, setAccessToken } from '@/lib/api';
import { useAuth } from '@/lib/authContext';

export default function Login() {
  const router = useRouter();
  const { refreshUser } = useAuth();

  const [values, setValues] = useState({ identifier: '', password: '', rememberDevice: false });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function handleChange(e) {
    const { name, value, type, checked } = e.target;
    setValues((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!values.identifier.trim() || !values.password) {
      setError('Please enter your email/phone and password.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiRequest('/auth/login', { method: 'POST', body: values });
      setAccessToken(data.accessToken);
      await refreshUser();
      const next = typeof router.query.next === 'string' ? router.query.next : '/dashboard';
      router.push(next);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow p-8 max-w-md w-full" noValidate>
        <Logo className="justify-center mb-6" />
        <h1 className="text-2xl font-bold text-brand-dark mb-1">Welcome back</h1>
        <p className="text-sm text-gray-500 mb-6">Log in to Swiftcore Solutions</p>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <FormField
          label="Email or Phone Number"
          name="identifier"
          value={values.identifier}
          onChange={handleChange}
          placeholder="you@example.com or +639171234567"
        />

        <FormField
          label="Password"
          name="password"
          type={showPassword ? 'text' : 'password'}
          value={values.password}
          onChange={handleChange}
          placeholder="Your password"
          rightElement={
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="text-xs text-gray-500 hover:text-brand"
              tabIndex={-1}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          }
        />

        <div className="flex items-center justify-between mb-4 -mt-2">
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input
              type="checkbox"
              name="rememberDevice"
              checked={values.rememberDevice}
              onChange={handleChange}
              className="rounded border-gray-300 text-brand focus:ring-brand-light"
            />
            Remember this device
          </label>
          <Link href="/forgot-password" className="text-xs text-brand hover:underline">
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-brand hover:bg-brand-dark disabled:opacity-60 text-white font-medium py-2.5 rounded-lg transition"
        >
          {submitting ? 'Logging in...' : 'Log in'}
        </button>

        <p className="mt-4 text-center text-sm text-gray-500">
          Don&apos;t have an account?{' '}
          <Link href="/register" className="text-brand font-medium hover:underline">
            Sign up
          </Link>
        </p>
      </form>
    </main>
  );
}
