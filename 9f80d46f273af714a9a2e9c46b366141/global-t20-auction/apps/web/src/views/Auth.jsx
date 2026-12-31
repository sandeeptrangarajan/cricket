import React, { useState } from 'react';
import { api } from '../api.js';

export default function Auth({ onAuthed }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ email: '', username: '', password: '' });
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault(); setError('');
    try {
      const data = await api(mode === 'login' ? '/api/auth/login' : '/api/auth/register', { method: 'POST', body: form });
      onAuthed(data);
    } catch (err) { setError(err.message); }
  };

  return (
    <div className="center">
      <form className="card auth" onSubmit={submit}>
        <h1>GLOBAL <span>T20</span> AUCTION</h1>
        <p className="muted">Build your dream squad. Compete live.</p>
        <input placeholder="Email" type="email" required value={form.email} onChange={set('email')} />
        {mode === 'register' && <input placeholder="Username" required value={form.username} onChange={set('username')} />}
        <input placeholder="Password (8+ characters)" type="password" required minLength={8} value={form.password} onChange={set('password')} />
        {error && <div className="error">{error}</div>}
        <button className="primary" type="submit">{mode === 'login' ? 'Log in' : 'Create account'}</button>
        <button type="button" className="link" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? 'New here? Register' : 'Have an account? Log in'}
        </button>
      </form>
    </div>
  );
}
