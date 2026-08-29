const { createClient } = require('@supabase/supabase-js');
const env = require('./env');

// This client is server-only. Never expose the service-role key through the
// frontend or a NEXT_PUBLIC_* variable: it bypasses Supabase Storage RLS.
const supabase = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

module.exports = { supabase, storageBucket: env.supabaseStorageBucket };
