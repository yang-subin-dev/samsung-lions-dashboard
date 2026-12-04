import { useEffect, useMemo, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { api } from '../api.js';
import { BATTER, PITCHER, GROUP_NAMES, formatCell } from '../columns.js';
import { SERIES } from '../chartSetup.js';

const TYPES = { batters: BATTER, pitchers: PITCHER };

export default function PlayerList({ user }) {
  const [type, setType] = useState('batters');
  const config = TYPES[type];
  const [seasons, setSeasons] = useState([]);
  const [filters, setFilters] = useState({ season: '', q: '', group: '' });
  const [sort, setSort] = useState(config.defaultSort);
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');

  useEffect(() => {
    api.seasons().then((list) => {
      setSeasons(list);
      setFilters((f) => ({ ...f, season: f.season || String(list[0]) }));
    });
  }, []);

  // 검색어 입력 중 매 글자마다 요청하지 않도록 0.3초 지연 (서버 부하·응답 속도 관리)
  const [debouncedQ, setDebouncedQ] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(filters.q), 300);
    return () => clearTimeout(timer);
  }, [filters.q]);

  useEffect(() => {
    if (!filters.season) return;
    setStatus('loading');
    const params = { season: filters.season, q: debouncedQ, [config.groupKey]: filters.group, ...sort };
    api[type](params)
      .then((data) => {
        setRows(data);
        setStatus('ready');
      })
      .catch((err) => {
        setError(err.message);
        setStatus('error');
      });
  }, [type, filters.season, filters.group, debouncedQ, sort, config.groupKey]);

  const switchType = (next) => {
    setType(next);
    setSort(TYPES[next].defaultSort);
    setFilters((f) => ({ ...f, group: '' }));
  };

  const toggleSort = (column) => {
    const key = column.sortKey ?? column.key;
    setSort((current) =>
      current.sort === key ? { sort: key, order: current.order === 'desc' ? 'asc' : 'desc' } : { sort: key, order: 'desc' }
    );
  };

  // 상위 5명 차트 (현재 필터 결과 안에서 계산)
  const top5 = useMemo(() => {
    const { key, order } = config.top;
    return [...rows]
      .filter((r) => r[key] != null)
      .sort((a, b) => (order === 'desc' ? b[key] - a[key] : a[key] - b[key]))
      .slice(0, 5);
  }, [rows, config]);

  const canExport = user.permissions.includes('export');

  return (
    <section>
      <div className="page-title">
        <h1>{config.label} 기록</h1>
        <p className="season">{filters.season} 정규시즌</p>
      </div>

      <div className="tabs no-print" role="tablist" aria-label="선수 구분">
        {Object.entries(TYPES).map(([key, t]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={type === key}
            className={`tab ${type === key ? 'active' : ''}`}
            onClick={() => switchType(key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <form className="search-box no-print" role="search" aria-label="검색 조건" onSubmit={(e) => e.preventDefault()}>
        <label className="field">
          <span>시즌</span>
          <select value={filters.season} onChange={(e) => setFilters({ ...filters, season: e.target.value })}>
            {seasons.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{config.groupLabel}</span>
          <select value={filters.group} onChange={(e) => setFilters({ ...filters, group: e.target.value })}>
            <option value="">전체</option>
            {config.groups.map((g) => (
              <option key={g} value={g}>
                {g === 'IF' || g === 'OF' ? `${GROUP_NAMES[g]} 전체` : `${GROUP_NAMES[g]} (${g})`}
              </option>
            ))}
          </select>
        </label>
        <label className="field grow">
          <span>선수명</span>
          <input
            type="search"
            placeholder="이름 일부만 입력해도 됩니다"
            value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value })}
          />
        </label>
      </form>

      {status === 'error' && <p className="error" role="alert">{error}</p>}

      {top5.length > 0 && (
        <section className="section">
          <h2 className="section-title">
            {config.top.label} 상위 5명
            <small>{config.top.order === 'asc' ? '낮을수록 좋음' : '높을수록 좋음'}</small>
          </h2>
          <div className="chart-box short">
            <Bar
              data={{
                labels: top5.map((r) => r.name),
                datasets: [
                  {
                    label: config.top.label,
                    data: top5.map((r) => r[config.top.key]),
                    // 1위만 진하게, 나머지는 옅게
                    backgroundColor: top5.map((_, i) => (i === 0 ? SERIES[0].color : '#a7c4e4')),
                    barPercentage: 0.62,
                    categoryPercentage: 0.9,
                  },
                ],
              }}
              options={{
                indexAxis: 'y',
                maintainAspectRatio: false,
                animation: false,
                plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => config.top.format(ctx.parsed.x) } } },
                scales: {
                  x: { beginAtZero: config.top.order === 'asc', grid: { color: '#eceef1' }, border: { display: false } },
                  y: { grid: { display: false }, ticks: { font: { weight: 600 } } },
                },
              }}
              aria-label={`${config.top.label} 상위 5명 막대 차트`}
              role="img"
            />
          </div>
        </section>
      )}

      <div className="list-head">
        <p className="count">
          총 <strong>{rows.length}</strong>명
        </p>
        <div className="actions no-print">
          <button type="button" className="btn" onClick={() => window.print()}>
            인쇄
          </button>
          {canExport && (
            <button type="button" className="btn" onClick={() => api.downloadCsv(type, filters.season)}>
              CSV 내보내기
            </button>
          )}
        </div>
      </div>

      <div className="table-wrap" aria-busy={status === 'loading'}>
        <table>
          <caption className="sr-only">
            {filters.season} 시즌 {config.label} 기록 ({rows.length}명). 선수 이름을 누르면 시즌별 상세 기록을 볼 수 있습니다.
          </caption>
          <thead>
            <tr>
              {config.columns.map((col) => {
                const key = col.sortKey ?? col.key;
                const active = sort.sort === key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={[active && 'sorted', col.key === config.groupKey && 'group'].filter(Boolean).join(' ') || undefined}
                    aria-sort={active ? (sort.order === 'asc' ? 'ascending' : 'descending') : undefined}
                  >
                    {col.sortable ? (
                      <button type="button" className="sort-btn" onClick={() => toggleSort(col)}>
                        {col.label}
                        <span className="sort-arrow" aria-hidden="true">
                          {active ? (sort.order === 'asc' ? '▲' : '▼') : '▼'}
                        </span>
                      </button>
                    ) : (
                      col.label
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.player_id}>
                {config.columns.map((col) =>
                  col.key === 'name' ? (
                    <th key={col.key} scope="row">
                      <a href={`#/player/${row.player_id}`}>{row.name}</a>
                    </th>
                  ) : (
                    <td
                      key={col.key}
                      className={
                        [sort.sort === (col.sortKey ?? col.key) && 'sorted', col.key === config.groupKey && 'group']
                          .filter(Boolean)
                          .join(' ') || undefined
                      }
                    >
                      {formatCell(col, row)}
                    </td>
                  )
                )}
              </tr>
            ))}
            {status === 'ready' && rows.length === 0 && (
              <tr>
                <td colSpan={config.columns.length} className="empty">
                  조건에 맞는 선수가 없습니다.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
