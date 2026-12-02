import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import { Dialog } from './Dialog';
import { PrintPair } from './PrintPair';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => Promise<void>;
}

export function AuthModal({ isOpen, onClose, onSuccess }: AuthModalProps) {
  const [register, setRegister] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const title = register ? 'Join Atelier' : 'Welcome to Atelier';
  if (!isOpen) return null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    setBusy(true);
    try {
      const response = await fetch(register ? '/api/auth/register' : '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        credentials: 'include',
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || data?.message || (register ? 'Could not create your account.' : 'Check your username and password.'));
      }
      await onSuccess();
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }

  function dismiss() {
    if (busy) return;
    setError('');
    setShowPassword(false);
    onClose();
  }

  return (
    <Dialog titleId="auth-title" className="form-dialog auth-dialog" onClose={dismiss}>
      <div className="auth-prints"><PrintPair images={['/peach/hero-c.jpg', '/peach/hero-a.jpg']} /></div>
      <div className="dialog-panel">
        <div className="dialog-heading">
          <h2 id="auth-title">{title}</h2>
          <button type="button" className="icon-button" aria-label="Close sign-in dialog" onClick={dismiss} disabled={busy}><X size={20} /></button>
        </div>
        <form className="peach-form" onSubmit={submit}>
          {register && <>
            <label>Full name<input name="fullname" autoComplete="name" required /></label>
            <label>Email<input name="email" type="email" autoComplete="email" required /></label>
          </>}
          <label>Username<input name="username" autoComplete="username" autoCapitalize="none" required /></label>
          <label htmlFor="auth-password">Password</label>
          <div className="password-field">
            <input id="auth-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete={register ? 'new-password' : 'current-password'} required />
            <button type="button" className="icon-button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-dark" type="submit" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Log in'}</button>
        </form>
        <p className="form-switch">
          {register ? 'Already have an account?' : 'New to Atelier?'}{' '}
          <button className="text-link" type="button" disabled={busy} onClick={() => { setRegister(!register); setError(''); }}>
            {register ? 'Log in' : 'Create an account'}
          </button>
        </p>
      </div>
    </Dialog>
  );
}
