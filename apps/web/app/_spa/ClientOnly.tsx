'use client';

import { useEffect, useState } from 'react';

interface Props {
  routePath: string;
  children: React.ReactNode;
}

export function ClientOnly({ routePath, children }: Props) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100vh',
          fontFamily: 'system-ui, sans-serif',
          color: '#666',
        }}
      >
        加载中...
      </div>
    );
  }

  return <>{children}</>;
}
