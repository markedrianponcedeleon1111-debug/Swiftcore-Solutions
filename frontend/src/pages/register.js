import { useState } from 'react';
import Link from 'next/link';
import FormField from '@/components/FormField';
import Logo from '@/components/Logo';
import { apiRequest } from '@/lib/api';
import { validateRegistrationForm } from '@/lib/validation';

const initialValues = {
  fullName: '',
  phoneNumber: '',
  email: '',
  password: '',
  confirmPassword: '',
};

export default function Register() {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [success, setSuccess] = useState(false);

  function handleChange(e) {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    // Clear the field's error as soon as the user edits it again.
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError('');

    const validationErrors = validateRegistrationForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/auth/register', {
        method: 'POST',
        body: values,
      });
      setSuccess(true);
    } catch (err) {
      if (err.fields && Object.keys(err.fields).length > 0) {
        setErrors(err.fields);
      } else {
        setServerError(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="bg-white rounded-xl shadow p-8 max-w-md w-full text-center">
          <h1 className="text-2xl font-bold text-brand-dark mb-2">Account created 🎉</h1>
          <p className="text-gray-600 mb-6">
            Your Swiftcore Solutions account is ready. Login will be enabled in the next phase.
          </p>
          <Link href="/" className="text-brand font-medium hover:underline">
            Back to home
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-10">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl shadow p-8 max-w-md w-full"
        noValidate
      >
        <Logo className="justify-center mb-6" />
        <h1 className="text-2xl font-bold text-brand-dark mb-1">Create your account</h1>
        <p className="text-sm text-gray-500 mb-6">Join Swiftcore Solutions</p>

        {serverError && (
          <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
            {serverError}
          </div>
        )}

        <FormField
          label="Full Name"
          name="fullName"
          value={values.fullName}
          onChange={handleChange}
          error={errors.fullName}
          placeholder="Juan Dela Cruz"
        />

        <FormField
          label="Phone Number"
          name="phoneNumber"
          type="tel"
          value={values.phoneNumber}
          onChange={handleChange}
          error={errors.phoneNumber}
          placeholder="+639171234567"
        />

        <FormField
          label="Email Address"
          name="email"
          type="email"
          value={values.email}
          onChange={handleChange}
          error={errors.email}
          placeholder="you@example.com"
        />

        <FormField
          label="Password"
          name="password"
          type={showPassword ? 'text' : 'password'}
          value={values.password}
          onChange={handleChange}
          error={errors.password}
          placeholder="At least 8 characters"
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

        <FormField
          label="Confirm Password"
          name="confirmPassword"
          type={showPassword ? 'text' : 'password'}
          value={values.confirmPassword}
          onChange={handleChange}
          error={errors.confirmPassword}
          placeholder="Re-enter your password"
        />

        <button
          type="submit"
          disabled={submitting}
          className="w-full mt-2 bg-brand hover:bg-brand-dark disabled:opacity-60 text-white font-medium py-2.5 rounded-lg transition"
        >
          {submitting ? 'Creating account...' : 'Create account'}
        </button>
      </form>
    </main>
  );
}
