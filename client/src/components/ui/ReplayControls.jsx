import { Loader2, Pause, Play, RotateCcw } from 'lucide-react';
import { useEffect } from 'react';
import { useSkyStore } from '../../store/useSkyStore.js';
import { formatReplayTime, getTodayUtcDateString } from '../../utils/dateUtils.js';

const REPLAY_INTERVAL_MS = 1800;

export default function ReplayControls() {
  const mode = useSkyStore((s) => s.mode);
  const replayDate = useSkyStore((s) => s.replayDate);
  const replayQueue = useSkyStore((s) => s.replayQueue);
  const replaySpawnedIds = useSkyStore((s) => s.replaySpawnedIds);
  const replayIsPlaying = useSkyStore((s) => s.replayIsPlaying);
  const replayLoading = useSkyStore((s) => s.replayLoading);
  const enterReplayMode = useSkyStore((s) => s.enterReplayMode);
  const toggleReplayPlay = useSkyStore((s) => s.toggleReplayPlay);
  const restartReplay = useSkyStore((s) => s.restartReplay);
  const stepReplayNext = useSkyStore((s) => s.stepReplayNext);

  useEffect(() => {
    if (mode !== 'replay' || !replayIsPlaying) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      stepReplayNext();
    }, REPLAY_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [mode, replayIsPlaying, stepReplayNext]);

  if (mode !== 'replay') return null;

  const today = getTodayUtcDateString();
  const total = replayQueue.length;
  const currentCount = replaySpawnedIds.length;
  const lastSpawnedMoment =
    currentCount > 0 ? replayQueue[currentCount - 1] : null;
  const currentTimeLabel = lastSpawnedMoment
    ? formatReplayTime(lastSpawnedMoment.created_at)
    : '--:--';

  return (
    <div
      style={{
        position: 'fixed',
        bottom: '1.25rem',
        left: '1rem',
        right: '1rem',
        zIndex: 20,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
      }}
    >
      <div
        className="glass-panel hud-interactive"
        style={{
          borderRadius: '1.15rem',
          padding: '0.7rem 1.1rem',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.75rem',
          maxWidth: '760px',
        }}
      >
        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            fontSize: '0.82rem',
            color: 'var(--text-secondary)',
          }}
        >
          <span>UTC Date</span>
          <input
            type="date"
            max={today}
            value={replayDate}
            onChange={(e) => {
              if (e.target.value) {
                enterReplayMode(e.target.value);
              }
            }}
            className="input-field"
            style={{
              width: 'auto',
              padding: '0.35rem 0.65rem',
              fontSize: '0.82rem',
              borderRadius: '0.65rem',
            }}
          />
        </label>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <button
            type="button"
            onClick={toggleReplayPlay}
            disabled={replayLoading || total === 0}
            className="btn-primary"
            style={{ padding: '0.45rem 0.95rem', fontSize: '0.82rem' }}
          >
            {replayIsPlaying ? <Pause size={15} /> : <Play size={15} />}
            <span>{replayIsPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={restartReplay}
            disabled={replayLoading || total === 0}
            className="btn-ghost"
            style={{
              padding: '0.45rem 0.8rem',
              fontSize: '0.82rem',
              borderColor: 'rgba(255,255,255,0.12)',
            }}
          >
            <RotateCcw size={14} />
            <span>Restart Day</span>
          </button>
        </div>

        <div
          style={{
            fontSize: '0.82rem',
            color: 'var(--accent-gold)',
            fontWeight: 500,
            minWidth: '170px',
            textAlign: 'center',
          }}
        >
          {replayLoading ? (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <Loader2 size={14} className="animate-spin" />
              Loading stars...
            </span>
          ) : total === 0 ? (
            <span style={{ color: 'var(--text-muted)' }}>No moments recorded on {replayDate}</span>
          ) : (
            <span>
              Star {currentCount} of {total} &mdash; {currentTimeLabel}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
