import { useEffect, useState } from 'react';
import StatCard from '@/components/StatCard';
import { Spinner } from '@/components/Loading';
import { apiRequest } from '@/lib/api';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default function AdminOverview() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    apiRequest('/admin/stats').then(setStats).catch(() => setStats(null));
  }, []);

  if (!stats) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <StatCard label="Total users" value={stats.users.total} hint={`${stats.users.active} active`} />
      <StatCard label="Admins" value={stats.users.admins} />
      <StatCard label="Active devices" value={stats.activeDevices} hint="Remembered & not expired" />
      <StatCard
        label="Conversations"
        value={stats.conversations.direct + stats.conversations.group}
        hint={`${stats.conversations.direct} direct · ${stats.conversations.group} group`}
      />
      <StatCard label="Messages sent" value={stats.messages.total} />
      <StatCard label="Files stored" value={stats.files.total} hint={formatBytes(stats.files.total_bytes)} />
    </div>
  );
}
