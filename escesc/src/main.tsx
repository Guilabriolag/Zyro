import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';

declare global {
  interface Window {
    __ttReady?: boolean;
  }
}

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>
  );
  // O splash do index.html só sai depois que o React realmente desenhou algo.
  requestAnimationFrame(() => {
    window.__ttReady = true;
    document.getElementById('boot')?.remove();
  });
}
