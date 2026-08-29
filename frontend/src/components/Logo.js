import { useState } from 'react';
import Link from 'next/link';

/**
 * The supplied Swiftcore Solutions logo lives at frontend/public/logo.png.
 * If that asset ever cannot be loaded, fall back to a text wordmark.
 */
export default function Logo({ className = '', iconOnly = false }) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <Link href="/" className={`flex items-center gap-2 shrink-0 ${className}`}>
      {!imgFailed ? (
        <img
          src="/logo.png"
          alt="Swiftcore Solutions"
          className="h-8 w-auto"
          onError={(e) => {
            setImgFailed(true);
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
