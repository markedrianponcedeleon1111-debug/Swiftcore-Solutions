import { useEffect, useState } from 'react';
import { API_URL, getAccessToken } from '@/lib/api';

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function FileTypeIcon({ category }) {
  if (category === 'video') {
    return (
      <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 10l5-3v10l-5-3M4 6h9a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V8a2 2 0 012-2z" />
      </svg>
    );
  }
  return (
    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.5L13.5 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M13 3v6h6" />
    </svg>
  );
}

export default function FileMessage({ file, isOwn }) {
  const downloadUrl = `${API_URL}/files/${file.id}/download`;
  const [imgSrc, setImgSrc] = useState(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (file.category !== 'image') return;
    let objectUrl;
    let cancelled = false;

    // Images are embedded inline (an <img> subresource request), which
    // won't carry our auth cookie cross-origin — so fetch it explicitly
    // with credentials and render the result as a blob URL instead.
    const headers = getAccessToken() ? { Authorization: `Bearer ${getAccessToken()}` } : {};
    fetch(downloadUrl, { credentials: 'include', headers })
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.blob();
      })
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setImgSrc(objectUrl);
      })
      .catch(() => setImgFailed(true));

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [downloadUrl, file.category]);

  async function handleDownload() {
    try {
      const token = getAccessToken();
      const res = await fetch(downloadUrl, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Download failed.');
      const objectUrl = URL.createObjectURL(await res.blob());
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = file.name;
      link.click();
      URL.revokeObjectURL(objectUrl);
    } catch {
      window.alert('The file could not be downloaded. Please try again.');
    }
  }

  if (file.category === 'image' && !imgFailed) {
    return (
      <button type="button" onClick={handleDownload} className="block max-w-[220px] rounded-lg overflow-hidden text-left">
        {imgSrc ? (
          <img src={imgSrc} alt={file.name} className="max-h-60 w-auto object-cover" />
        ) : (
          <div className="h-32 w-48 bg-gray-100 animate-pulse rounded-lg" />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleDownload}
      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 max-w-[240px] transition
        ${isOwn ? 'bg-white/15 hover:bg-white/25' : 'bg-white hover:bg-gray-50 border border-gray-200'}`}
    >
      <FileTypeIcon category={file.category} />
      <div className="min-w-0">
        <p className="text-sm font-medium truncate">{file.name}</p>
        <p className={`text-xs ${isOwn ? 'opacity-75' : 'text-gray-400'}`}>{formatFileSize(file.size)}</p>
      </div>
    </button>
  );
}
