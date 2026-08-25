import { useEffect, useState } from 'react';
import Avatar from './Avatar';
import Button from './Button';
import { Spinner } from './Loading';
import { apiRequest } from '@/lib/api';

export default function NewGroupModal({ onClose, onCreated }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState([]); // array of user objects
  const [groupName, setGroupName] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    const timeout = setTimeout(() => {
      apiRequest(`/users/search?q=${encodeURIComponent(query.trim())}`)
        .then((data) => setResults(data.users))
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 300);
    return () => clearTimeout(timeout);
  }, [query]);

  function toggleUser(u) {
    setSelected((prev) =>
      prev.some((s) => s.id === u.id) ? prev.filter((s) => s.id !== u.id) : [...prev, u]
    );
  }

  async function handleCreate() {
    setError('');
    if (!groupName.trim()) return setError('Give the group a name.');
    if (selected.length === 0) return setError('Add at least one member.');

    setCreating(true);
    try {
      const data = await apiRequest('/conversations/groups', {
        method: 'POST',
        body: { name: groupName.trim(), memberUserIds: selected.map((u) => u.id) },
      });
      onCreated(data.conversationId);
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/30 px-4 pt-16 sm:pt-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden flex flex-col max-h-[85vh]">
        <div className="p-4 border-b border-gray-100 flex items-center justify-between shrink-0">
          <h2 className="font-semibold text-gray-900">New group</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-4 overflow-y-auto">
          {error && (
            <div className="mb-3 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <input
            type="text"
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            placeholder="Group name"
            className="w-full mb-3 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-light focus:border-brand"
          />

          {selected.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {selected.map((u) => (
                <span
                  key={u.id}
                  className="inline-flex items-center gap-1 bg-blue-50 text-brand-dark text-xs font-medium pl-2 pr-1 py-1 rounded-full"
                >
                  {u.full_name.split(' ')[0]}
                  <button onClick={() => toggleUser(u)} className="hover:bg-blue-100 rounded-full p-0.5">
                    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </span>
              ))}
            </div>
          )}

          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people to add..."
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-light focus:border-brand"
          />

          <div className="mt-2 max-h-56 overflow-y-auto">
            {searching && (
              <div className="flex justify-center py-4">
                <Spinner />
              </div>
            )}
            {!searching &&
              results.map((u) => {
                const isSelected = selected.some((s) => s.id === u.id);
                return (
                  <button
                    key={u.id}
                    onClick={() => toggleUser(u)}
                    className={`w-full flex items-center gap-3 px-2 py-2 rounded-lg text-left ${
                      isSelected ? 'bg-blue-50' : 'hover:bg-gray-50'
                    }`}
                  >
                    <Avatar name={u.full_name} avatarUrl={u.avatar_url} online={u.is_online} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gray-800 truncate">{u.full_name}</p>
                      <p className="text-xs text-gray-500 truncate">{u.email}</p>
                    </div>
                    {isSelected && (
                      <svg className="h-4 w-4 text-brand shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </button>
                );
              })}
          </div>
        </div>

        <div className="p-4 border-t border-gray-100 shrink-0">
          <Button className="w-full" loading={creating} onClick={handleCreate}>
            Create group
          </Button>
        </div>
      </div>
    </div>
  );
}
