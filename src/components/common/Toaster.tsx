import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useToastStore } from '@/stores/toast';

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed right-3 bottom-20 z-50 flex w-[calc(100%-1.5rem)] max-w-sm flex-col gap-2 md:bottom-4 md:right-4"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          role="status"
          className={cn(
            'flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm shadow-lg',
            item.variant === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
              : 'border-destructive/30 bg-destructive text-destructive-foreground',
          )}
        >
          {item.variant === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span className="flex-1 font-medium">{item.title}</span>
          {item.action && (
            <Link
              to={item.action.to}
              onClick={() => dismiss(item.id)}
              className="shrink-0 rounded bg-emerald-700 px-2 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              {item.action.label}
            </Link>
          )}
          <button
            type="button"
            onClick={() => dismiss(item.id)}
            className="rounded p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
