import { memo, useSyncExternalStore } from 'react';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import { toastStore } from '../../hooks/useToast/toastStore';

/**
 * Notification surface (frontend TDD §3.1) driven by the shared `useToast`
 * pub/sub store. Mount once, near the app root. Error toasts stay until
 * dismissed; success/info auto-hide after 4s.
 */
export const ToastHost = memo(function ToastHost() {
  const toasts = useSyncExternalStore(toastStore.subscribe, toastStore.getSnapshot);

  return (
    <>
      {toasts.map((toast) => (
        <Snackbar
          key={toast.id}
          open
          autoHideDuration={toast.variant === 'error' ? null : 4000}
          onClose={() => toastStore.dismiss(toast.id)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        >
          <Alert
            severity={toast.variant}
            onClose={() => toastStore.dismiss(toast.id)}
            variant="filled"
          >
            {toast.message}
          </Alert>
        </Snackbar>
      ))}
    </>
  );
});
