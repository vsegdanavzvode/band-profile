import { useEffect, useState } from 'react';
import { logout, restoreSession, SESSION_EXPIRED_EVENT } from './api';
import AuthForm from './components/AuthForm';
import ProfileView from './components/ProfileView';
import type { User } from './types';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [restoreError, setRestoreError] = useState('');
  const [notice, setNotice] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);

  async function checkSession() {
    setLoading(true);
    setRestoreError('');
    try {
      setUser(await restoreSession());
    } catch (cause) {
      setRestoreError(cause instanceof Error ? cause.message : 'Не удалось проверить авторизацию.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void checkSession();
    function onExpired() {
      setUser(null);
      setNotice('Сессия истекла. Войдите снова.');
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    let message = 'Вы вышли из аккаунта.';
    try {
      await logout();
    } catch {
      message = 'Вы вышли на этом устройстве. Сервер недоступен — его сессию завершить не удалось.';
    } finally {
      setUser(null);
      setNotice(message);
      setLoggingOut(false);
    }
  }

  return (
    <main className={`page ${user ? 'profile-page' : 'auth-page'}`}>
      <header className="page-header">
        <h1>Участники группы</h1>
        {user && <div className="account"><span>{user.username}</span><button className="secondary-button" disabled={loggingOut} type="button" onClick={() => void handleLogout()}>{loggingOut ? 'Выход…' : 'Выйти'}</button></div>}
      </header>
      {loading ? <p className="loading-message" role="status">Проверяем авторизацию…</p> : restoreError ? (
        <section className="error-card">
          <p role="alert">{restoreError}</p>
          <button className="primary-button" type="button" onClick={() => void checkSession()}>Повторить</button>
        </section>
      ) : user ? <ProfileView user={user} onUpdated={setUser} /> : (
        <>
          {notice && <p className="notice" role="status">{notice}</p>}
          <AuthForm onAuthenticated={(profile) => { setUser(profile); setNotice(''); }} />
        </>
      )}
    </main>
  );
}
