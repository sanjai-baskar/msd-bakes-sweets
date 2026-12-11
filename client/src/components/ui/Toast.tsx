import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useUiStore } from '../../store/uiStore';

export function Toaster() {
  const toasts = useUiStore((s) => s.toasts);
  const dismiss = useUiStore((s) => s.dismissToast);

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[60] flex max-w-sm flex-col gap-2"
    >
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 text-sage-500 shrink-0" />
          ) : t.type === 'error' ? (
            <AlertCircle className="h-5 w-5 text-berry-600 shrink-0" />
          ) : (
            <Info className="h-5 w-5 text-terracotta-500 shrink-0" />
          );
        return (
          <div
            key={t.id}
            role="status"
            className="flex items-center gap-3 rounded-card border border-line bg-cream-50 px-4 py-3 text-sm font-medium text-cocoa-900 shadow-warmLg"
          >
            {icon}
            <span className="flex-1">{t.text}</span>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              className="flex h-8 w-8 items-center justify-center rounded-control text-cocoa-700 hover:bg-cream-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
