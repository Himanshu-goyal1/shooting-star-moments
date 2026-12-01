/**
 * Strips HTML tags and ASCII control characters to prevent XSS and malformed storage.
 * Preserves standard printable text and normalizes whitespace.
 * @param {string} value
 * @returns {string}
 */
export function stripHtmlAndControlChars(value) {
  return value
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Validates and sanitizes a happy moment message.
 * @param {unknown} rawMessage
 * @returns {{ valid: boolean, value?: string, error?: string }}
 */
export function validateAndSanitizeMessage(rawMessage) {
  if (typeof rawMessage !== 'string') {
    return { valid: false, error: 'Message must be a text string.' };
  }

  const cleaned = stripHtmlAndControlChars(rawMessage);
  if (cleaned.length === 0) {
    return { valid: false, error: 'Please share a happy moment (message cannot be empty).' };
  }

  if (cleaned.length > 280) {
    return { valid: false, error: 'Message cannot exceed 280 characters.' };
  }

  return { valid: true, value: cleaned };
}

/**
 * Validates and sanitizes an optional author display name.
 * Empty strings resolve to null.
 * @param {unknown} rawAuthor
 * @returns {{ valid: boolean, value: string | null, error?: string }}
 */
export function validateAndSanitizeAuthor(rawAuthor) {
  if (rawAuthor === undefined || rawAuthor === null) {
    return { valid: true, value: null };
  }

  if (typeof rawAuthor !== 'string') {
    return { valid: false, value: null, error: 'Author name must be a text string.' };
  }

  const cleaned = stripHtmlAndControlChars(rawAuthor);
  if (cleaned.length === 0) {
    return { valid: true, value: null };
  }

  if (cleaned.length > 50) {
    return { valid: false, value: null, error: 'Author name cannot exceed 50 characters.' };
  }

  return { valid: true, value: cleaned };
}

/**
 * Validates visitor_id format for reaction deduplication.
 * @param {unknown} rawVisitorId
 * @returns {{ valid: boolean, value?: string, error?: string }}
 */
export function validateVisitorId(rawVisitorId) {
  if (typeof rawVisitorId !== 'string') {
    return { valid: false, error: 'visitor_id is required.' };
  }

  const trimmed = rawVisitorId.trim();
  if (!trimmed || trimmed.length > 64 || !/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
    return { valid: false, error: 'Invalid visitor_id format.' };
  }

  return { valid: true, value: trimmed };
}
