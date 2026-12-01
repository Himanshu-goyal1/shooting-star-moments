import { useEffect } from 'react';
import SkyCanvas from './components/canvas/SkyCanvas.jsx';
import CreateMomentModal from './components/ui/CreateMomentModal.jsx';
import MomentDetailModal from './components/ui/MomentDetailModal.jsx';
import Navbar from './components/ui/Navbar.jsx';
import ReplayControls from './components/ui/ReplayControls.jsx';
import ToastNotification from './components/ui/ToastNotification.jsx';
import { disconnectSocketClient, initSocketClient } from './services/socket.js';
import { useSkyStore } from './store/useSkyStore.js';

export default function App() {
  const loadInitialMoments = useSkyStore((s) => s.loadInitialMoments);
  const hasInteracted = useSkyStore((s) => s.hasInteracted);
  const mode = useSkyStore((s) => s.mode);
  const markInteracted = useSkyStore((s) => s.markInteracted);

  useEffect(() => {
    loadInitialMoments();
    initSocketClient();

    return () => {
      disconnectSocketClient();
    };
  }, [loadInitialMoments]);

  return (
    <main style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      <SkyCanvas />

      <div className="hud-overlay">
        <Navbar />
        <ToastNotification />

        {/* Non-intrusive onboarding hint pill */}
        {mode === 'live' && (
          <div
            style={{
              position: 'fixed',
              bottom: '1.35rem',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 15,
              opacity: hasInteracted ? 0 : 1,
              transition: 'opacity 0.6s ease',
              pointerEvents: hasInteracted ? 'none' : 'auto',
            }}
          >
            <button
              type="button"
              onClick={markInteracted}
              className="glass-panel"
              style={{
                borderRadius: '9999px',
                padding: '0.5rem 1.05rem',
                fontSize: '0.8rem',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              Drag or WASD to explore &bull; Click any planet or glowing star to fly there
            </button>
          </div>
        )}

        <ReplayControls />
      </div>

      <CreateMomentModal />
      <MomentDetailModal />
    </main>
  );
}
