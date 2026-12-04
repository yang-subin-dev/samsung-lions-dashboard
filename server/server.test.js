// 기록 계산과 인증 로직 테스트 (npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase } from './db.js';
import { listBatters, listPitchers, getPlayer, listSeasons, formatInnings, toCsv } from './queries.js';
import { verifyPassword, createToken, verifyToken } from './auth.js';

const db = createDatabase();

test('이닝 표기: 아웃카운트를 야구식으로 변환', () => {
  assert.equal(formatInnings(19), '6.1');
  assert.equal(formatInnings(18), '6.0');
  assert.equal(formatInnings(20), '6.2');
});

test('타율·출루율·장타율·OPS 계산', () => {
  const [row] = listBatters(db, { season: 2026, sort: 'name', order: 'asc', q: '강민호' });
  const avg = row.H / row.AB;
  const obp = (row.H + row.BB + row.HBP) / (row.AB + row.BB + row.HBP + row.SF);
  const slg = (row.H + row.doubles + 2 * row.triples + 3 * row.HR) / row.AB;
  assert.equal(row.avg, Number(avg.toFixed(3)));
  assert.equal(row.obp, Number(obp.toFixed(3)));
  assert.equal(row.slg, Number(slg.toFixed(3)));
  assert.ok(Math.abs(row.ops - (obp + slg)) < 0.001);
});

test('평균자책점·WHIP 계산', () => {
  const [row] = listPitchers(db, { season: 2026, q: '페덱' });
  assert.equal(row.era, Number(((row.ER * 27) / row.IP_outs).toFixed(2)));
  assert.equal(row.whip, Number((((row.H + row.BB) * 3) / row.IP_outs).toFixed(2)));
});

test('필터와 정렬', () => {
  const catchers = listBatters(db, { season: 2026, position: 'C' });
  assert.ok(catchers.length > 0 && catchers.every((r) => r.position === 'C'));
  const infield = listBatters(db, { season: 2026, position: 'IF' }).map((r) => r.position);
  assert.ok(infield.includes('1B') && infield.includes('SS'), '내야수는 1루~유격수까지 포함');
  assert.ok(infield.every((p) => ['IF', '1B', '2B', '3B', 'SS'].includes(p)));
  const outfield = listBatters(db, { season: 2026, position: 'OF' }).map((r) => r.position);
  assert.ok(outfield.includes('CF') && outfield.every((p) => ['OF', 'LF', 'CF', 'RF'].includes(p)));
  const byHr = listBatters(db, { season: 2026, sort: 'HR', order: 'desc' });
  for (let i = 1; i < byHr.length; i++) assert.ok(byHr[i - 1].HR >= byHr[i].HR);
});

test('허용되지 않은 정렬 값은 기본 정렬로 대체 (SQL 인젝션 방지)', () => {
  const rows = listBatters(db, { season: 2026, sort: 'ops; DROP TABLE batters', order: 'desc' });
  assert.ok(rows.length > 0);
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].ops >= rows[i].ops);
});

test('선수 상세: 시즌별 기록', () => {
  const player = getPlayer(db, 'B01');
  assert.equal(player.type, 'batter');
  assert.deepEqual(player.seasons.map((s) => s.season), [2024, 2025, 2026]);
  assert.equal(getPlayer(db, 'P01').type, 'pitcher');
  assert.equal(getPlayer(db, 'NOPE'), null);
  assert.deepEqual(listSeasons(db), [2026, 2025, 2024]);
});

test('로그인과 JWT', () => {
  assert.ok(verifyPassword('coach', 'lions2026'));
  assert.equal(verifyPassword('coach', 'wrong'), null);
  const user = verifyPassword('analyst', 'lions2026');
  const token = createToken(user, 'secret');
  assert.equal(verifyToken(token, 'secret').role, 'analyst');
  assert.equal(verifyToken(token, 'other-secret'), null, '다른 키로 서명된 토큰은 거부');
  const [h, , s] = token.split('.');
  const forged = Buffer.from(JSON.stringify({ sub: 'x', role: 'analyst', exp: 9e9 })).toString('base64url');
  assert.equal(verifyToken(`${h}.${forged}.${s}`, 'secret'), null, '내용을 바꾼 토큰은 거부');
  const old = createToken(user, 'secret', Date.now() - 9 * 3600 * 1000);
  assert.equal(verifyToken(old, 'secret'), null, '만료된 토큰은 거부');
});

test('CSV 내보내기', () => {
  const csv = toCsv([{ name: '홍,길동', avg: 0.3 }]);
  assert.ok(csv.includes('"홍,길동"'));
});
