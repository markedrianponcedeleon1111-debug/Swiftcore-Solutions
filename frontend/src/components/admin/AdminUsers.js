import { useEffect, useState } from 'react';
import Avatar from '@/components/Avatar';
import Button from '@/components/Button';
import Pagination from '@/components/Pagination';
import { Spinner } from '@/components/Loading';
import { apiRequest } from '@/lib/api';
import { useToast } from '@/lib/toastContext';

const LIMIT = 15;

function RoleBadge({ role }) {
  return (
    <span
      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full
        ${role === 'admin' ? 'bg-blue-50 text-brand-dark' : 'bg-gray-100 text-gray-500'}`}
    >
      {role}
    </span>
  );
}

function StatusBadge({ status }) {
  const colors = {
    active: 'bg-emerald-50 text-emerald-700',
    suspended: 'bg-amber-50 text-amber-700',
    deleted: 'bg-red-50 text-red-700',
  };
  return (
    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${colors[status] || 'bg-gray-100 text-gray-500'}`}>
      {status}
    </span>
  );
}

export default function AdminUsers({ currentUserId }) {
  const { showToast } = useToast();
  const [users, setUsers] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);

  function load() {
    const params = new URLSearchParams({ page, limit: LIMIT });
    if (search.trim()) params.set('search', search.trim());
    apiRequest(`/admin/users?${params}`)
      .then((data) => {
        setUsers(data.users);
        setTotal(data.total);
      })
      .catch((err) => showToast(err.message, 'error'));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  useEffect(() => {
    setPage(1);
    const timeout = setTimeout(load, 300);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  async function updateUser(userId, patch) {
    setBusyId(userId);
    try {
      await apiRequest(`/admin/users/${userId}`, { method: 'PATCH', body: patch });
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by name, email, or phone..."
        className="w-full max-w-sm mb-4 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-light focus:border-brand"
      />

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {users === null ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : users.length === 0 ? (
          <p className="text-center text-sm text-gray-400 py-16">No users found.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-400 border-b border-gray-100">
                <th className="px-4 py-3 font-medium">User</th>
                <th className="px-4 py-3 font-medium hidden sm:table-cell">Joined</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-gray-50 last:border-0">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={u.full_name} size="sm" online={u.is_online} />
                      <div className="min-w-0">
                        <p className="font-medium text-gray-800 truncate">{u.full_name}</p>
                        <p className="text-xs text-gray-400 truncate">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-500 hidden sm:table-cell">
                    {new Date(u.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3"><RoleBadge role={u.role} /></td>
                  <td className="px-4 py-3"><StatusBadge status={u.status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      {u.id !== currentUserId && (
                        <>
                          <Button
                            size="sm"
                            variant="secondary"
                            loading={busyId === u.id}
                            onClick={() => updateUser(u.id, { role: u.role === 'admin' ? 'user' : 'admin' })}
                          >
                            {u.role === 'admin' ? 'Demote' : 'Promote'}
                          </Button>
                          <Button
                            size="sm"
                            variant={u.status === 'active' ? 'danger' : 'secondary'}
                            loading={busyId === u.id}
                            onClick={() => updateUser(u.id, { status: u.status === 'active' ? 'suspended' : 'active' })}
                          >
                            {u.status === 'active' ? 'Suspend' : 'Activate'}
                          </Button>
                        </>
                      )}
                      {u.id === currentUserId && <span className="text-xs text-gray-300">You</span>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Pagination page={page} totalPages={Math.ceil(total / LIMIT) || 1} onChange={setPage} />
    </div>
  );
}
