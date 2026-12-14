// Public frontend integration boundary. Configure VITE_API_BASE_URL to the
// Supabase Functions base URL (for example https://<project>.supabase.co/functions/v1).
// Only the public URL belongs here; never expose service-role keys or server secrets.
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
export const isApiConfigured = Boolean(API_BASE);

async function request(path, { method = 'GET', body, signal, publisherKey } = {}) {
  if (!API_BASE) throw new Error('Publishing service is not configured.');
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    signal,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(publisherKey ? { 'x-publisher-key': publisherKey } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let result = null;
  if (response.status !== 204) {
    try { result = await response.json(); } catch { /* handled below */ }
  }
  if (!response.ok) throw new Error(result?.error || `API request failed (${response.status}).`);
  return result;
}

const publisherRequest = (publisherKey, action, fields = {}, options = {}) =>
  request('/publisher', { ...options, method: 'POST', publisherKey, body: { ...fields, action } });

export const api = {
  listPosts: (limit = 50, options = {}) => request(`/public-api?action=posts&limit=${encodeURIComponent(limit)}`, options),
  submitApplication: (payload, options = {}) => request('/apply', { ...options, method: 'POST', body: payload }),
  publisherDashboard: (publisherKey, options = {}) => publisherRequest(publisherKey, 'dashboard', {}, options),
  createPost: (publisherKey, payload, options = {}) => publisherRequest(publisherKey, 'post_create', payload, options),
  submitPost: (publisherKey, postId, payload, options = {}) => publisherRequest(publisherKey, 'post_submit', { ...payload, post_id: postId }, options),
};
