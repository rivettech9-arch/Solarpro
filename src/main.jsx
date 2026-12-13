import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import ErrorBoundary from './ErrorBoundary.jsx'
import OfflineBanner from './components/OfflineBanner.jsx'

// Route native alert/confirm through Electron main dialog to prevent Windows WebContents focus freeze
if (typeof window !== 'undefined' && window.__electronDialog) {
  window.alert = window.__electronDialog.alert;
  window.confirm = window.__electronDialog.confirm;
}

// Lock wheel scrolling on all number inputs (e.g. billing qty, price, GST, kW, stock)
// so scrolling the page after entering a value never alters the number.
if (typeof document !== 'undefined') {
  document.addEventListener(
    'wheel',
    (e) => {
      const active = document.activeElement;
      const target = e.target;
      if (active && active.tagName === 'INPUT' && active.type === 'number') {
        active.blur();
      } else if (target && target.tagName === 'INPUT' && target.type === 'number') {
        target.blur();
      }
    },
    { passive: true, capture: true }
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <OfflineBanner />
      <App />
    </ErrorBoundary>
  </React.StrictMode>
)
