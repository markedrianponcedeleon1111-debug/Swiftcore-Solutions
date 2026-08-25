import { formatMessageTime } from '@/lib/time';
import FileMessage from './FileMessage';

export default function MessageBubble({ message, isOwn, showSenderName }) {
  return (
    <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'} mb-2`}>
      <div className={`max-w-[75%] sm:max-w-[60%] ${isOwn ? 'items-end' : 'items-start'} flex flex-col`}>
        {showSenderName && !isOwn && (
          <span className="text-[11px] text-gray-400 px-1 mb-0.5">{message.sender_name}</span>
        )}
        {message.message_type === 'file' && message.file ? (
          <FileMessage file={message.file} isOwn={isOwn} />
        ) : (
          <div
            className={`px-3.5 py-2 rounded-2xl text-sm leading-relaxed break-words
              ${isOwn
                ? 'bg-brand text-white rounded-br-sm'
                : 'bg-gray-100 text-gray-800 rounded-bl-sm'
              }`}
          >
            {message.content}
          </div>
        )}
        <span className="text-[11px] text-gray-400 mt-1 px-1">
          {formatMessageTime(message.created_at)}
        </span>
      </div>
    </div>
  );
}
