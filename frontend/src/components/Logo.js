import { useState } from 'react';
import Link from 'next/link';

/**
 * Drop your Swiftcore Solutions logo into `frontend/public/` as `logo.svg`
 * or `logo.png` and it will automatically appear here — no code changes
 * needed. Until then, a text wordmark is shown instead.
 */
export default function Logo({ className = '', iconOnly = false }) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <Link href="/" className={`flex items-center gap-2 shrink-0 ${className}`}>
      {!imgFailed ? (
        <img
          src="/logo.svg"
          alt="Swiftcore Solutions"
          className="h-8 w-auto"
          onError={(e) => {
            // Try the .png fallback once, then give up and show the text wordmark.
            if (e.currentTarget.src.endsWith('logo.svg')) {
              e.currentTarget.src = '/logo.png';
            } else {
              setImgFailed(true);
            }
          }}
        />
      ) : (
        <>
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white font-bold text-sm">
            S
          </span>
          {!iconOnly && (
            <span className="text-lg font-bold text-gray-900 tracking-tight">
              Swiftcore <span className="text-brand">Solutions</span>
            </span>
          )}
        </>
      )}
    </Link>
  );
}
