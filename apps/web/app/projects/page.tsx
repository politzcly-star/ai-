'use client';

import { Component, type ReactNode } from 'react';
import { useEffect } from 'react';
import { parseRoute, setRoute } from '../../src/router';
import App from '../../src/App';

// Error Boundary
interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class AppErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[Projects] Error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '40px', textAlign: 'center' }}>
          <h1>加载失败</h1>
          <p style={{ color: '#666' }}>应用初始化时发生错误</p>
          <pre style={{ textAlign: 'left', fontSize: '12px', color: '#999' }}>
            {this.state.error?.message}
          </pre>
          <button onClick={() => window.location.reload()} style={{ marginTop: '20px', padding: '10px 20px' }}>
            重新加载
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function ProjectsPage() {
  useEffect(() => {
    setRoute(parseRoute(window.location.pathname));
  }, []);

  return (
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  );
}
