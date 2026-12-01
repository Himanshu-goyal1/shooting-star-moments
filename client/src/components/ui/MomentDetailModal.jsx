import { Calendar, Compass, Loader2, User, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { resolvePlanetForMoment } from '../../config/demoUsers.js';
import { toggleReaction } from '../../services/api.js';
import { getVisitorId } from '../../services/visitor.js';
import { useSkyStore } from '../../store/useSkyStore.js';
import { formatMomentTimestamp } from '../../utils/dateUtils.js';

const REACTION_OPTIONS = [
  { type: 'love', emoji: '❤️', label: 'Love' },
  { type: 'magical', emoji: '✨', label: 'Magical' },
  { type: 'happy', emoji: '😊', label: 'Happy' },
  { type: 'funny', emoji: '😂', label: 'Funny' },
];

export default function MomentDetailModal() {
  const selectedMomentId = useSkyStore((s) => s.selectedMomentId);
  const detail = useSkyStore((s) => s.selectedMomentDetail);
  const isDetailLoading = useSkyStore((s) => s.isDetailLoading);
  const closeMomentDetail = useSkyStore((s) => s.closeMomentDetail);
  const focusMomentStar = useSkyStore((s) => s.focusMomentStar);
  const updateSelectedDetailUserReactions = useSkyStore(
    (s) => s.updateSelectedDetailUserReactions
  );
  const addToast = useSkyStore((s) => s.addToast);

  const [pendingType, setPendingType] = useState(null);

  useEffect(() => {
    if (!selectedMomentId) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeMomentDetail();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedMomentId, closeMomentDetail]);

  if (!selectedMomentId) return null;

  const handleReact = async (reactionType) => {
    if (!detail || pendingType) return;
    setPendingType(reactionType);
    try {
      const visitorId = getVisitorId();
      const res = await toggleReaction({
        momentId: detail.moment_id,
        visitorId,
        reactionType,
      });
      if (res && res.reactions) {
        updateSelectedDetailUserReactions(
          detail.moment_id,
          res.reactions,
          res.userReactions || []
        );
      }
    } catch (err) {
      addToast(err.message || 'Could not update reaction.', 'error');
    } finally {
      setPendingType(null);
    }
  };

  const starColor = detail?.star_color || '#FFE9B8';
  const userReactions = detail?.userReactions || [];
  const reactions = detail?.reactions || { love: 0, magical: 0, happy: 0, funny: 0 };
  const originPlanet = detail ? resolvePlanetForMoment(detail) : null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="moment-detail-title"
      onClick={closeMomentDetail}
    >
      <div className="glass-modal modal-card" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <span
              style={{
                width: '14px',
                height: '14px',
                borderRadius: '9999px',
                backgroundColor: starColor,
                boxShadow: `0 0 14px 4px ${starColor}88`,
                display: 'inline-block',
              }}
            />
            <span
              id="moment-detail-title"
              style={{
                fontSize: '0.82rem',
                fontWeight: 600,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                color: 'var(--text-muted)',
              }}
            >
              Star #{selectedMomentId}
              {originPlanet ? ` • From ${originPlanet.planetName}` : ''}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            {detail && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  focusMomentStar(detail);
                  closeMomentDetail();
                }}
                style={{ padding: '0.35rem 0.65rem', fontSize: '0.78rem' }}
                title="Fly camera to this star"
              >
                <Compass size={14} />
                <span>Fly Here</span>
              </button>
            )}
            <button
              type="button"
              aria-label="Close star detail"
              className="btn-ghost"
              onClick={closeMomentDetail}
              style={{ padding: '0.4rem', borderRadius: '0.65rem' }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {!detail && isDetailLoading ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '2.5rem 0',
              gap: '0.6rem',
              color: 'var(--text-secondary)',
            }}
          >
            <Loader2 size={18} className="animate-spin" />
            <span>Reading starlight...</span>
          </div>
        ) : detail ? (
          <>
            <p
              style={{
                fontSize: '1.18rem',
                lineHeight: 1.6,
                color: '#F8FAFC',
                fontWeight: 500,
                marginBottom: '1.25rem',
                wordBreak: 'break-word',
              }}
            >
              &ldquo;{detail.message}&rdquo;
            </p>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '0.75rem',
                marginBottom: '1.25rem',
                paddingBottom: '1rem',
                borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
                fontSize: '0.84rem',
                color: 'var(--text-secondary)',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.28rem 0.7rem',
                  borderRadius: '9999px',
                  background: 'rgba(255, 255, 255, 0.07)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                }}
              >
                <User size={13} />
                <span>{detail.author_name || 'Anonymous Stargazer'}</span>
              </span>

              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  color: 'var(--text-muted)',
                }}
              >
                <Calendar size={13} />
                <span>{formatMomentTimestamp(detail.created_at)}</span>
              </span>
            </div>

            <div>
              <div
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                  marginBottom: '0.65rem',
                }}
              >
                Send resonance to this star
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
                {REACTION_OPTIONS.map((opt) => {
                  const isReacted = userReactions.includes(opt.type);
                  const count = reactions[opt.type] ?? 0;
                  return (
                    <button
                      key={opt.type}
                      type="button"
                      disabled={pendingType === opt.type || isDetailLoading}
                      onClick={() => handleReact(opt.type)}
                      className={`reaction-pill ${isReacted ? 'reacted' : ''}`}
                      aria-pressed={isReacted}
                    >
                      <span>{opt.emoji}</span>
                      <span>{opt.label}</span>
                      <span
                        style={{
                          fontWeight: 700,
                          fontSize: '0.8rem',
                          opacity: 0.9,
                        }}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <p style={{ color: 'var(--text-muted)' }}>Star details unavailable.</p>
        )}
      </div>
    </div>
  );
}
