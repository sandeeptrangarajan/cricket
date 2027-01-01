export const API = import.meta.env.VITE_API_URL || '';

export async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'The server did not respond. Try again.'), { status: res.status });
  return data;
}

export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const fmt = (cr) => `₹${Number(cr).toFixed(2)} Cr`;

export const store = {
  get() { try { return JSON.parse(localStorage.getItem('t20guest')); } catch { return null; } },
  set(v) { try { v ? localStorage.setItem('t20guest', JSON.stringify(v)) : localStorage.removeItem('t20guest'); } catch { /* private mode */ } },
};
