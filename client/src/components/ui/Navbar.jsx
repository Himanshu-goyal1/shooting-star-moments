import { Compass, Globe2, History, Orbit, Plus, Sparkles, Stars, ZoomIn, ZoomOut } from 'lucide-react';
import { DEMO_USER_LIST } from '../../config/demoUsers.js';
import { useSkyStore } from '../../store/useSkyStore.js';

export default function Navbar() {
  const mode = useSkyStore((s) => s.mode);
  const replayDate = useSkyStore((s) => s.replayDate);
  const enterReplayMode = useSkyStore((s) => s.enterReplayMode);
  const exitReplayMode = useSkyStore((s) => s.exitReplayMode);
  const openCreateModal = useSkyStore((s) => s.openCreateModal);
  const isSocketConnected = useSkyStore((s) => s.isSocketConnected);
  const momentCount = useSkyStore((s) => s.momentIds.length);

  const focusedPlanetKey = useSkyStore((s) => s.focusedPlanetKey);
  const focusOverview = useSkyStore((s) => s.focusOverview);
  const focusPlanet = useSkyStore((s) => s.focusPlanet);
  const relaunchPlanetComets = useSkyStore((s) => s.relaunchPlanetComets);
  const nudgeZoom = useSkyStore((s) => s.nudgeZoom);

  return (
    <>
      <header
        style={{
          position: 'fixed',
          top: '1rem',
          left: '1rem',
          right: '1rem',
          zIndex: 20,
          display: 'flex',
          justifyContent: 'center',
          pointerEvents: 'none',
        }}
      >
        <nav
          aria-label="Primary navigation"
          className="glass-panel hud-interactive"
          style={{
            width: '100%',
            maxWidth: '1080px',
            borderRadius: '1.15rem',
            padding: '0.65rem 1rem',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
          }}
        >
          {/* Brand & Tagline */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', minWidth: 0 }}>
            <div
              style={{
                width: '2.2rem',
                height: '2.2rem',
                borderRadius: '0.75rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background:
                  'radial-gradient(circle at 30% 30%, rgba(255, 233, 184, 0.35), rgba(165, 243, 252, 0.12))',
                border: '1px solid rgba(255, 233, 184, 0.3)',
                flexShrink: 0,
              }}
            >
              <Sparkles size={18} color="#FFE9B8" />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <h1
                  style={{
                    fontSize: '1rem',
                    fontWeight: 700,
                    letterSpacing: '-0.01em',
                    color: '#F8FAFC',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Shooting Star Moments
                </h1>
                <span
                  title={isSocketConnected ? 'Live sky connected' : 'Connecting to live sky...'}
                  style={{
                    width: '7px',
                    height: '7px',
                    borderRadius: '9999px',
                    backgroundColor: isSocketConnected ? '#4ADE80' : '#FBBF24',
                    boxShadow: isSocketConnected
                      ? '0 0 8px rgba(74, 222, 128, 0.75)'
                      : '0 0 8px rgba(251, 191, 36, 0.6)',
                    flexShrink: 0,
                  }}
                />
              </div>
              <p
                className="font-serif-tagline"
                style={{
                  fontSize: '0.82rem',
                  color: 'rgba(226, 232, 240, 0.78)',
                  lineHeight: 1.2,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                Every small happy moment deserves to become a star.
              </p>
            </div>
          </div>

          {/* Mode Toggle + CTA */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              flexWrap: 'wrap',
            }}
          >
            <div
              role="group"
              aria-label="Sky mode"
              style={{
                display: 'inline-flex',
                padding: '0.2rem',
                borderRadius: '9999px',
                background: 'rgba(4, 7, 20, 0.55)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
              }}
            >
              <button
                type="button"
                onClick={exitReplayMode}
                className={`btn-ghost ${mode === 'live' ? 'active' : ''}`}
                style={{ padding: '0.38rem 0.85rem', fontSize: '0.82rem' }}
              >
                <Stars size={15} />
                <span>Live Sky</span>
                <span style={{ fontSize: '0.72rem', opacity: 0.7 }}>({momentCount})</span>
              </button>
              <button
                type="button"
                onClick={() => enterReplayMode(replayDate)}
                className={`btn-ghost ${mode === 'replay' ? 'active' : ''}`}
                style={{ padding: '0.38rem 0.85rem', fontSize: '0.82rem' }}
              >
                <History size={15} />
                <span>Daily Replay</span>
              </button>
            </div>

            <button type="button" onClick={openCreateModal} className="btn-primary">
              <Plus size={16} />
              <span>Share a Moment</span>
            </button>
          </div>
        </nav>
      </header>

      {/* Bottom-Left Demo User Planet Navigator */}
      <aside
        aria-label="Planet navigator"
        className="glass-panel hud-interactive"
        style={{
          position: 'fixed',
          bottom: mode === 'replay' ? '5.5rem' : '1.25rem',
          left: '1rem',
          zIndex: 18,
          borderRadius: '1rem',
          padding: '0.45rem',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '0.35rem',
          transition: 'bottom 0.25s ease',
        }}
      >
        <button
          type="button"
          onClick={focusOverview}
          className={`btn-ghost ${focusedPlanetKey === 'overview' ? 'active' : ''}`}
          style={{ padding: '0.38rem 0.72rem', fontSize: '0.78rem' }}
          title="Zoom out to full galaxy overview"
        >
          <Compass size={14} />
          <span>Overview</span>
        </button>

        {DEMO_USER_LIST.map((planet) => {
          const isFocused = focusedPlanetKey === planet.key;
          return (
            <div
              key={planet.key}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                borderRadius: '9999px',
                background: isFocused ? 'rgba(255, 255, 255, 0.12)' : 'transparent',
                border: isFocused
                  ? `1px solid ${planet.atmosphereColor}`
                  : '1px solid transparent',
              }}
            >
              <button
                type="button"
                onClick={() => focusPlanet(planet.key)}
                className="btn-ghost"
                style={{
                  padding: '0.38rem 0.65rem',
                  fontSize: '0.78rem',
                  color: isFocused ? '#FFFFFF' : 'var(--text-secondary)',
                }}
                title={`Fly to ${planet.name}'s planet (${planet.planetName})`}
              >
                <Globe2 size={14} color={planet.surfacePrimary} />
                <span>{planet.name}</span>
              </button>
              <button
                type="button"
                onClick={() => relaunchPlanetComets(planet.key)}
                className="btn-ghost"
                style={{
                  padding: '0.32rem 0.5rem',
                  fontSize: '0.72rem',
                  color: planet.surfaceHighlight,
                }}
                title={`Orbit & launch ${planet.name}'s memory comets`}
              >
                <Orbit size={13} />
              </button>
            </div>
          );
        })}
      </aside>

      {/* Bottom-Right Zoom Controls */}
      <div
        className="glass-panel hud-interactive"
        style={{
          position: 'fixed',
          bottom: mode === 'replay' ? '5.5rem' : '1.25rem',
          right: '1rem',
          zIndex: 18,
          borderRadius: '9999px',
          padding: '0.28rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.2rem',
          transition: 'bottom 0.25s ease',
        }}
      >
        <button
          type="button"
          onClick={() => nudgeZoom('in')}
          className="btn-ghost"
          aria-label="Zoom in"
          title="Zoom in"
          style={{ padding: '0.4rem', borderRadius: '9999px' }}
        >
          <ZoomIn size={16} />
        </button>
        <button
          type="button"
          onClick={() => nudgeZoom('out')}
          className="btn-ghost"
          aria-label="Zoom out"
          title="Zoom out"
          style={{ padding: '0.4rem', borderRadius: '9999px' }}
        >
          <ZoomOut size={16} />
        </button>
      </div>
    </>
  );
}
