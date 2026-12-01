import { Alert as BootstrapAlert } from 'react-bootstrap';
import './Alert.css';

const variants = {
  info: 'info',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
};

export default function Alert({ variant = 'info', className = '', children, ...props }) {
  const role = variant === 'danger' ? 'alert' : 'status';

  return (
    <BootstrapAlert
      variant={variants[variant] ?? variants.info}
      role={role}
      aria-live={role === 'alert' ? 'assertive' : 'polite'}
      className={`ui-alert ${className}`.trim()}
      {...props}
    >
      {children}
    </BootstrapAlert>
  );
}
