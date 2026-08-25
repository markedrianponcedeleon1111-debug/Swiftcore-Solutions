import { useState } from 'react';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import RequireAuth from '@/components/RequireAuth';
import LoadingScreen from '@/components/Loading';
import AdminOverview from '@/components/admin/AdminOverview';
import AdminUsers from '@/components/admin/AdminUsers';
import AdminConversations from '@/components/admin/AdminConversations';
import AdminFiles from '@/components/admin/AdminFiles';
import AdminActivityLog from '@/components/admin/AdminActivityLog';
import AdminSettings from '@/components/admin/AdminSettings';
import { useAuth } from '@/lib/authContext';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'users', label: 'Users' },
  { id: 'conversations', label: 'Conversations' },
  { id: 'files', label: 'Files' },
  { id: 'activity', label: 'Activity log' },
  { id: 'settings', label: 'Settings' },
];

function AdminContent() {
  const { user } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState('overview');

  // This is a UX guard, same principle as RequireAuth — the real
  // enforcement is requireAdmin on every /api/admin/* route on the
  // backend. A non-admin bouncing past this line would just get 403s.
  if (user.role !== 'admin') {
    if (typeof window !== 'undefined') router.replace('/dashboard');
    return <LoadingScreen label="Redirecting..." />;
  }

  return (
    <Layout>
      <h1 className="text-2xl font-bold text-gray-900 mb-1">Admin panel</h1>
      <p className="text-sm text-gray-500 mb-6">Manage users, conversations, files, and system settings.</p>

      <div className="flex gap-1 border-b border-gray-200 mb-6 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition
              ${tab === t.id ? 'border-brand text-brand' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && <AdminOverview />}
      {tab === 'users' && <AdminUsers currentUserId={user.id} />}
      {tab === 'conversations' && <AdminConversations />}
      {tab === 'files' && <AdminFiles />}
      {tab === 'activity' && <AdminActivityLog />}
      {tab === 'settings' && <AdminSettings />}
    </Layout>
  );
}

export default function Admin() {
  return (
    <RequireAuth>
      <AdminContent />
    </RequireAuth>
  );
}
