import { useEffect, useState } from 'react';
import Button from '@/components/Button';
import Pagination from '@/components/Pagination';
import { Spinner } from '@/components/Loading';
import { apiRequest } from '@/lib/api';
import { useToast } from '@/lib/toastContext';

const LIMIT = 15;

export default function AdminConversations() {
  const { showToast } = useToast();
  const [conversations, setConversations] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);

  function load() {
    apiRequest(`/admin/conversations?page=${page}&limit=${LIMIT}`)
      .then((data) => {
        setConversations(data.conversations);
        setTotal(data.total);
      })
      .catch((err) => showToast(err.message, 'error'));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  async function handleDelete(conversation) {
    if (!confirm(`Delete this ${conversation.type} conversation? This cannot be undone.`)) return;
    setBusyId(conversation.id);
    try {
      await apiRequest(`/admin/conversations/${conversation.id}`, { method: 'DELETE' });
      load();
      showToast('Conversation deleted.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {conversations === null ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : conversations.length === 0 ? (
          <p className="text-center text-sm text-gray-400 py-16">No conversations found.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-400 border-b border-gray-100">
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Members</th>
                <th className="px-4 py-3 font-medium">Messages</th>
                <th className="px-4 py-3 font-medium hidden sm:table-cell">Last activity</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {conversations.map((c) => (
                <tr key={c.id} className="border-b border-gray-50 last:border-0">
                  <td className="px-4 py-3">
                    <span className="text-xs font-semibold uppercase text-gray-400">{c.type}</span>
                  </td>
                  <td className="px-4 py-3 text-gray-700">{c.name || <span className="text-gray-300">—</span>}</td>
                  <td className="px-4 py-3 text-gray-500">{c.participant_count}</td>
                  <td className="px-4 py-3 text-gray-500">{c.message_count}</td>
                  <td className="px-4 py-3 text-gray-500 hidden sm:table-cell">
                    {new Date(c.updated_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="danger" loading={busyId === c.id} onClick={() => handleDelete(c)}>
                      Delete
                    </Button>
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
