import { useEffect, useState } from 'react';
import Link from 'next/link';
import Layout from '@/components/Layout';
import Button from '@/components/Button';
import { useAuth } from '@/lib/authContext';

const FEATURES = [
  {
    title: 'Real-time messaging',
    description: 'One-on-one and group conversations, delivered instantly.',
  },
  {
    title: 'File sharing',
    description: 'Send photos, videos, and documents securely, right in the chat.',
  },
  {
    title: 'Built for every device',
    description: 'A fast, responsive experience on your phone, tablet, or desktop.',
  },
];

export default function Home() {
  const { user } = useAuth();
  const [apiStatus, setApiStatus] = useState('checking...');
  const [dbStatus, setDbStatus] = useState('checking...');

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
    fetch(`${apiUrl}/health`)
      .then((res) => res.json())
      .then((data) => {
        setApiStatus(data.status === 'ok' ? 'connected' : 'unreachable');
        setDbStatus(data.database || 'unknown');
      })
      .catch(() => {
        setApiStatus('unreachable');
        setDbStatus('unreachable');
      });
  }, []);

  return (
    <Layout>
      {/* Hero */}
      <section className="text-center py-12 sm:py-20">
        <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 tracking-tight">
          Stay connected with <span className="text-brand">Swiftcore Solutions</span>
        </h1>
        <p className="mt-4 text-lg text-gray-500 max-w-xl mx-auto">
          A modern, secure messaging platform — built for individuals and teams,
          on any device.
        </p>
        <div className="mt-8 flex items-center justify-center gap-3">
          {user ? (
            <Link href="/dashboard">
              <Button size="md">Go to Dashboard</Button>
            </Link>
          ) : (
            <>
              <Link href="/register">
                <Button size="md">Get started free</Button>
              </Link>
              <Link href="/login">
                <Button size="md" variant="secondary">Log in</Button>
              </Link>
            </>
          )}
        </div>
      </section>

      {/* Features */}
      <section className="grid sm:grid-cols-3 gap-6 py-10">
        {FEATURES.map((f) => (
          <div key={f.title} className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
            <h3 className="font-semibold text-gray-900 mb-1">{f.title}</h3>
            <p className="text-sm text-gray-500">{f.description}</p>
          </div>
        ))}
      </section>

      {/* Dev-only system status panel */}
      <section className="pb-10">
        <details className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 text-xs text-gray-500 max-w-sm mx-auto">
          <summary className="cursor-pointer font-medium text-gray-600">System status (dev)</summary>
          <div className="mt-2 space-y-1">
            <div>Backend API: <span className="font-medium">{apiStatus}</span></div>
            <div>Database: <span className="font-medium">{dbStatus}</span></div>
          </div>
        </details>
      </section>
    </Layout>
  );
}
