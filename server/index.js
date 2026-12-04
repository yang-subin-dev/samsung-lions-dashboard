// API 서버 진입점
import express from 'express';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createDatabase } from './db.js';
import { listBatters, listPitchers, getPlayer, listSeasons, toCsv } from './queries.js';
import { ROLES, verifyPassword, createToken, requireAuth, requirePermission } from './auth.js';

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me';
if (!process.env.JWT_SECRET) {
  console.warn('[auth] JWT_SECRET 환경변수가 없어 개발용 키를 사용합니다. 배포 시 반드시 설정하세요.');
}

const db = createDatabase();
const app = express();
app.use(express.json());

// 응답 시간 로그 (응답 속도 모니터링의 가장 기본 형태)
app.use('/api', (req, res, next) => {
  const start = performance.now();
  res.on('finish', () => {
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${(performance.now() - start).toFixed(1)}ms`);
  });
  next();
});

// ── 공개 API ─────────────────────────────
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body ?? {};
  const user = verifyPassword(username, password);
  if (!user) return res.status(401).json({ error: '아이디 또는 비밀번호가 올바르지 않습니다.' });
  res.json({
    token: createToken(user, JWT_SECRET),
    user: { username: user.username, role: user.role, label: ROLES[user.role].label, permissions: ROLES[user.role].permissions },
  });
});

// ── 로그인 필요 API ─────────────────────────────
const auth = requireAuth(JWT_SECRET);

app.get('/api/me', auth, (req, res) => {
  const role = ROLES[req.user.role];
  res.json({ username: req.user.sub, role: req.user.role, label: role.label, permissions: role.permissions });
});

app.get('/api/seasons', auth, (req, res) => res.json(listSeasons(db)));

app.get('/api/batters', auth, (req, res) => {
  const { season, q, position, sort, order } = req.query;
  res.json(listBatters(db, { season, q, position, sort, order }));
});

app.get('/api/pitchers', auth, (req, res) => {
  const { season, q, role, sort, order } = req.query;
  res.json(listPitchers(db, { season, q, role, sort, order }));
});

app.get('/api/players/:id', auth, (req, res) => {
  const player = getPlayer(db, req.params.id);
  if (!player) return res.status(404).json({ error: '선수를 찾을 수 없습니다.' });
  res.json(player);
});

// 전력분석 권한만 CSV 내보내기 가능
app.get('/api/export/:type', auth, requirePermission('export'), (req, res) => {
  const list = { batters: listBatters, pitchers: listPitchers }[req.params.type];
  if (!list) return res.status(404).json({ error: '지원하지 않는 형식입니다.' });
  const season = req.query.season;
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${req.params.type}-${season || 'all'}.csv"`);
  res.send(toCsv(list(db, { season })));
});

app.use('/api', (req, res) => res.status(404).json({ error: '없는 API입니다.' }));

// ── 배포 환경: 빌드된 React 화면을 같은 서버에서 제공 ─────────────
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../client/dist');
if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

// 예상하지 못한 오류는 로그를 남기고 일관된 형태로 응답 (장애 대응)
app.use((err, req, res, next) => {
  console.error('[error]', err);
  res.status(500).json({ error: '서버 오류가 발생했습니다.' });
});

app.listen(PORT, () => console.log(`[server] http://localhost:${PORT}`));
