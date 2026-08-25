import Avatar from './Avatar';
import { formatRelativeTime } from '@/lib/time';

function GroupIcon({ className = 'h-5 w-5' }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-5.13a4 4 0 11-4-4 4 4 0 014 4zm6 4a4 4 0 10-4-4" />
    </svg>
  );
}

export default function ConversationListItem({ conversation, active, onClick, currentUserId }) {
  const isGroup = conversation.type === 'group';
  const displayName = isGroup ? conversation.name : conversation.other_user_name || 'Unknown user';

  const isOwnLastMessage = conversation.last_message_sender_id === currentUserId;
  const senderPrefix = isOwnLastMessage
    ? 'You: '
    : isGroup && conversation.last_message_sender_name
    ? `${conversation.last_message_sender_name.split(' ')[0]}: `
    : '';
  const isFilePreview = conversation.last_message_type === 'file';
  const preview = conversation.last_message_content
    ? `${senderPrefix}${isFilePreview ? '📎 ' : ''}${conversation.last_message_content}`
    : 'No messages yet';

  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition
        ${active ? 'bg-blue-50' : 'hover:bg-gray-50'}`}
    >
      {isGroup ? (
        <div className="h-9 w-9 rounded-full bg-gray-200 text-gray-500 flex items-center justify-center shrink-0">
          <GroupIcon className="h-4 w-4" />
        </div>
      ) : (
        <Avatar
          name={conversation.other_user_name || 'Unknown'}
          avatarUrl={conversation.other_user_avatar}
          online={conversation.other_user_online}
        />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-gray-800 truncate">
            {displayName}
            {isGroup && (
              <span className="ml-1 text-xs text-gray-400 font-normal">
                ({conversation.participant_count})
              </span>
            )}
          </p>
          {conversation.last_message_at && (
            <span className="text-[11px] text-gray-400 shrink-0">
              {formatRelativeTime(conversation.last_message_at)}
            </span>
          )}
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-gray-500 truncate">{preview}</p>
          {conversation.unread_count > 0 && (
            <span className="shrink-0 bg-brand text-white text-[11px] font-semibold rounded-full h-5 min-w-5 px-1.5 flex items-center justify-center">
              {conversation.unread_count > 9 ? '9+' : conversation.unread_count}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}
