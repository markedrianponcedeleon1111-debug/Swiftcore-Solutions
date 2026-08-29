import { useEffect, useState } from 'react';
import Avatar from './Avatar';
import Button from './Button';
import { Spinner } from './Loading';
import { apiRequest } from '@/lib/api';
import { useToast } from '@/lib/toastContext';
import { getSocket } from '@/lib/socket';

export default function GroupInfoPanel({ conversation, currentUserId, onClose, onLeftOrRemoved, onRenamed }) {
  const { showToast } = useToast();
  const [participants, setParticipants] = useState(null);
  const [renaming, setRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState(conversation.name || '');
  const [showAddSearch, setShowAddSearch] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [busyUserId, setBusyUserId] = useState(null);

  const me = participants?.find((p) => p.user_id === currentUserId);
  const isAdmin = me?.role === 'group_admin';

  function loadParticipants() {
    apiRequest(`/conversations/${conversation.id}/participants`)
      .then((data) => setParticipants(data.participants))
      .catch(() => setParticipants([]));
  }

  useEffect(() => {
    loadParticipants();

    const socket = getSocket();
    function handleChange(payload) {
      if (payload.conversationId === conversation.id) loadParticipants();
    }
    socket.on('group:membersAdded', handleChange);
    socket.on('group:memberRemoved', handleChange);
    socket.on('group:roleChanged', handleChange);

    return () => {
      socket.off('group:membersAdded', handleChange);
      socket.off('group:memberRemoved', handleChange);
      socket.off('group:roleChanged', handleChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversation.id]);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    const timeout = setTimeout(() => {
      apiRequest(`/users/search?q=${encodeURIComponent(query.trim())}`)
        .then((data) => {
          const memberIds = new Set(participants?.map((p) => p.user_id));
          setResults(data.users.filter((u) => !memberIds.has(u.id)));
        })
        .catch(() => setResults([]));
    }, 300);
    return () => clearTimeout(timeout);
  }, [query, participants]);

  async function handleRename() {
    if (!nameDraft.trim() || nameDraft.trim() === conversation.name) {
      setRenaming(false);
      return;
    }
    try {
      await apiRequest(`/conversations/${conversation.id}`, { method: 'PATCH', body: { name: nameDraft.trim() } });
      onRenamed(nameDraft.trim());
      setRenaming(false);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleAddMember(user) {
    setBusyUserId(user.id);
    try {
      await apiRequest(`/conversations/${conversation.id}/participants`, {
        method: 'POST',
        body: { userIds: [user.id] },
      });
      setQuery('');
      setShowAddSearch(false);
      loadParticipants();
      showToast(`${user.full_name} added.`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleRemoveMember(participant) {
    const isSelf = participant.user_id === currentUserId;
    if (!confirm(isSelf ? 'Leave this group?' : `Remove ${participant.full_name} from the group?`)) return;

    setBusyUserId(participant.user_id);
    try {
      await apiRequest(`/conversations/${conversation.id}/participants/${participant.user_id}`, {
        method: 'DELETE',
      });
      if (isSelf) {
        onLeftOrRemoved();
      } else {
        loadParticipants();
        showToast('Member removed.', 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleToggleRole(participant) {
    const newRole = participant.role === 'group_admin' ? 'member' : 'group_admin';
    setBusyUserId(participant.user_id);
    try {
      await apiRequest(`/conversations/${conversation.id}/participants/${participant.user_id}/role`, {
        method: 'PATCH',
        body: { role: newRole },
      });
      loadParticipants();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyUserId(null);
    }
  }

  return (
    <div className="fixed inset-x-0 top-16 bottom-0 z-30 w-full border-l border-gray-100 bg-white flex flex-col sm:static sm:w-80 sm:shrink-0 sm:h-full">
      <div className="p-4 border-b border-gray-100 flex items-center justify-between">
        <h2 className="font-semibold text-gray-900">Group info</h2>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="p-4 border-b border-gray-100">
        {renaming ? (
          <div className="flex gap-2">
            <input
              autoFocus
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleRename()}
              className="flex-1 rounded-lg border border-gray-300 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-light focus:border-brand"
            />
            <Button size="sm" onClick={handleRename}>Save</Button>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <p className="font-medium text-gray-800">{conversation.name}</p>
            {isAdmin && (
              <button
                onClick={() => { setNameDraft(conversation.name); setRenaming(true); }}
                className="text-xs text-brand hover:underline"
              >
                Rename
              </button>
            )}
          </div>
        )}
        <p className="text-xs text-gray-400 mt-1">{participants?.length || 0} members</p>
      </div>

      {isAdmin && (
        <div className="p-4 border-b border-gray-100">
          {showAddSearch ? (
            <div>
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search people to add..."
                className="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-light focus:border-brand"
              />
              <div className="mt-2 max-h-40 overflow-y-auto">
                {results.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => handleAddMember(u)}
                    disabled={busyUserId === u.id}
                    className="w-full flex items-center gap-2 px-1.5 py-1.5 rounded-lg hover:bg-gray-50 text-left disabled:opacity-50"
                  >
                    <Avatar name={u.full_name} avatarUrl={u.avatar_url} size="sm" />
                    <span className="text-sm text-gray-700 truncate">{u.full_name}</span>
                  </button>
                ))}
              </div>
              <button onClick={() => setShowAddSearch(false)} className="text-xs text-gray-400 hover:text-gray-600 mt-1">
                Cancel
              </button>
            </div>
          ) : (
            <Button size="sm" variant="secondary" className="w-full" onClick={() => setShowAddSearch(true)}>
              + Add member
            </Button>
          )}
        </div>
      )}

      <div className="flex-1 overflow-y-auto">
        {participants === null ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : (
          <ul className="divide-y divide-gray-50">
            {participants.map((p) => (
              <li key={p.user_id} className="flex items-center gap-3 px-4 py-3">
                <Avatar name={p.full_name} avatarUrl={p.avatar_url} online={p.is_online} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-800 truncate">
                    {p.full_name}
                    {p.user_id === currentUserId && <span className="text-gray-400 font-normal"> (you)</span>}
                  </p>
                  {p.role === 'group_admin' && (
                    <span className="text-[11px] text-brand font-medium">Group admin</span>
                  )}
                </div>

                {isAdmin && p.user_id !== currentUserId && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      disabled={busyUserId === p.user_id}
                      onClick={() => handleToggleRole(p)}
                      className="text-xs text-gray-400 hover:text-brand disabled:opacity-50"
                      title={p.role === 'group_admin' ? 'Remove admin' : 'Make admin'}
                    >
                      {p.role === 'group_admin' ? 'Demote' : 'Promote'}
                    </button>
                    <button
                      disabled={busyUserId === p.user_id}
                      onClick={() => handleRemoveMember(p)}
                      className="text-xs text-red-400 hover:text-red-600 disabled:opacity-50 ml-2"
                    >
                      Remove
                    </button>
                  </div>
                )}
                {p.user_id === currentUserId && (
                  <button
                    disabled={busyUserId === p.user_id}
                    onClick={() => handleRemoveMember(p)}
                    className="text-xs text-red-400 hover:text-red-600 disabled:opacity-50 shrink-0"
                  >
                    Leave
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
