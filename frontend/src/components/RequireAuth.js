import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '@/lib/authContext';
import LoadingScreen from './Loading';

/**
 * Wrap any page's content in this to require login:
 *   <RequireAuth><DashboardContent /></RequireAuth>
 *
 * This is a UX convenience, not the real security boundary — every
 * protected API route is independently guarded by requireAuth on the
 * backend, so a user can never see real data just by bypassing this.
 */
export default function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/login?next=${encodeURIComponent(router.asPath)}`);
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return <LoadingScreen label="Checking your session..." />;
  }

  return children;
}
