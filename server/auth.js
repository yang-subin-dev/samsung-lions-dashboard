// 사용자 인증(JWT)과 접근 권한 관리
// - 비밀번호는 평문이 아닌 scrypt 해시로 저장합니다.
// - 로그인에 성공하면 HS256 서명 JWT를 발급하고, 이후 요청은 Authorization: Bearer <토큰>으로 확인합니다.
// - JWT 구조를 이해하기 위해 Node 내장 crypto로 직접 구현했습니다.
//   실서비스에서는 검증된 라이브러리(jsonwebtoken 등) 사용을 권장합니다.
import crypto from 'node:crypto';

const TOKEN_TTL_SECONDS = 60 * 60 * 8; // 8시간 (경기 하루 업무 기준)

export const ROLES = {
  coach: { label: '코칭스태프', permissions: ['read'] },
  analyst: { label: '전력분석', permissions: ['read', 'export'] },
};

// 데모 계정 (비밀번호: lions2026). 실제 서비스라면 DB에 저장합니다.
const USERS = [
  {
    username: 'coach',
    role: 'coach',
    salt: '5dc8735da3b0395b708510ff92620a53',
    hash: 'd39f835b522614a089c847579e9fd9b3dd5d413f5c88bcd953db03dc356e3234',
  },
  {
    username: 'analyst',
    role: 'analyst',
    salt: 'd9d28e15ee14cf9765f2d73e854e6acb',
    hash: 'b7b1857f81271aeefb647a1eb2c136762eefb7435a4005b3babbe72d56dcfd94',
  },
];

const base64url = (input) => Buffer.from(input).toString('base64url');

function sign(data, secret) {
  return crypto.createHmac('sha256', secret).update(data).digest('base64url');
}

export function verifyPassword(username, password) {
  const user = USERS.find((u) => u.username === username);
  if (!user || typeof password !== 'string') return null;
  const hash = crypto.scryptSync(password, user.salt, 32);
  // 길이가 같은 버퍼끼리 비교 시간 차이로 정보가 새지 않도록 timingSafeEqual 사용
  return crypto.timingSafeEqual(hash, Buffer.from(user.hash, 'hex')) ? user : null;
}

export function createToken(user, secret, now = Date.now()) {
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const iat = Math.floor(now / 1000);
  const payload = base64url(
    JSON.stringify({ sub: user.username, role: user.role, iat, exp: iat + TOKEN_TTL_SECONDS })
  );
  return `${header}.${payload}.${sign(`${header}.${payload}`, secret)}`;
}

export function verifyToken(token, secret, now = Date.now()) {
  const parts = String(token).split('.');
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  const expected = sign(`${header}.${payload}`, secret);
  if (signature.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (claims.exp * 1000 < now) return null;
    return claims;
  } catch {
    return null;
  }
}

// Express 미들웨어: 로그인 여부 확인
export function requireAuth(secret) {
  return (req, res, next) => {
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    const claims = scheme === 'Bearer' ? verifyToken(token, secret) : null;
    if (!claims) return res.status(401).json({ error: '로그인이 필요합니다.' });
    req.user = claims;
    next();
  };
}

// Express 미들웨어: 역할별 권한 확인
export function requirePermission(permission) {
  return (req, res, next) => {
    const permissions = ROLES[req.user?.role]?.permissions ?? [];
    if (!permissions.includes(permission)) {
      return res.status(403).json({ error: '이 기능을 사용할 권한이 없습니다.' });
    }
    next();
  };
}
