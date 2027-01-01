// ToastContext — notifications success/error/info/warning, auto-dismiss 3-4s.
// Usage : const { toast } = useToast(); toast.success('Enregistré'); toast.error('Oups...').

import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

const ToastCtx = createContext(null);

const TYPES = {
  success: { icon: CheckCircle2,  iconCls: 'text-sage-600 dark:text-sage-300' },
  error:   { icon: AlertCircle,   iconCls: 'text-red-600 dark:text-red-400' },
  info:    { icon: Info,          iconCls: 'text-dusk-500 dark:text-dusk-300' },
  warning: { icon: AlertTriangle, iconCls: 'text-emerald-600 dark:text-emerald-300' }
};

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);

  const push = useCallback((type, message, duration = 3500) => {
    const id = Math.random().toString(36).slice(2);
    setItems((prev) => [...prev, { id, type, message }]);
    setTimeout(() => setItems((prev) => prev.filter((i) => i.id !== id)), duration);
  }, []);

  const toast = {
    success: (m) => push('success', m),
    error: (m) => push('error', m, 5000),
    info: (m) => push('info', m),
    warning: (m) => push('warning', m, 4500)
  };

  const dismiss = (id) => setItems((prev) => prev.filter((i) => i.id !== id));

  return (
    <ToastCtx.Provider value={{ toast }}>
      {children}
      <div className="fixed top-4 right-4 left-4 sm:left-auto z-[100] space-y-2 pointer-events-none" aria-live="polite">
        {items.map((item) => {
          const t = TYPES[item.type] || TYPES.info;
          const Icon = t.icon;
          return (
            <div
              key={item.id}
              role="alert"
              className="bg-paper-50 dark:bg-ink-800 border border-ink-200/70 dark:border-ink-700 text-ink-900 dark:text-paper-50 rounded-md p-3 flex items-start gap-2.5 sm:max-w-sm sm:ml-auto pointer-events-auto animate-slide-in popover-shadow">
              <Icon size={16} strokeWidth={1.75} className={t.iconCls + ' shrink-0 mt-0.5'} />
              <div className="flex-1 text-sm leading-relaxed">{item.message}</div>
              <button
                onClick={() => dismiss(item.id)}
                className="shrink-0 text-ink-400 hover:text-ink-700 dark:hover:text-paper-100 p-0.5 -m-0.5 rounded"
                aria-label="Fermer la notification">
                <X size={14} strokeWidth={1.75} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx) || { toast: { success: () => {}, error: () => {}, info: () => {}, warning: () => {} } };
