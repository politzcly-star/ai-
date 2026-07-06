"use client";

import { useEffect, useState } from 'react';
import { parseRoute, setRoute } from '../../src/router';
import App from '../../src/App';

interface Props {
  readonly routePath: string;
}

export default function SPAClientPage({ routePath }: Props) {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setRoute(parseRoute(routePath));
    setIsClient(true);
  }, [routePath]);

  // SSR fallback
  if (!isClient) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        backgroundColor: '#f5f5f5',
        fontFamily: 'system-ui, -apple-system, sans-serif'
      }}>
        <div style={{
          textAlign: 'center',
          padding: '40px',
          backgroundColor: 'white',
          borderRadius: '8px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
          maxWidth: '400px'
        }}>
          <h2 style={{ marginBottom: '16px', color: '#333' }}>淘龙</h2>
          <p style={{ color: '#666', marginBottom: '20px' }}>正在加载应用...</p>
          <div style={{
            width: '40px',
            height: '40px',
            border: '3px solid #e0e0e0',
            borderTop: '3px solid #666',
            borderRadius: '50%',
            animation: 'spinnerSpin 1s linear infinite',
            margin: '0 auto'
          }} />
        </div>
        <style>{`
          @keyframes spinnerSpin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  return <App />;
}
