import Modal from './Modal.jsx';
import { useTr } from '../lib/ui.js';

// A popup that asks before something is deleted.
export default function ConfirmModal({ title, message, confirmLabel, onConfirm, onCancel }) {
  const tr = useTr();
  return (
    <Modal title={title} onClose={onCancel} width={440}>
      <p className="confirm-text">{message}</p>
      <div className="form-actions">
        <button className="btn" onClick={onCancel} autoFocus>{tr('Cancel')}</button>
        <button className="btn danger-solid" onClick={onConfirm}>{confirmLabel || tr('Delete')}</button>
      </div>
    </Modal>
  );
}
