const TOKEN_KEY = 'blastradius_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = data?.error?.message || `Request failed (${response.status})`;
    const err = new Error(message);
    err.status = response.status;
    err.details = data?.error?.details || [];
    throw err;
  }

  return data;
}

export const authApi = {
  login: (body) => apiRequest('/auth/login', { method: 'POST', body }),
  register: (body) => apiRequest('/auth/register', { method: 'POST', body }),
  me: () => apiRequest('/auth/me'),
};

export const servicesApi = {
  list: ({ search, tier } = {}) => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (tier) params.set('tier', tier);
    const qs = params.toString();
    return apiRequest(`/services${qs ? `?${qs}` : ''}`);
  },
  get: (id) => apiRequest(`/services/${id}`),
  create: (body) => apiRequest('/services', { method: 'POST', body }),
  update: (id, body) => apiRequest(`/services/${id}`, { method: 'PATCH', body }),
  remove: (id) => apiRequest(`/services/${id}`, { method: 'DELETE' }),
  impact: (id) => apiRequest(`/services/${id}/impact`),
};

export const deploymentsApi = {
  list: ({ status, service } = {}) => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (service) params.set('service', service);
    const qs = params.toString();
    return apiRequest(`/deployments${qs ? `?${qs}` : ''}`);
  },
  create: (body) => apiRequest('/deployments', { method: 'POST', body }),
  updateStatus: (id, status) =>
    apiRequest(`/deployments/${id}/status`, { method: 'PATCH', body: { status } }),
};
