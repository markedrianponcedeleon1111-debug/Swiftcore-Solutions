export default function Offline() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4 text-center">
      <div className="h-12 w-12 rounded-xl bg-brand text-white flex items-center justify-center font-bold text-lg mb-4">
        S
      </div>
      <h1 className="text-xl font-bold text-gray-900 mb-2">You&apos;re offline</h1>
      <p className="text-sm text-gray-500 max-w-sm">
        Swiftcore Solutions needs an internet connection for messaging. Reconnect and try again.
      </p>
      <button
        onClick={() => window.location.reload()}
        className="mt-6 px-4 py-2 rounded-lg bg-brand hover:bg-brand-dark text-white text-sm font-medium transition"
      >
        Retry
      </button>
    </main>
  );
}
