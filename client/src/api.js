// API 요청 공통 함수
// 로그인 토큰을 sessionStorage에 보관하고 (브라우저 탭을 닫으면 사라짐)
// 모든 요청에 Authorization 헤더로 붙입니다.
const TOKEN_KEY = 'token';
const USER_KEY = 'user';

export const session = {
  get token() {
    return sessionStorage.getItem(TOKEN_KEY);
  },
  get user() {
    const raw = sessionStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  },
  save(token, user) {
    sessionStorage.setItem(TOKEN_KEY, token);
    sessionStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
  },
};

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(path, { method = 'GET', body, raw = false } = {}) {
  const headers = {};
  if (session.token) headers.Authorization = `Bearer ${session.token}`;
  if (body) headers['Content-Type'] = 'application/json';

  const res = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  if (res.status === 401 && session.token) {
    // 토큰 만료: 로그인 화면으로 돌려보냄
    session.clear();
    window.dispatchEvent(new Event('session-expired'));
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(data.error || '요청을 처리하지 못했습니다.', res.status);
  }
  return raw ? res : res.json();
}

const query = (params) => {
  const search = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null));
  return search.toString() ? `?${search}` : '';
};

export const api = {
  login: (username, password) => request('/api/auth/login', { method: 'POST', body: { username, password } }),
  seasons: () => request('/api/seasons'),
  batters: (params) => request(`/api/batters${query(params)}`),
  pitchers: (params) => request(`/api/pitchers${query(params)}`),
  player: (id) => request(`/api/players/${encodeURIComponent(id)}`),
  async downloadCsv(type, season) {
    const res = await request(`/api/export/${type}${query({ season })}`, { raw: true });
    const url = URL.createObjectURL(await res.blob());
    const link = Object.assign(document.createElement('a'), { href: url, download: `${type}-${season || 'all'}.csv` });
    link.click();
    URL.revokeObjectURL(url);
  },
};
