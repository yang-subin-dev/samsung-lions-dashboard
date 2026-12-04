import { useState } from 'react';
import { api, session } from '../api.js';
import wordmark from '../assets/lions-wordmark.png';

export default function Login({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { token, user } = await api.login(username, password);
      session.save(token, user);
      onLogin(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login">
      <div className="login-box">
        <img className="login-logo" src={wordmark} alt="삼성 라이온즈" width="213" height="161" />
        <h1>삼성 라이온즈 기록실</h1>
        <p className="desc">코칭스태프와 전력분석 담당자용 선수 기록 조회 서비스 (데모)</p>

        <form className="login-form" onSubmit={submit}>
          <label htmlFor="username">아이디</label>
          <input id="username" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />

          <label htmlFor="password">비밀번호</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? '로그인 중…' : '로그인'}
          </button>
        </form>

        <section className="demo-accounts" aria-labelledby="demo-title">
          <h2 id="demo-title">데모 계정</h2>
          <table>
            <tbody>
              <tr>
                <th scope="row">coach</th>
                <td>코칭스태프 (기록 조회)</td>
              </tr>
              <tr>
                <th scope="row">analyst</th>
                <td>전력분석 (기록 조회, CSV 내보내기)</td>
              </tr>
            </tbody>
          </table>
          <p className="pw">비밀번호는 두 계정 모두 lions2026 입니다.</p>
        </section>

        <p className="notice">
          개인 포트폴리오용 비공식 데모입니다. 구단 로고의 권리는 삼성 라이온즈에 있으며, 선수 명단 외의 기록은 모두 실제와 다른 샘플 데이터입니다.
        </p>
      </div>
    </main>
  );
}
