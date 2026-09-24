import React from 'react';
import ReactDOM from 'react-dom/client';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { theme, installGlobalErrorReporting } from '@shift-tracker/ui';
import { BrowserRouter } from 'react-router';
import { App } from './App';
import { reportClientError } from './services/observabilityService';

// Covers everything React's AppErrorBoundary can't: window.onerror and
// unhandled promise rejections, outside the render tree (frontend TDD §10
// revision note, 2026-09-24). Must run before the first render.
installGlobalErrorReporting({
  appName: 'web-platform',
  releaseHash: import.meta.env.VITE_RELEASE_HASH ?? 'dev',
  onReport: reportClientError,
});

const root = ReactDOM.createRoot(document.getElementById('root')!);

root.render(
  <React.StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ThemeProvider>
  </React.StrictMode>
);
