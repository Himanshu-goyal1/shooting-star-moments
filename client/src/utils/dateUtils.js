/**
 * Returns today's date in YYYY-MM-DD (UTC) to align with backend DATE(created_at) filtering.
 * @returns {string}
 */
export function getTodayUtcDateString() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Formats an ISO timestamp into a readable date and time string.
 * @param {string} isoString
 * @returns {string}
 */
export function formatMomentTimestamp(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/**
 * Formats an ISO timestamp into a short clock time for Daily Replay progress.
 * @param {string} isoString
 * @returns {string}
 */
export function formatReplayTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/**
 * Truncates a moment message for hover tooltips.
 * @param {string} text
 * @param {number} maxLength
 * @returns {string}
 */
export function truncateMessage(text, maxLength = 42) {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trimEnd()}...`;
}
