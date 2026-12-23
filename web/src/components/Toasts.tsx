import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Info, TriangleAlert, X, XCircle } from 'lucide-react';
import type { ToastItem } from '../lib/useSparkPass';
import { useI18n } from '../lib/i18n';

interface ToastsProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

const ICONS = {
  success: CheckCircle2,
  info: Info,
  warn: TriangleAlert,
  error: XCircle,
} as const;

export function Toasts({ toasts, onDismiss }: ToastsProps) {
  const { lang } = useI18n();
  return (
    <div className="toast-stack" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const Icon = ICONS[toast.tone];
          return (
            <motion.div
              key={toast.id}
              className={`toast toast--${toast.tone}`}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.22 }}
            >
              <span className="toast__icon">
                <Icon size={18} />
              </span>
              <div className="toast__body">
                <strong>{toast.title}</strong>
                {toast.message && <span>{toast.message}</span>}
              </div>
              <button
                className="toast__close"
                onClick={() => onDismiss(toast.id)}
                aria-label={lang === 'en' ? 'Dismiss' : '关闭提示'}
              >
                <X size={14} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
