import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';
import { installChunkRecovery } from './chunkRecovery.ts';

installChunkRecovery();

// Safari < 15.4 compatibility guards for bundled SDKs (e.g. Firebase)
if (typeof Object.hasOwn !== 'function') {
  Object.defineProperty(Object, 'hasOwn', {
    value: (obj: object, prop: PropertyKey) =>
      Object.prototype.hasOwnProperty.call(obj, prop),
    configurable: true,
    writable: true,
  });
}

if (typeof Array.prototype.at !== 'function') {
  Object.defineProperty(Array.prototype, 'at', {
    value: function (this: unknown[], index: number) {
      const len = this.length;
      const n = index >= 0 ? index : len + index;
      return n >= 0 && n < len ? this[n] : undefined;
    },
    configurable: true,
    writable: true,
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
