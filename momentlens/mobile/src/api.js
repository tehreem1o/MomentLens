import { API_BASE } from './config';

export const TOKEN_KEY = 'momentlens.token';

// Small JSON client. Pass `form` (FormData) for uploads; fetch sets the multipart boundary itself.
export async function request(path, { method = 'GET', body, token, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) {
    payload = form;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${API_BASE}${path}`, { method, headers, body: payload });
  const isJson = (res.headers.get('content-type') || '').includes('application/json');
  const json = isJson ? await res.json() : null;
  if (!res.ok) throw new Error(json?.error || `Request failed (${res.status}).`);
  return json;
}

// Image sources for <Image> need the token header, because photo routes are protected.
export const imageSource = (path, token) => ({
  uri: `${API_BASE}${path}`,
  headers: { Authorization: `Bearer ${token}` },
});

// Builds a multipart body for an image picked or captured on the device.
export function photoForm(photo, fields = {}) {
  const form = new FormData();
  form.append('photo', {
    uri: photo.uri,
    name: photo.name || 'photo.jpg',
    type: photo.mimeType || 'image/jpeg',
  });
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && value !== null && value !== '') form.append(key, String(value));
  }
  return form;
}

export const ROLE_LABEL = { admin: 'Admin', guest: 'Guest', photographer: 'Photographer' };
