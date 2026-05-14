import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import Modal from './Modal';

interface ConfirmContextType {
  showAlert: (message: string, title?: string) => void;
  showConfirm: (message: string, title?: string) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextType | null>(null);

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used within ConfirmProvider');
  return ctx;
}

interface ModalState {
  open: boolean;
  title: string;
  message: string;
  variant: 'alert' | 'confirm';
  confirmResolve?: (value: boolean) => void;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [modal, setModal] = useState<ModalState>({
    open: false,
    title: '',
    message: '',
    variant: 'alert',
  });

  const showAlert = useCallback((message: string, title = '提示') => {
    setModal({ open: true, title, message, variant: 'alert' });
  }, []);

  const showConfirm = useCallback((message: string, title = '确认'): Promise<boolean> => {
    return new Promise((resolve) => {
      setModal({
        open: true,
        title,
        message,
        variant: 'confirm',
        confirmResolve: resolve,
      });
    });
  }, []);

  const handleClose = useCallback(() => {
    if (modal.variant === 'confirm') {
      modal.confirmResolve?.(false);
    }
    setModal((prev) => ({ ...prev, open: false }));
  }, [modal]);

  const handleConfirm = useCallback(() => {
    modal.confirmResolve?.(true);
    setModal((prev) => ({ ...prev, open: false }));
  }, [modal]);

  return (
    <ConfirmContext.Provider value={{ showAlert, showConfirm }}>
      {children}
      <Modal
        open={modal.open}
        onClose={handleClose}
        title={modal.title}
        variant={modal.variant}
        onConfirm={modal.variant === 'confirm' ? handleConfirm : undefined}
      >
        {modal.message}
      </Modal>
    </ConfirmContext.Provider>
  );
}
