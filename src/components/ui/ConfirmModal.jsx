import { useId } from 'react';
import { Modal } from 'react-bootstrap';
import './Button.css';
import './ConfirmModal.css';

const buttonVariants = {
  primaria: 'ui-button--primary',
  secundaria: 'ui-button--secondary',
  contorno: 'ui-button--outline',
  perigo: 'ui-button--danger',
};

export default function ConfirmModal({
  show,
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'primaria',
  confirmDisabled = false,
  cancelDisabled = false,
  onConfirm,
  onCancel,
}) {
  const id = useId();

  return (
    <Modal
      show={show}
      onHide={onCancel}
      centered
      backdropClassName="ui-confirm-modal-backdrop"
      className="ui-confirm-modal"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
    >
      <Modal.Header closeButton closeLabel="Fechar">
        <Modal.Title id={`${id}-title`}>{title}</Modal.Title>
      </Modal.Header>
      <Modal.Body id={`${id}-description`}>{message}</Modal.Body>
      <Modal.Footer>
        <button
          type="button"
          className="ui-button ui-button--outline"
          onClick={onCancel}
          disabled={cancelDisabled}
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          className={`ui-button ${buttonVariants[variant] ?? buttonVariants.primaria}`}
          onClick={onConfirm}
          disabled={confirmDisabled}
        >
          {confirmLabel}
        </button>
      </Modal.Footer>
    </Modal>
  );
}
