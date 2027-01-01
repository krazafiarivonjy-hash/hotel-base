import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Modal({ open, onClose, title, children, size = 'md' }) {
  // ESC closes, focus-trap-light: return focus to document after close
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  const w = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop animate-fade-in"
      style={{ isolation: 'isolate' }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}>
      <div
        className={`bg-paper-50 dark:bg-ink-800 w-full ${w} rounded-t-lg sm:rounded-md border border-ink-200/70 dark:border-ink-700 max-h-[90vh] overflow-auto scroll-thin popover-shadow animate-scale-in`}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-ink-200/70 dark:border-ink-700 sticky top-0 bg-paper-50 dark:bg-ink-800 z-10">
          <h2 className="display text-lg text-ink-900 dark:text-paper-50 font-medium">{title}</h2>
          <button
            onClick={onClose}
            className="p-2 -mr-2 rounded press-scale text-ink-500 dark:text-ink-300 hover:text-ink-900 dark:hover:text-paper-50"
            style={{ minWidth: 40, minHeight: 40 }}
            aria-label="Fermer">
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>
        <div className="px-5 py-5">{children}</div>
      </div>
    </div>
  );
}
