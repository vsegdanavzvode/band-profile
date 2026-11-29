import { useState } from 'react';
import type { FormEvent } from 'react';
import { authenticate } from '../api';
import type { User } from '../types';

interface Props {
  onAuthenticated: (user: User) => void;
}

export default function AuthForm({ onAuthenticated }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  function switchMode(next: typeof mode) {
    setMode(next);
    setError('');
    setPassword('');
    setConfirmation('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (mode === 'register' && password.length < 6) {
      setError('Пароль должен содержать минимум 6 символов.');
      return;
    }
    if (mode === 'register' && password !== confirmation) {
      setError('Пароли не совпадают.');
      return;
    }
    if (!username.trim()) {
      setError('Введите логин.');
      return;
    }
    setPending(true);
    try {
      onAuthenticated(await authenticate(mode, username.trim(), password));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось войти.');
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="auth-card" aria-label="Авторизация">
      <div className="auth-tabs">
        <button type="button" disabled={pending} aria-pressed={mode === 'login'} onClick={() => switchMode('login')}>Вход</button>
        <button type="button" disabled={pending} aria-pressed={mode === 'register'} onClick={() => switchMode('register')}>Регистрация</button>
      </div>
      <h2>{mode === 'login' ? 'Войти в аккаунт' : 'Создать аккаунт'}</h2>
      <form onSubmit={submit}>
        <fieldset disabled={pending}>
          <label>
            Логин
            <input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" maxLength={150} required />
          </label>
          <label>
            Пароль
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required />
          </label>
          {mode === 'register' && (
            <label>
              Повторите пароль
              <input type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="new-password" required />
            </label>
          )}
          <p className="form-error" role="alert">{error}</p>
          <button className="primary-button full-width" type="submit">
            {pending ? 'Подождите…' : mode === 'login' ? 'Войти' : 'Зарегистрироваться'}
          </button>
        </fieldset>
      </form>
    </section>
  );
}
