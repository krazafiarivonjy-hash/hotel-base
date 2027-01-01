// Login — single paper surface, serif wordmark, no hero gradient.
// Reception front desk in the half-light: warm paper field + lamp-glow in corner.

import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext.jsx';

export default function Login() {
  const { login, devMode } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setBusy(true);
    try { await login(email, password || 'dev'); }
    catch (e) { setErr('Identifiants invalides'); }
    finally { setBusy(false); }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center p-4 bg-paper-100 dark:bg-ink-900 relative overflow-hidden">
      {/* Lamp-glow moment — single warm radial, soft, fixed to top-right corner */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -right-40 w-[560px] h-[560px] rounded-full opacity-60 dark:opacity-40"
        style={{ background: 'radial-gradient(circle at center, rgba(200,138,62,0.35) 0%, rgba(200,138,62,0.08) 40%, transparent 70%)' }}
      />
      <div aria-hidden="true" className="absolute inset-0 grain-paper opacity-60 pointer-events-none" />

      <form onSubmit={submit} className="relative w-full max-w-sm space-y-5 animate-tab-in">
        {/* Wordmark */}
        <div>
          <div className="display text-3xl md:text-4xl text-ink-900 dark:text-paper-50 leading-none">Hotel Base</div>
          <div className="text-xs text-ink-500 dark:text-ink-300 mt-2">
            {devMode ? 'Registre de réception · démo locale' : 'Registre de réception'}
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label className="label">Adresse e-mail</label>
            <input
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="vous@hotel.mg"
            />
          </div>
          {!devMode && (
            <div>
              <label className="label">Mot de passe</label>
              <input
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>
          )}
        </div>

        {err && (
          <div className="text-sm text-red-600 dark:text-red-400">{err}</div>
        )}

        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? 'Connexion…' : 'Ouvrir le registre'}
        </button>

        {devMode && (
          <div className="text-xs text-ink-500 dark:text-ink-300 pt-3 border-t border-ink-200/70 dark:border-ink-700">
            Mode démo : données locales, aucun mot de passe requis. Configuration Firebase à venir.
          </div>
        )}
      </form>
    </div>
  );
}
