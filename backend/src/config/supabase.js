const { createClient } = require('@supabase/supabase-js');
const env = require('./env');

// This client is server-only. Never expose the service-role key through the
// frontend or a NEXT_PUBLIC_* variable: it bypasses Supabase Storage RLS.
// Production is stopped by env.js when these are absent. Keeping the client
// nullable in development lets a fresh checkout start its non-storage routes
// and returns a useful 503 for uploads instead of crashing at module load.
const storageConfigured = Boolean(env.supabaseUrl && env.supabaseServiceRoleKey);
const supabase = storageConfigured
  ? createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  : null;

async function getStorageHealth() {
  if (!supabase) {
    return { available: false, bucket: env.supabaseStorageBucket, error: 'unavailable' };
  }

  try {
    const { error } = await supabase.storage.from(env.supabaseStorageBucket).list('', { limit: 1 });
    return {
      available: !error,
      bucket: env.supabaseStorageBucket,
      // Do not expose Supabase's raw error response, URL, or keys.
      error: error ? 'unavailable' : null,
    };
  } catch (err) {
    // A DNS/network failure must not turn the application health route into
    // an HTTP 500 or leak a provider error body.
    return { available: false, bucket: env.supabaseStorageBucket, error: 'unavailable' };
  }
}

module.exports = {
  supabase,
  storageBucket: env.supabaseStorageBucket,
  getStorageHealth,
};
