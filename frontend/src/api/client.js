const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const TOKEN_KEY = 'civicsense_token';
const USER_KEY = 'civicsense_user';

export function resolveMediaUrl(url) {
  if (!url) return url;
  if (/^https?:\/\//i.test(url) || url.startsWith('blob:') || url.startsWith('data:')) {
    return url;
  }
  return `${API_BASE}${url.startsWith('/') ? url : `/${url}`}`;
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  health: () => request('/api/health'),
  login: (identifier, password) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify({ identifier, password }) }),
  register: (payload) =>
    request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  forgotPassword: (identifier) =>
    request('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ identifier }) }),
  updateProfile: (payload) =>
    request('/api/auth/profile', { method: 'PATCH', body: JSON.stringify(payload) }),
  me: () => request('/api/auth/me'),

  analyzeComplaint: (payload) =>
    request('/api/ai/analyze-complaint', { method: 'POST', body: JSON.stringify(payload) }),
  checkDuplicates: (payload) =>
    request('/api/complaints/check-duplicates', { method: 'POST', body: JSON.stringify(payload) }),
  createComplaint: (payload) =>
    request('/api/complaints', { method: 'POST', body: JSON.stringify(payload) }),
  listComplaints: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'All') qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/api/complaints${suffix}`);
  },
  getComplaint: (id) => request(`/api/complaints/${id}`),
  updateStatus: (id, payload) =>
    request(`/api/complaints/${id}/status`, { method: 'PATCH', body: JSON.stringify(payload) }),
  reclassifyComplaint: (id, payload) =>
    request(`/api/complaints/${id}/classify`, { method: 'PATCH', body: JSON.stringify(payload) }),
  verifyComplaint: (id, explanation) =>
    request(`/api/complaints/${id}/verify`, { method: 'POST', body: JSON.stringify({ explanation }) }),
  disputeComplaint: (id, explanation, dispute_image_url = null) =>
    request(`/api/complaints/${id}/dispute`, {
      method: 'POST',
      body: JSON.stringify({ explanation, dispute_image_url }),
    }),
  getNotifications: () => request('/api/notifications'),

  uploadPhoto: (file, { complaint_id, evidence_role = 'after', evidence_lat, evidence_lng }) => {
    const fd = new FormData();
    fd.append('file', file);
    if (complaint_id) fd.append('complaint_id', complaint_id);
    fd.append('evidence_role', evidence_role);
    if (evidence_lat != null) fd.append('evidence_lat', String(evidence_lat));
    if (evidence_lng != null) fd.append('evidence_lng', String(evidence_lng));
    return request('/api/evidence/upload', { method: 'POST', body: fd });
  },
  uploadVideo: (file, { complaint_id, evidence_lat, evidence_lng }) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('complaint_id', complaint_id);
    if (evidence_lat != null) fd.append('evidence_lat', String(evidence_lat));
    if (evidence_lng != null) fd.append('evidence_lng', String(evidence_lng));
    return request('/api/evidence/video-upload', { method: 'POST', body: fd });
  },
  verifyResolutionCV: (payload) =>
    request('/api/ai/verify-resolution', { method: 'POST', body: JSON.stringify(payload) }),
  manualReviewDecision: (payload) =>
    request('/api/evidence/manual-review', { method: 'POST', body: JSON.stringify(payload) }),

  submitCommunityVote: (payload) =>
    request('/api/community/verify', { method: 'POST', body: JSON.stringify(payload) }),
  getCommunityPanel: (complaintId) => request(`/api/community/${complaintId}`),

  getAdminAnalytics: () => request('/api/admin/analytics'),
  getHotspots: () => request('/api/admin/hotspots'),
  getContractorPerformance: () => request('/api/admin/contractor-performance'),
  getEscalations: () => request('/api/admin/escalations'),
  getAuditLogs: () => request('/api/admin/audit-logs'),
};
