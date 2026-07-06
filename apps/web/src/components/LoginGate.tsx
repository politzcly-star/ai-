import { useEffect, useState } from 'react';
import { useAuth } from '../state/auth';
import { AuthModal } from './HomeLayout';

interface LoginGateProps {
  children: React.ReactNode;
}

export function LoginGate({ children }: LoginGateProps) {
  const { user, loading, initialized, loginTrigger } = useAuth();
  const [gateOpen, setGateOpen] = useState(false);

  useEffect(() => {
    if (loginTrigger > 0) {
      setGateOpen(true);
    }
  }, [loginTrigger]);

  // Close gate when user becomes authenticated
  useEffect(() => {
    if (user) {
      setGateOpen(false);
    }
  }, [user]);

  // SSR-safe: show loading state, but don't block hydration
  // On SSR, initialized is false, so we show loading
  // On CSR hydration, React will match this with the same SSR output
  // The loading state will update once auth state is determined
  if (!initialized || loading) {
    return (
      <div className="auth-loading" suppressHydrationWarning>
        <div className="auth-loading-spinner" suppressHydrationWarning />
      </div>
    );
  }

  // Show children when gate is closed (either not logged in + gate closed, or logged in)
  if (!gateOpen) {
    return <>{children}</>;
  }

  return (
    <AuthModal onClose={() => setGateOpen(false)} />
  );
}
