import { useEffect, useState } from 'react';
import Link from 'next/link';
import Layout from '@/components/Layout';
import RequireAuth from '@/components/RequireAuth';
import Avatar from '@/components/Avatar';
import Button from '@/components/Button';
import StatCard from '@/components/StatCard';
import { Spinner } from '@/components/Loading';
import EmptyState from '@/components/EmptyState';
import { useAuth } from '@/lib/authContext';
import { useToast } from '@/lib/toastContext';
import { apiRequest } from '@/lib/api';

function formatDate(dateString) {
  if (!dateString) return '—';
  return new Date(dateString).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function DashboardContent() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [devices, setDevices] = useState(null);
  const [revokingId, setRevokingId] = useState(null);
  const [conversations, setConversations] = useState(null);

  useEffect(() => {
    apiRequest('/users/me/devices')
      .then((data) => setDevices(data.devices))
      .catch(() => setDevices([]));

    apiRequest('/conversations')
      .then((data) => setConversations(data.conversations))
      .catch(() => setConversations([]));
  }, []);

  async function handleRevoke(deviceId) {
    setRevokingId(deviceId);
    try {
      await apiRequest(`/users/me/devices/${deviceId}`, { method: 'DELETE' });
      setDevices((prev) => prev.filter((d) => d.id !== deviceId));
      showToast('Device signed out.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <Layout>
      {/* Welcome header */}
      <div className="flex items-center gap-4 mb-8">
        <Avatar name={user.full_name} avatarUrl={user.avatar_url} size="lg" />
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Welcome back, {user.full_name?.split(' ')[0]} 👋
          </h1>
          <p className="text-sm text-gray-500">Member since {formatDate(user.created_at)}</p>
        </div>
      </div>

      {/* Stats — groups and files still arrive in Phases 9–10 */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
        <Link href="/messages">
          <StatCard
            label="Conversations"
            value={conversations === null ? '—' : conversations.length}
          />
        </Link>
        <Link href="/messages">
          <StatCard
            label="Unread messages"
            value={
              conversations === null
                ? '—'
                : conversations.reduce((sum, c) => sum + c.unread_count, 0)
            }
          />
        </Link>
        <Link href="/messages">
          <StatCard
            label="Groups"
            value={
              conversations === null ? '—' : conversations.filter((c) => c.type === 'group').length
            }
          />
        </Link>
        <StatCard label="Files shared" value="—" hint="View files inside each conversation" />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Account overview */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 lg:col-span-1">
          <h2 className="font-semibold text-gray-900 mb-4">Account</h2>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-gray-400">Full name</dt>
              <dd className="text-gray-800 font-medium">{user.full_name}</dd>
            </div>
            <div>
              <dt className="text-gray-400">Email</dt>
              <dd className="text-gray-800 font-medium">{user.email}</dd>
            </div>
            <div>
              <dt className="text-gray-400">Phone</dt>
              <dd className="text-gray-800 font-medium">{user.phone_number}</dd>
            </div>
            <div>
              <dt className="text-gray-400">Role</dt>
              <dd className="text-gray-800 font-medium capitalize">{user.role}</dd>
            </div>
          </dl>
        </div>

        {/* Security: remembered devices */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 lg:col-span-2">
          <h2 className="font-semibold text-gray-900 mb-1">Signed-in devices</h2>
          <p className="text-sm text-gray-500 mb-4">
            Devices you chose to "Remember" at login. Sign out any you don't recognize.
          </p>

          {devices === null ? (
            <div className="flex justify-center py-8">
              <Spinner />
            </div>
          ) : devices.length === 0 ? (
            <EmptyState
              title="No remembered devices"
              description='Check "Remember this device" at login to stay signed in on this browser.'
            />
          ) : (
            <ul className="divide-y divide-gray-100">
              {devices.map((d) => (
                <li key={d.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">
                      {d.device_label || 'Unknown device'}
                    </p>
                    <p className="text-xs text-gray-400">
                      Added {formatDate(d.created_at)} · Expires {formatDate(d.expires_at)}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={revokingId === d.id}
                    onClick={() => handleRevoke(d.id)}
                  >
                    Sign out
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Layout>
  );
}

export default function Dashboard() {
  return (
    <RequireAuth>
      <DashboardContent />
    </RequireAuth>
  );
}
