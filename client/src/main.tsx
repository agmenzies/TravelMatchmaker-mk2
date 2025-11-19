import React, { Component } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { registerServiceWorker, checkForPWAInstall } from "./lib/pwa";
// Cache-buster functionality removed (archived)

// Error boundary component
class ErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("React Error Boundary caught an error:", error, errorInfo);
    console.error("Error stack:", error.stack);
    console.error("Component stack:", errorInfo.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <h1 className="text-2xl font-bold mb-4">Something went wrong</h1>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Client-side HTML integrity check
const checkHTMLIntegrity = () => {
  const html = document.documentElement.outerHTML;
  const doctypeCount = (html.match(/<!DOCTYPE html>/gi) || []).length;
  const htmlCount = (html.match(/<html[^>]*>/gi) || []).length;
  
  if (doctypeCount > 1 || htmlCount > 1) {
    console.error('❌ Client detected malformed HTML:', {
      doctypeCount, htmlCount,
      url: window.location.href,
      userAgent: navigator.userAgent
    });
    
    // Report to server for debugging
    fetch('/api/log-error', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'malformed_html',
        doctypeCount,
        htmlCount,
        url: window.location.href,
        userAgent: navigator.userAgent
      })
    }).catch(console.error);
  }
};

// Blank screen detection and recovery
const setupBlankScreenDetection = () => {
  let renderTimeout: NodeJS.Timeout;
  let isAppRendered = false;

  // Mark app as rendered when React mounts successfully
  const markAppRendered = () => {
    isAppRendered = true;
    clearTimeout(renderTimeout);
  };

  // Set a timeout to detect if app never renders
  renderTimeout = setTimeout(() => {
    if (!isAppRendered) {
      console.error('❌ Blank screen detected - React app failed to render within 10 seconds');
      
      // Log the error
      fetch('/api/log-error', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'blank_screen',
          url: window.location.href,
          userAgent: navigator.userAgent,
          timestamp: new Date().toISOString()
        })
      }).catch(console.error);

      // Show fallback UI
      const rootElement = document.getElementById('root');
      if (rootElement && (!rootElement.innerHTML || rootElement.innerHTML.trim() === '')) {
        rootElement.innerHTML = `
          <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; font-family: system-ui; text-align: center; padding: 20px;">
            <h1 style="color: #dc2626; margin-bottom: 16px;">Loading Error</h1>
            <p style="color: #6b7280; margin-bottom: 24px; max-width: 400px;">
              The application failed to load properly. This might be due to a network issue or cached content.
            </p>
            <div style="display: flex; gap: 12px; flex-wrap: wrap; justify-content: center;">
              <button onclick="window.location.reload()" style="background: #2563eb; color: white; border: none; padding: 12px 24px; border-radius: 6px; cursor: pointer; font-weight: 500;">
                Reload Page
              </button>
              <button onclick="location.href='/'" style="background: #6b7280; color: white; border: none; padding: 12px 24px; border-radius: 6px; cursor: pointer; font-weight: 500;">
                Go Home
              </button>
            </div>
            <details style="margin-top: 24px; max-width: 500px;">
              <summary style="cursor: pointer; color: #6b7280;">Technical Details</summary>
              <pre style="background: #f3f4f6; padding: 12px; border-radius: 4px; font-size: 12px; overflow: auto; margin-top: 8px; text-align: left;">URL: ${window.location.href}
User Agent: ${navigator.userAgent}
Timestamp: ${new Date().toISOString()}</pre>
            </details>
          </div>
        `;
      }
    }
  }, 10000); // 10 second timeout

  return markAppRendered;
};

// Check HTML integrity when page loads
checkHTMLIntegrity();

// Setup blank screen detection
const markAppRendered = setupBlankScreenDetection();

// Register service worker for PWA
registerServiceWorker();

// Check for PWA install prompt
checkForPWAInstall();

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element not found");
}

// Enhanced ErrorBoundary that reports successful renders
class EnhancedErrorBoundary extends ErrorBoundary {
  componentDidMount() {
    // Mark app as successfully rendered
    markAppRendered();
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    super.componentDidCatch(error, errorInfo);
    
    // Report render error to server
    fetch('/api/log-error', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'react_error',
        error: error.message,
        stack: error.stack,
        componentStack: errorInfo.componentStack,
        url: window.location.href,
        userAgent: navigator.userAgent
      })
    }).catch(console.error);
  }
}

createRoot(rootElement).render(
  <EnhancedErrorBoundary>
    <App />
  </EnhancedErrorBoundary>
);