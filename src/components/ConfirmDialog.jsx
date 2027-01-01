// ConfirmDialog — remplacement stylé du confirm() natif. Usage via useConfirm().
// Centralisé pour discipline action destructive (couleur danger, séparation CTA).

import { createContext, useCallback, useContext, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import Modal from './Modal.jsx';

const ConfirmCtx = createContext(null);

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);

  const confirm = useCallback(({ title = 'Confirmer', message, danger = false, confirmLabel = 'Confirmer', cancelLabel = 'Annuler' }) => {
    return new Promise((resolve) => setState({ title, message, danger, confirmLabel, cancelLabel, resolve }));
  }, []);

  const handle = (ok) => { state?.resolve(ok); setState(null); };

  return (
    <ConfirmCtx.Provider value={{ confirm }}>
      {children}
      <Modal open={!!state} onClose={() => handle(false)} title={state?.title || ''} size="sm">
        {state && (
          <div className="space-y-4">
            <div className="flex gap-3">
              {state.danger && <AlertTriangle className="text-red-600 shrink-0" size={18} />}
              <p className="text-ink-700 dark:text-paper-100 leading-relaxed">{state.message}</p>
            </div>
            <div className="flex gap-3 justify-end">
              <button onClick={() => handle(false)} className="btn-text">{state.cancelLabel}</button>
              <button onClick={() => handle(true)} className={state.danger ? 'btn-danger' : 'btn-primary'}>{state.confirmLabel}</button>
            </div>
          </div>
        )}
      </Modal>
    </ConfirmCtx.Provider>
  );
}

export const useConfirm = () => useContext(ConfirmCtx) || { confirm: async () => window.confirm('Confirmer ?') };
