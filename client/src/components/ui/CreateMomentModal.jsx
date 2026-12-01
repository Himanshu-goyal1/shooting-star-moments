import { Loader2, Orbit, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DEMO_USERS, DEMO_USER_LIST } from '../../config/demoUsers.js';
import { createMoment } from '../../services/api.js';
import { useSkyStore } from '../../store/useSkyStore.js';

const MAX_MESSAGE_LENGTH = 280;
const MAX_AUTHOR_LENGTH = 50;

const PREVIEW_PALETTE = ['#FFFFFF', '#FFE9B8', '#BDE0FE', '#D8B4FE', '#A5F3FC'];

export default function CreateMomentModal() {
  const isOpen = useSkyStore((s) => s.isCreateModalOpen);
  const closeModal = useSkyStore((s) => s.closeCreateModal);
  const upsertMoment = useSkyStore((s) => s.upsertMoment);
  const exitReplayMode = useSkyStore((s) => s.exitReplayMode);
  const mode = useSkyStore((s) => s.mode);
  const activeUserKey = useSkyStore((s) => s.activeUserKey);
  const setActiveUserKey = useSkyStore((s) => s.setActiveUserKey);
  const focusPlanet = useSkyStore((s) => s.focusPlanet);
  const addToast = useSkyStore((s) => s.addToast);

  const [message, setMessage] = useState('');
  const [identityMode, setIdentityMode] = useState(activeUserKey);
  const [customAuthorName, setCustomAuthorName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [previewColorIndex, setPreviewColorIndex] = useState(1);

  useEffect(() => {
    if (!isOpen) return;
    setIdentityMode(activeUserKey);
    setPreviewColorIndex(Math.floor(Math.random() * PREVIEW_PALETTE.length));

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isSubmitting) {
        closeModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, closeModal, activeUserKey]);

  if (!isOpen) return null;

  const remaining = MAX_MESSAGE_LENGTH - message.length;
  const previewColor = PREVIEW_PALETTE[previewColorIndex];

  const selectedPlanet =
    identityMode === 'custom'
      ? DEMO_USERS[activeUserKey] || DEMO_USERS.lyra
      : DEMO_USERS[identityMode] || DEMO_USERS.lyra;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmed = message.trim();
    if (!trimmed) {
      setError('Please write a happy moment before launching your star.');
      return;
    }

    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      setError(`Moment must be ${MAX_MESSAGE_LENGTH} characters or fewer.`);
      return;
    }

    const authorToSend =
      identityMode === 'custom'
        ? customAuthorName.trim() || undefined
        : DEMO_USERS[identityMode]?.name;

    setIsSubmitting(true);
    try {
      const result = await createMoment({
        message: trimmed,
        author_name: authorToSend,
      });

      if (mode === 'replay') {
        exitReplayMode();
      }

      if (identityMode !== 'custom') {
        setActiveUserKey(identityMode);
      }

      if (result && result.moment) {
        upsertMoment(result.moment, { triggerAnimation: true, showToast: false });
        focusPlanet(selectedPlanet.key);
      }

      setMessage('');
      setCustomAuthorName('');
      closeModal();
      addToast(
        `Comet launched! Orbiting ${selectedPlanet.name}'s planet before drifting into space ✨`,
        'star'
      );
    } catch (err) {
      setError(err.message || 'Unable to launch your comet. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-moment-title"
      onClick={() => !isSubmitting && closeModal()}
    >
      <div className="glass-modal modal-card" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '1rem',
            marginBottom: '1rem',
          }}
        >
          <div>
            <h2
              id="create-moment-title"
              style={{ fontSize: '1.25rem', fontWeight: 700, color: '#F8FAFC' }}
            >
              Launch a Memory Comet
            </h2>
            <p
              className="font-serif-tagline"
              style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}
            >
              Revolves around a planet before straying into the constellation.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            className="btn-ghost"
            onClick={closeModal}
            disabled={isSubmitting}
            style={{ padding: '0.4rem', borderRadius: '0.65rem' }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Planet / Demo User Selector */}
        <div style={{ marginBottom: '0.95rem' }}>
          <div
            style={{
              fontSize: '0.8rem',
              fontWeight: 600,
              color: 'var(--text-secondary)',
              marginBottom: '0.45rem',
            }}
          >
            Origin Planet &amp; Traveler
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
            {DEMO_USER_LIST.map((u) => {
              const selected = identityMode === u.key;
              return (
                <button
                  key={u.key}
                  type="button"
                  onClick={() => setIdentityMode(u.key)}
                  className={`reaction-pill ${selected ? 'reacted' : ''}`}
                  style={{
                    padding: '0.4rem 0.78rem',
                    fontSize: '0.8rem',
                    borderColor: selected ? u.atmosphereColor : undefined,
                  }}
                >
                  <span
                    style={{
                      width: '9px',
                      height: '9px',
                      borderRadius: '9999px',
                      backgroundColor: u.surfacePrimary,
                      boxShadow: `0 0 8px ${u.atmosphereColor}`,
                    }}
                  />
                  <span>{u.name}</span>
                  <span style={{ opacity: 0.65, fontSize: '0.72rem' }}>({u.planetName})</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setIdentityMode('custom')}
              className={`reaction-pill ${identityMode === 'custom' ? 'reacted' : ''}`}
              style={{ padding: '0.4rem 0.78rem', fontSize: '0.8rem' }}
            >
              <span>Custom / Anonymous</span>
            </button>
          </div>
        </div>

        {/* Visual comet preview */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.85rem',
            padding: '0.7rem 0.95rem',
            borderRadius: '0.9rem',
            background: 'rgba(4, 7, 20, 0.6)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            marginBottom: '0.95rem',
          }}
        >
          <div
            style={{
              width: '16px',
              height: '16px',
              borderRadius: '9999px',
              backgroundColor: previewColor,
              boxShadow: `0 0 18px 6px ${previewColor}88, 0 0 34px 10px ${previewColor}44`,
              flexShrink: 0,
            }}
          />
          <div style={{ fontSize: '0.79rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
            <Orbit size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: '0.35rem', color: selectedPlanet.surfaceHighlight }} />
            Will orbit <strong style={{ color: selectedPlanet.surfaceHighlight }}>{selectedPlanet.planetName}</strong> ({selectedPlanet.name}) before straying into deep space.
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '0.9rem' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '0.4rem',
              }}
            >
              <label
                htmlFor="moment-message"
                style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}
              >
                Your happy moment *
              </label>
              <span
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  color:
                    remaining < 0
                      ? 'var(--danger)'
                      : remaining <= 30
                      ? 'var(--accent-gold)'
                      : 'var(--text-muted)',
                }}
              >
                {remaining} characters left
              </span>
            </div>
            <textarea
              id="moment-message"
              rows={4}
              maxLength={MAX_MESSAGE_LENGTH + 20}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g., Found a quiet bench in the sun and finished my favorite book..."
              className="input-field"
              style={{ resize: 'vertical', minHeight: '100px' }}
              autoFocus
            />
          </div>

          {identityMode === 'custom' && (
            <div style={{ marginBottom: '1.1rem' }}>
              <label
                htmlFor="moment-author"
                style={{
                  display: 'block',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                  marginBottom: '0.4rem',
                }}
              >
                Custom display name (optional)
              </label>
              <input
                id="moment-author"
                type="text"
                maxLength={MAX_AUTHOR_LENGTH}
                value={customAuthorName}
                onChange={(e) => setCustomAuthorName(e.target.value)}
                placeholder="Anonymous Stargazer"
                className="input-field"
              />
            </div>
          )}

          {error && (
            <div
              role="alert"
              style={{
                marginBottom: '1rem',
                padding: '0.65rem 0.85rem',
                borderRadius: '0.75rem',
                background: 'rgba(244, 63, 94, 0.14)',
                border: '1px solid rgba(253, 164, 175, 0.35)',
                color: '#FECDD3',
                fontSize: '0.84rem',
              }}
            >
              {error}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
            <button
              type="button"
              className="btn-ghost"
              onClick={closeModal}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={isSubmitting || remaining < 0}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Launching...</span>
                </>
              ) : (
                <>
                  <Sparkles size={16} />
                  <span>Launch Your Comet</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
