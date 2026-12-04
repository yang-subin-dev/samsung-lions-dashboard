import { useEffect, useState } from 'react';
import { Line } from 'react-chartjs-2';
import { api } from '../api.js';
import { BATTER, PITCHER, GROUP_NAMES, formatCell } from '../columns.js';
import { SERIES } from '../chartSetup.js';
import emblem from '../assets/sl-emblem.png';

export default function PlayerDetail({ playerId }) {
  const [player, setPlayer] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setPlayer(null);
    setError('');
    api.player(playerId).then(setPlayer).catch((err) => setError(err.message));
  }, [playerId]);

  if (error) return <p className="error" role="alert">{error}</p>;
  if (!player) return <p className="muted">불러오는 중…</p>;

  const config = player.type === 'batter' ? BATTER : PITCHER;
  const latest = player.seasons.at(-1);
  const group = player.position ?? player.role;
  const printedAt = new Date().toLocaleString('ko-KR');
  const seasonColumns = config.columns.filter((c) => c.key !== 'name' && c.key !== config.groupKey);

  return (
    <article className="detail">
      <div className="detail-nav no-print">
        <a className="back-link" href="#/">
          선수 목록
        </a>
        <button type="button" className="btn" onClick={() => window.print()}>
          인쇄 / PDF 저장
        </button>
      </div>

      <header className="profile">
        <div>
          <p className="profile-meta">
            <span>{config.label}</span>
            <span>
              {GROUP_NAMES[group]} ({group})
            </span>
          </p>
          <h1>{player.name}</h1>
        </div>
        <p className="player-id no-print">선수 코드 {playerId}</p>
        <img className="profile-emblem no-print" src={emblem} alt="" />
        <p className="print-only player-id">출력일 {printedAt}</p>
      </header>

      <dl className="stat-strip" aria-label={`${latest.season} 시즌 주요 기록`}>
        {config.summary.map((item) => (
          <div key={item.key}>
            <dt>
              {latest.season} {item.label}
            </dt>
            <dd>{formatCell(item, latest)}</dd>
          </div>
        ))}
      </dl>

      {/* 한 시즌만 뛴 선수(신인·이적생)는 추이를 그릴 수 없어 차트를 생략 */}
      {player.seasons.length > 1 && (
      <section className="section">
        <h2 className="section-title">
          시즌별 추이 <small>{player.seasons[0].season}~{latest.season}</small>
        </h2>
        <div className="chart-box">
          <Line
            data={{
              labels: player.seasons.map((s) => String(s.season)),
              datasets: config.trend.map((t, i) => ({
                label: t.label,
                data: player.seasons.map((s) => s[t.key]),
                borderColor: SERIES[i].color,
                backgroundColor: SERIES[i].color,
                borderDash: SERIES[i].dash,
                borderWidth: 2,
                pointRadius: 4,
                pointBackgroundColor: '#fff',
                pointBorderWidth: 2,
              })),
            }}
            options={{
              maintainAspectRatio: false,
              animation: false, // 인쇄 시 차트가 그려지는 중간 상태로 찍히지 않도록
              interaction: { mode: 'index', intersect: false },
              plugins: {
                legend: { position: 'top', align: 'end', labels: { boxWidth: 28, boxHeight: 0, padding: 16 } },
              },
              scales: {
                x: { grid: { display: false } },
                y: { grid: { color: '#eceef1' }, border: { display: false } },
              },
            }}
            role="img"
            aria-label={`${player.name} 선수의 ${config.trend.map((t) => t.label).join(', ')} 시즌별 추이`}
          />
        </div>
      </section>
      )}

      <section className="section">
        <h2 className="section-title">
          시즌별 기록
          {player.seasons.length === 1 && <small>{latest.season} 시즌부터 팀 기록이 있습니다</small>}
        </h2>
        <div className="table-wrap">
          <table>
            <caption className="sr-only">{player.name} 시즌별 기록</caption>
            <thead>
              <tr>
                <th scope="col">시즌</th>
                {seasonColumns.map((c) => (
                  <th key={c.key} scope="col">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {player.seasons.map((s) => (
                <tr key={s.season}>
                  <th scope="row">{s.season}</th>
                  {seasonColumns.map((c) => (
                    <td key={c.key}>{formatCell(c, s)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </article>
  );
}
