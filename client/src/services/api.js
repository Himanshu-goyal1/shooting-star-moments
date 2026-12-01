const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

async function request(path, options = {}) {
  const url = `${API_BASE}/api${path}`;
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      (data && data.error) || `Request failed with status ${response.status}`;
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }

  return data;
}

export async function fetchHealth() {
  return request('/health');
}

export async function fetchMoments({ date, limit = 200 } = {}) {
  const params = new URLSearchParams();
  if (date) params.set('date', date);
  if (limit) params.set('limit', String(limit));
  const qs = params.toString();
  return request(`/moments${qs ? `?${qs}` : ''}`);
}

export async function fetchMomentById(momentId, visitorId) {
  const params = new URLSearchParams();
  if (visitorId) params.set('visitorId', visitorId);
  const qs = params.toString();
  return request(`/moments/${momentId}${qs ? `?${qs}` : ''}`);
}

export async function createMoment({ message, author_name }) {
  return request('/moments', {
    method: 'POST',
    body: JSON.stringify({ message, author_name }),
  });
}

export async function toggleReaction({ momentId, visitorId, reactionType }) {
  return request(`/moments/${momentId}/reactions`, {
    method: 'POST',
    body: JSON.stringify({
      visitor_id: visitorId,
      reaction_type: reactionType,
    }),
  });
}
