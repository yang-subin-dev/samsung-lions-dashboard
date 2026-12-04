import { useEffect, useState } from 'react';
import { session } from './api.js';
import Login from './components/Login.jsx';
import Brand from './components/Brand.jsx';
import PlayerList from './components/PlayerList.jsx';
import PlayerDetail from './components/PlayerDetail.jsx';

// 별도 라우터 없이 주소의 # 부분으로 화면 전환 (#/player/B01)
function useHashRoute() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  const match = hash.match(/^#\/player\/([\w-]+)/);
  return match ? { page: 'detail', playerId: match[1] } : { page: 'list' };
}

export default function App() {
  const [user, setUser] = useState(session.user);
  const route = useHashRoute();

  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener('session-expired', onExpired);
    return () => window.removeEventListener('session-expired', onExpired);
  }, []);

  if (!user) return <Login onLogin={setUser} />;

  const logout = () => {
    session.clear();
    setUser(null);
  };

  return (
    <div className="app">
      <header className="header no-print">
        <div className="header-inner">
          <Brand />
          <div className="userbox">
            <span>
              <span className="user-role">{user.label}</span> <span className="username">{user.username}님</span>
            </span>
            <button type="button" className="btn btn-logout" onClick={logout}>
              로그아웃
            </button>
          </div>
        </div>
      </header>
      <main className="container">
        {route.page === 'detail' ? <PlayerDetail playerId={route.playerId} /> : <PlayerList user={user} />}
      </main>
    </div>
  );
}
