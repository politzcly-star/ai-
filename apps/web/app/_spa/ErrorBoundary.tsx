'use client';

import React, { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('=== SPA ErrorBoundary caught ===');
    console.error('Error:', error?.message, error?.stack);
    console.error('ErrorInfo:', errorInfo?.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100vh',
            fontFamily: 'system-ui, sans-serif',
            color: '#333',
            padding: '2rem',
          }}
        >
          <h2 style={{ color: '#c00' }}>应用加载失败</h2>
          <pre style={{ fontSize: '12px', color: '#666', maxWidth: '600px', overflow: 'auto' }}>
            {this.state.error?.message}
          </pre>
          <pre style={{ fontSize: '10px', color: '#999', maxWidth: '800px', overflow: 'auto', maxHeight: '300px' }}>
            {this.state.error?.stack}
          </pre>
          <button onClick={() => window.location.reload()}>重新加载</button>
        </div>
      );
    }
    return this.props.children;
  }
}
