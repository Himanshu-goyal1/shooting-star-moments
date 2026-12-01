import { AlertCircle, Sparkles, X } from 'lucide-react';
import { useSkyStore } from '../../store/useSkyStore.js';

export default function ToastNotification() {
  const toasts = useSkyStore((s) => s.toasts);
  const removeToast = useSkyStore((s) => s.removeToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      style={{
        position: 'fixed',
        top: '5.5rem',
        right: '1.25rem',
        zIndex: 35,
        display: 'flex',
        flexDirection: 'column',
        gap: '0.55rem',
        maxWidth: '340px',
        pointerEvents: 'none',
      }}
    >
      {toasts.map((toast) => {
        const isError = toast.type === 'error';
        return (
          <div
            key={toast.id}
            className="glass-panel hud-interactive"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              padding: '0.65rem 0.9rem',
              borderRadius: '0.9rem',
              borderColor: isError
                ? 'rgba(253, 164, 175, 0.35)'
                : 'rgba(255, 233, 184, 0.28)',
              fontSize: '0.84rem',
              color: isError ? '#FECDD3' : '#FFF8E7',
              animation: 'modalRise 0.22s ease-out',
            }}
          >
            {isError ? (
              <AlertCircle size={16} color="#FDA4AF" style={{ flexShrink: 0 }} />
            ) : (
              <Sparkles size={16} color="#FFE9B8" style={{ flexShrink: 0 }} />
            )}
            <span style={{ flex: 1, lineHeight: 1.35 }}>{toast.message}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => removeToast(toast.id)}
              style={{
                background: 'none',
                border: 'none',
                color: 'rgba(255,255,255,0.6)',
                cursor: 'pointer',
                display: 'flex',
                padding: '0.15rem',
              }}
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
