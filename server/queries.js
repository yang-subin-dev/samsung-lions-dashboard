// 기록 조회 쿼리
// 원본 기록(안타, 타수, 아웃카운트 등)으로 비율 기록을 SQL에서 계산합니다.
// 정렬 컬럼은 화이트리스트로만 받아 SQL 인젝션을 막습니다.

// ── 타자 비율 기록 계산식 ─────────────────────────────
// 타율 AVG = H / AB
// 출루율 OBP = (H + BB + HBP) / (AB + BB + HBP + SF)
// 장타율 SLG = 루타 / AB, 루타 = H + 2B + 2×3B + 3×HR
// OPS = OBP + SLG
const BATTER_SELECT = `
  SELECT player_id, name, position, season, G, PA, AB, H,
         doubles, triples, HR, RBI, R, BB, HBP, SF, SO, SB,
         ROUND(1.0 * H / NULLIF(AB, 0), 3) AS avg,
         ROUND(1.0 * (H + BB + HBP) / NULLIF(AB + BB + HBP + SF, 0), 3) AS obp,
         ROUND(1.0 * (H + doubles + 2 * triples + 3 * HR) / NULLIF(AB, 0), 3) AS slg,
         ROUND(1.0 * (H + BB + HBP) / NULLIF(AB + BB + HBP + SF, 0)
             + 1.0 * (H + doubles + 2 * triples + 3 * HR) / NULLIF(AB, 0), 3) AS ops
  FROM batters`;

// ── 투수 비율 기록 계산식 ─────────────────────────────
// 이닝은 아웃카운트(IP_outs)로 저장합니다. "6.1이닝"은 6과 1/3이닝이라 소수로 더하면 틀리기 때문입니다.
// 평균자책점 ERA = ER × 9 / IP = ER × 27 / outs
// WHIP = (H + BB) / IP = (H + BB) × 3 / outs
// 9이닝당 탈삼진 K/9 = SO × 27 / outs
const PITCHER_SELECT = `
  SELECT player_id, name, role, season, G, GS, W, L, SV, HLD,
         IP_outs, H, HR, BB, SO, ER,
         ROUND(27.0 * ER / NULLIF(IP_outs, 0), 2) AS era,
         ROUND(3.0 * (H + BB) / NULLIF(IP_outs, 0), 2) AS whip,
         ROUND(27.0 * SO / NULLIF(IP_outs, 0), 2) AS k9
  FROM pitchers`;

const BATTER_SORTS = ['avg', 'obp', 'slg', 'ops', 'HR', 'RBI', 'H', 'SB', 'G', 'name'];
const PITCHER_SORTS = ['era', 'whip', 'k9', 'W', 'SV', 'HLD', 'SO', 'IP_outs', 'G', 'name'];

// 내야수·외야수는 세부 포지션까지 묶어서 조회 (구단 홈페이지처럼 포수/내야수/외야수로 볼 수 있도록)
const GROUP_MEMBERS = {
  IF: ['IF', '1B', '2B', '3B', 'SS'],
  OF: ['OF', 'LF', 'CF', 'RF'],
};

// 아웃카운트 → 야구식 이닝 표기 (19 → "6.1")
export function formatInnings(outs) {
  return `${Math.floor(outs / 3)}.${outs % 3}`;
}

function buildListQuery(base, { season, q, group, groupColumn, sort, order, allowedSorts, defaultSort }) {
  const where = [];
  const params = [];
  if (season) {
    where.push('season = ?');
    params.push(Number(season));
  }
  if (q) {
    where.push('name LIKE ?');
    params.push(`%${q}%`);
  }
  if (group) {
    const values = GROUP_MEMBERS[group] ?? [group];
    where.push(`${groupColumn} IN (${values.map(() => '?').join(', ')})`);
    params.push(...values);
  }
  const sortColumn = allowedSorts.includes(sort) ? sort : defaultSort.column;
  const sortOrder = order === 'asc' || order === 'desc' ? order : defaultSort.order;
  const sql = `${base}
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY ${sortColumn} ${sortOrder.toUpperCase()}, name ASC`;
  return { sql, params };
}

export function listBatters(db, options = {}) {
  const { sql, params } = buildListQuery(BATTER_SELECT, {
    ...options,
    group: options.position,
    groupColumn: 'position',
    allowedSorts: BATTER_SORTS,
    defaultSort: { column: 'ops', order: 'desc' },
  });
  return db.prepare(sql).all(...params);
}

export function listPitchers(db, options = {}) {
  const { sql, params } = buildListQuery(PITCHER_SELECT, {
    ...options,
    group: options.role,
    groupColumn: 'role',
    allowedSorts: PITCHER_SORTS,
    defaultSort: { column: 'era', order: 'asc' },
  });
  return db.prepare(sql).all(...params).map((row) => ({ ...row, ip: formatInnings(row.IP_outs) }));
}

export function getPlayer(db, playerId) {
  const batterSeasons = db
    .prepare(`${BATTER_SELECT} WHERE player_id = ? ORDER BY season`)
    .all(playerId);
  if (batterSeasons.length) {
    const { name, position } = batterSeasons.at(-1);
    return { type: 'batter', player_id: playerId, name, position, seasons: batterSeasons };
  }
  const pitcherSeasons = db
    .prepare(`${PITCHER_SELECT} WHERE player_id = ? ORDER BY season`)
    .all(playerId)
    .map((row) => ({ ...row, ip: formatInnings(row.IP_outs) }));
  if (pitcherSeasons.length) {
    const { name, role } = pitcherSeasons.at(-1);
    return { type: 'pitcher', player_id: playerId, name, role, seasons: pitcherSeasons };
  }
  return null;
}

export function listSeasons(db) {
  return db
    .prepare('SELECT DISTINCT season FROM batters UNION SELECT DISTINCT season FROM pitchers ORDER BY season DESC')
    .all()
    .map((row) => row.season);
}

// CSV 내보내기 (분석가 권한 전용 기능에서 사용)
export function toCsv(rows) {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const escape = (value) => {
    const text = String(value ?? '');
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return '﻿' + [headers.join(','), ...rows.map((row) => headers.map((h) => escape(row[h])).join(','))].join('\n');
}
