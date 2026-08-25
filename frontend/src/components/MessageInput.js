import { useRef, useState } from 'react';
import Button from './Button';

let typingTimeout;

const ACCEPTED_TYPES = '.jpg,.jpeg,.png,.gif,.webp,.mp4,.mov,.webm,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv';

export default function MessageInput({ onSend, onTyping, onAttach, uploading }) {
  const [value, setValue] = useState('');
  const [sending, setSending] = useState(false);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);

  function handleChange(e) {
    setValue(e.target.value);

    // Debounced typing indicator: fire "typing" immediately, then
    // "stopped typing" after a pause, without flooding the socket on
    // every keystroke.
    onTyping?.(true);
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => onTyping?.(false), 1500);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed || sending) return;

    setSending(true);
    clearTimeout(typingTimeout);
    onTyping?.(false);

    const ok = await onSend(trimmed);
    setSending(false);
    if (ok) {
      setValue('');
      inputRef.current?.focus();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex items-end gap-2 p-3 border-t border-gray-100 bg-white">
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_TYPES}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onAttach?.(file);
          e.target.value = ''; // allow selecting the same file again later
        }}
      />
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={uploading}
        className="p-2.5 text-gray-400 hover:text-brand rounded-lg hover:bg-gray-50 transition disabled:opacity-50 shrink-0"
        aria-label="Attach file"
        title="Attach a photo, video, or document"
      >
        {uploading ? (
          <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
          </svg>
        ) : (
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 10-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
          </svg>
        )}
      </button>

      <textarea
        ref={inputRef}
        value={value}
        onChange={handleChange}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSubmit(e);
          }
        }}
        placeholder="Type a message..."
        rows={1}
        className="flex-1 resize-none rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-light focus:border-brand max-h-32"
      />
      <Button type="submit" size="md" loading={sending} disabled={!value.trim()}>
        Send
      </Button>
    </form>
  );
}
