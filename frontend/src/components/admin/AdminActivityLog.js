import { useEffect, useState } from 'react';
import Pagination from '@/components/Pagination';
import { Spinner } from '@/components/Loading';
import EmptyState from '@/components/EmptyState';
import { apiRequest } from '@/lib/api';
import { useToast } from '@/lib/toastContext';

const LIMIT = 25;

const ACTION_LABELS = {
  user_registered: 'Registered',
  login_success: 'Logged in',
  login_failed: 'Failed login',
  logout: 'Logged out',
  password_reset_requested: 'Requested password reset',
  password_reset_completed: 'Reset password',
  device_revoked: 'Signed out a device',
  file_shared: 'Shared a file',
  admin_user_updated: 'Admin updated a user',
  admin_conversation_deleted: 'Admin deleted a conversation',
  admin_file_deleted: 'Admin deleted a file',
  admin_settings_updated: 'Admin updated settings',
};

export default function AdminActivityLog() {
  const { showToast } = useToast();
  const [logs, setLogs] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  useEffect(() => {
    apiRequest(`/admin/activity-logs?page=${page}&limit=${LIMIT}`)
      .then((data) => {
        setLogs(data.logs);
        setTotal(data.total);
      })
      .catch((err) => showToast(err.message, 'error'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  return (
    <div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {logs === null ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : logs.length === 0 ? (
          <EmptyState title="No activity yet" />
        ) : (
          <ul className="divide-y divide-gray-50">
            {logs.map((log) => (
              <li key={log.id} className="px-4 py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm text-gray-800">
                    <span className="font-medium">{ACTION_LABELS[log.action] || log.action}</span>
                    {log.user_name && <span className="text-gray-500"> — {log.user_name}</span>}
                  </p>
                  <p className="text-xs text-gray-400">
                    {new Date(log.created_at).toLocaleString()} {log.ip_address && `· ${log.ip_address}`}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Pagination page={page} totalPages={Math.ceil(total / LIMIT) || 1} onChange={setPage} />
    </div>
  );
}
