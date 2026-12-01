import { Outlet } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

export default function ToastLayout() {
  return (
    <>
      <Outlet />
      <Toaster
        position="top-right"
        containerStyle={{ zIndex: 100002 }}
        toastOptions={{
          duration: 4500,
          ariaProps: { role: 'status', 'aria-live': 'polite' },
          style: {
            maxWidth: 'calc(100vw - 32px)',
            padding: '12px 16px',
            borderRadius: '10px',
            background: '#12302c',
            color: '#fff',
            fontSize: '16px',
            lineHeight: 1.5,
          },
          success: {
            ariaProps: { role: 'status', 'aria-live': 'polite' },
            style: { background: '#0a5a55', color: '#fff' },
            iconTheme: { primary: '#fff', secondary: '#0a5a55' },
          },
          error: {
            ariaProps: { role: 'alert', 'aria-live': 'assertive' },
            style: { background: '#811515', color: '#fff' },
            iconTheme: { primary: '#fff', secondary: '#811515' },
          },
        }}
      />
    </>
  );
}
