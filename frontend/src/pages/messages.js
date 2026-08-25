import { useEffect, useRef, useState, useCallback } from 'react';
import Layout from '@/components/Layout';
import RequireAuth from '@/components/RequireAuth';
import Avatar from '@/components/Avatar';
import Button from '@/components/Button';
import EmptyState from '@/components/EmptyState';
import { Spinner } from '@/components/Loading';
import ConversationListItem from '@/components/ConversationListItem';
import MessageBubble from '@/components/MessageBubble';
import MessageInput from '@/components/MessageInput';
import NewConversationModal from '@/components/NewConversationModal';
import NewGroupModal from '@/components/NewGroupModal';
import GroupInfoPanel from '@/components/GroupInfoPanel';
import { useAuth } from '@/lib/authContext';
import { useToast } from '@/lib/toastContext';
import { apiRequest, API_URL, getCsrfToken } from '@/lib/api';
import { getSocket } from '@/lib/socket';

function MessagesContent() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [conversations, setConversations] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [showNewChat, setShowNewChat] = useState(false);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [showGroupInfo, setShowGroupInfo] = useState(false);
  const [typingUserIds, setTypingUserIds] = useState(new Set());
  const [uploading, setUploading] = useState(false);

  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;
  const messagesEndRef = useRef(null);

  const activeConversation = conversations?.find((c) => c.id === activeId) || null;

  // --- Load conversation list, join every conversation's socket room ---
  const loadConversations = useCallback(async () => {
    try {
      const data = await apiRequest('/conversations');
      setConversations(data.conversations);
      const socket = getSocket();
      data.conversations.forEach((c) => socket.emit('conversation:join', { conversationId: c.id }));
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // --- Socket event wiring ---
  useEffect(() => {
    const socket = getSocket();

    function handleNewMessage(message) {
      if (message.conversation_id === activeIdRef.current) {
        setMessages((prev) => [...prev, message]);
        socket.emit('message:read', { conversationId: message.conversation_id });
      }
      loadConversations(); // refresh previews/unread counts/ordering
    }

    function handlePresence({ userId, isOnline }) {
      setConversations((prev) =>
        prev?.map((c) =>
          c.other_user_id === userId ? { ...c, other_user_online: isOnline } : c
        )
      );
    }

    function handleTyping({ conversationId, userId: fromUserId, isTyping }) {
      if (conversationId !== activeIdRef.current || fromUserId === user.id) return;
      setTypingUserIds((prev) => {
        const next = new Set(prev);
        isTyping ? next.add(fromUserId) : next.delete(fromUserId);
        return next;
      });
    }

    function handleConversationUpdated() {
      loadConversations();
    }

    function handleGroupRenamed({ conversationId, name }) {
      setConversations((prev) =>
        prev?.map((c) => (c.id === conversationId ? { ...c, name } : c))
      );
    }

    function handleMemberRemoved({ conversationId, userId: removedUserId }) {
      if (removedUserId === user.id) {
        // I was removed (or left) — drop it from my list and close it if open.
        setConversations((prev) => prev?.filter((c) => c.id !== conversationId));
        if (activeIdRef.current === conversationId) {
          setActiveId(null);
          setShowGroupInfo(false);
          showToast('You are no longer in that group.', 'info');
        }
      } else {
        loadConversations();
      }
    }

    socket.on('message:new', handleNewMessage);
    socket.on('presence:update', handlePresence);
    socket.on('typing', handleTyping);
    socket.on('conversation:updated', handleConversationUpdated);
    socket.on('group:renamed', handleGroupRenamed);
    socket.on('group:memberRemoved', handleMemberRemoved);
    socket.on('group:membersAdded', handleConversationUpdated);
    socket.on('group:roleChanged', handleConversationUpdated);

    return () => {
      socket.off('message:new', handleNewMessage);
      socket.off('presence:update', handlePresence);
      socket.off('typing', handleTyping);
      socket.off('conversation:updated', handleConversationUpdated);
      socket.off('group:renamed', handleGroupRenamed);
      socket.off('group:memberRemoved', handleMemberRemoved);
      socket.off('group:membersAdded', handleConversationUpdated);
      socket.off('group:roleChanged', handleConversationUpdated);
    };
  }, [loadConversations, user.id, showToast]);

  // --- Selecting a conversation ---
  async function selectConversation(id) {
    setActiveId(id);
    setLoadingMessages(true);
    setTypingUserIds(new Set());
    setShowGroupInfo(false);
    try {
      const data = await apiRequest(`/conversations/${id}/messages`);
      setMessages(data.messages);
      const socket = getSocket();
      socket.emit('conversation:join', { conversationId: id });
      socket.emit('message:read', { conversationId: id });
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, unread_count: 0 } : c))
      );
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoadingMessages(false);
    }
  }

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // --- Sending ---
  async function handleSend(content) {
    const socket = getSocket();
    return new Promise((resolve) => {
      socket.emit('message:send', { conversationId: activeId, content }, (response) => {
        if (response?.error) {
          showToast(response.error, 'error');
          resolve(false);
        } else {
          resolve(true);
        }
      });
    });
  }

  function handleTypingChange(isTyping) {
    if (!activeId) return;
    getSocket().emit('typing', { conversationId: activeId, isTyping });
  }

  // --- File sharing ---
  async function handleAttachFile(file) {
    if (!activeId) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch(`${API_URL}/conversations/${activeId}/files`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-CSRF-Token': getCsrfToken() || '' },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      // The new message arrives back through the 'message:new' socket
      // event (the sender's own tab is in the conversation room too),
      // so no need to manually insert it here.
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUploading(false);
    }
  }

  // --- Starting a new direct conversation ---
  async function handleSelectNewChatUser(targetUser) {
    try {
      const data = await apiRequest('/conversations', { method: 'POST', body: { userId: targetUser.id } });
      setShowNewChat(false);
      await loadConversations();
      selectConversation(data.conversationId);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // --- Starting a new group ---
  async function handleGroupCreated(conversationId) {
    setShowNewGroup(false);
    await loadConversations();
    selectConversation(conversationId);
    showToast('Group created.', 'success');
  }

  return (
    <Layout fullWidth>
      <div className="h-[calc(100vh-4rem)] flex">
        {/* Sidebar */}
        <aside
          className={`w-full sm:w-80 shrink-0 border-r border-gray-100 bg-white flex flex-col
            ${activeId ? 'hidden sm:flex' : 'flex'}`}
        >
          <div className="p-4 flex items-center justify-between border-b border-gray-100">
            <h1 className="font-bold text-gray-900">Messages</h1>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => setShowNewGroup(true)}>+ Group</Button>
              <Button size="sm" onClick={() => setShowNewChat(true)}>+ Chat</Button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            {conversations === null ? (
              <div className="flex justify-center py-10">
                <Spinner />
              </div>
            ) : conversations.length === 0 ? (
              <EmptyState
                title="No conversations yet"
                description="Start a new conversation to say hello."
                action={<Button size="sm" onClick={() => setShowNewChat(true)}>Start chatting</Button>}
              />
            ) : (
              conversations.map((c) => (
                <ConversationListItem
                  key={c.id}
                  conversation={c}
                  active={c.id === activeId}
                  onClick={() => selectConversation(c.id)}
                  currentUserId={user.id}
                />
              ))
            )}
          </div>
        </aside>

        {/* Chat panel */}
        <section className={`flex-1 flex flex-col bg-gray-50 ${activeId ? 'flex' : 'hidden sm:flex'}`}>
          {!activeConversation ? (
            <div className="flex-1 flex items-center justify-center">
              <EmptyState
                title="Select a conversation"
                description="Choose someone from the list, or start a new conversation."
              />
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 bg-white">
                <button className="sm:hidden text-gray-500" onClick={() => setActiveId(null)}>
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                  </svg>
                </button>

                {activeConversation.type === 'group' ? (
                  <div className="h-9 w-9 rounded-full bg-gray-200 text-gray-500 flex items-center justify-center shrink-0">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-5.13a4 4 0 11-4-4 4 4 0 014 4zm6 4a4 4 0 10-4-4" />
                    </svg>
                  </div>
                ) : (
                  <Avatar
                    name={activeConversation.other_user_name || 'Unknown'}
                    avatarUrl={activeConversation.other_user_avatar}
                    online={activeConversation.other_user_online}
                  />
                )}

                <button
                  className="flex-1 text-left"
                  onClick={() => activeConversation.type === 'group' && setShowGroupInfo((s) => !s)}
                >
                  <p className="text-sm font-semibold text-gray-800">
                    {activeConversation.type === 'group'
                      ? activeConversation.name
                      : activeConversation.other_user_name || 'Unknown user'}
                  </p>
                  <p className="text-xs text-gray-400">
                    {typingUserIds.size > 0
                      ? 'Typing...'
                      : activeConversation.type === 'group'
                      ? `${activeConversation.participant_count} members`
                      : activeConversation.other_user_online
                      ? 'Online'
                      : 'Offline'}
                  </p>
                </button>

                {activeConversation.type === 'group' && (
                  <button
                    onClick={() => setShowGroupInfo((s) => !s)}
                    className={`p-2 rounded-full transition ${showGroupInfo ? 'bg-blue-50 text-brand' : 'text-gray-400 hover:bg-gray-100'}`}
                    aria-label="Group info"
                  >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                      <circle cx="12" cy="12" r="9" />
                      <path strokeLinecap="round" d="M12 16v-4M12 8h.01" />
                    </svg>
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto px-4 py-4">
                {loadingMessages ? (
                  <div className="flex justify-center py-10">
                    <Spinner />
                  </div>
                ) : messages.length === 0 ? (
                  <EmptyState title="Say hello 👋" description="No messages here yet." />
                ) : (
                  messages.map((m) => (
                    <MessageBubble
                      key={m.id}
                      message={m}
                      isOwn={m.sender_id === user.id}
                      showSenderName={activeConversation.type === 'group'}
                    />
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>

              <MessageInput
                onSend={handleSend}
                onTyping={handleTypingChange}
                onAttach={handleAttachFile}
                uploading={uploading}
              />
            </>
          )}
        </section>

        {showGroupInfo && activeConversation?.type === 'group' && (
          <GroupInfoPanel
            conversation={activeConversation}
            currentUserId={user.id}
            onClose={() => setShowGroupInfo(false)}
            onLeftOrRemoved={() => {
              setShowGroupInfo(false);
              setActiveId(null);
              loadConversations();
            }}
            onRenamed={(name) => {
              setConversations((prev) => prev.map((c) => (c.id === activeId ? { ...c, name } : c)));
            }}
          />
        )}
      </div>

      {showNewChat && (
        <NewConversationModal
          onClose={() => setShowNewChat(false)}
          onSelectUser={handleSelectNewChatUser}
        />
      )}

      {showNewGroup && (
        <NewGroupModal
          onClose={() => setShowNewGroup(false)}
          onCreated={handleGroupCreated}
        />
      )}
    </Layout>
  );
}

export default function Messages() {
  return (
    <RequireAuth>
      <MessagesContent />
    </RequireAuth>
  );
}
