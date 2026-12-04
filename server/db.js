// SQLite(인메모리) 데이터베이스 초기화
// 서버가 시작될 때 data/*.csv 원본 기록을 읽어 테이블에 적재합니다.
// 비율 기록(타율, OPS, ERA 등)은 저장하지 않고 조회 시점에 SQL로 계산합니다.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const DATA_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../data');

// CSV 헤더 → DB 컬럼명 (숫자로 시작하는 '2B', '3B'는 SQL에서 다루기 불편해 이름을 바꿈)
const RENAME = { '2B': 'doubles', '3B': 'triples' };
const TEXT_COLUMNS = new Set(['player_id', 'name', 'position', 'role']);

function readCsv(file) {
  const raw = readFileSync(path.join(DATA_DIR, file), 'utf8').replace(/^﻿/, '');
  const [headerLine, ...lines] = raw.trim().split(/\r?\n/);
  const headers = headerLine.split(',').map((h) => RENAME[h] ?? h);
  const rows = lines.map((line) => {
    const cells = line.split(',');
    return Object.fromEntries(
      headers.map((h, i) => [h, TEXT_COLUMNS.has(h) ? cells[i] : Number(cells[i])])
    );
  });
  return { headers, rows };
}

function loadTable(db, table, file) {
  const { headers, rows } = readCsv(file);
  const columns = headers
    .map((h) => `${h} ${TEXT_COLUMNS.has(h) ? 'TEXT' : 'INTEGER'} NOT NULL`)
    .join(', ');
  db.exec(`CREATE TABLE ${table} (${columns}, PRIMARY KEY (player_id, season))`);

  const insert = db.prepare(
    `INSERT INTO ${table} (${headers.join(', ')}) VALUES (${headers.map(() => '?').join(', ')})`
  );
  db.exec('BEGIN');
  for (const row of rows) insert.run(...headers.map((h) => row[h]));
  db.exec('COMMIT');
  return rows.length;
}

export function createDatabase() {
  const db = new DatabaseSync(':memory:');
  const batters = loadTable(db, 'batters', 'batters.csv');
  const pitchers = loadTable(db, 'pitchers', 'pitchers.csv');
  db.exec('CREATE INDEX idx_batters_season ON batters(season)');
  db.exec('CREATE INDEX idx_pitchers_season ON pitchers(season)');
  console.log(`[db] loaded batters=${batters} rows, pitchers=${pitchers} rows`);
  return db;
}
