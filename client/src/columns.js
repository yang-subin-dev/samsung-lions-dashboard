// 표에 보여줄 컬럼 정의 (타자/투수 공통 구조)
const rate3 = (v) => (v == null ? '-' : v.toFixed(3).replace(/^0/, '')); // 0.312 → .312
const rate2 = (v) => (v == null ? '-' : v.toFixed(2));

export const BATTER = {
  label: '타자',
  groupKey: 'position',
  groupLabel: '포지션',
  // IF·OF는 세부 포지션을 묶어서 조회 (server/queries.js GROUP_MEMBERS)
  groups: ['C', 'IF', '1B', '2B', '3B', 'SS', 'OF', 'LF', 'CF', 'RF', 'DH'],
  defaultSort: { sort: 'ops', order: 'desc' },
  // 상위 5명 차트 기준
  top: { key: 'ops', label: 'OPS', order: 'desc', format: rate3 },
  columns: [
    { key: 'name', label: '선수', sortable: true },
    { key: 'position', label: '포지션' },
    { key: 'G', label: '경기', sortable: true },
    { key: 'H', label: '안타', sortable: true },
    { key: 'HR', label: '홈런', sortable: true },
    { key: 'RBI', label: '타점', sortable: true },
    { key: 'SB', label: '도루', sortable: true },
    { key: 'avg', label: '타율', sortable: true, format: rate3 },
    { key: 'obp', label: '출루율', sortable: true, format: rate3 },
    { key: 'slg', label: '장타율', sortable: true, format: rate3 },
    { key: 'ops', label: 'OPS', sortable: true, format: rate3 },
  ],
  // 상세 화면 추이 차트
  trend: [
    { key: 'avg', label: '타율' },
    { key: 'obp', label: '출루율' },
    { key: 'slg', label: '장타율' },
  ],
  summary: [
    { key: 'avg', label: '타율', format: rate3 },
    { key: 'ops', label: 'OPS', format: rate3 },
    { key: 'HR', label: '홈런' },
    { key: 'RBI', label: '타점' },
  ],
};

export const PITCHER = {
  label: '투수',
  groupKey: 'role',
  groupLabel: '보직',
  groups: ['SP', 'RP', 'CL'],
  defaultSort: { sort: 'era', order: 'asc' },
  top: { key: 'era', label: '평균자책점', order: 'asc', format: rate2 },
  columns: [
    { key: 'name', label: '선수', sortable: true },
    { key: 'role', label: '보직' },
    { key: 'G', label: '경기', sortable: true },
    { key: 'ip', label: '이닝', sortKey: 'IP_outs', sortable: true },
    { key: 'W', label: '승', sortable: true },
    { key: 'SV', label: '세이브', sortable: true },
    { key: 'HLD', label: '홀드', sortable: true },
    { key: 'SO', label: '탈삼진', sortable: true },
    { key: 'era', label: '평균자책점', sortable: true, format: rate2 },
    { key: 'whip', label: 'WHIP', sortable: true, format: rate2 },
    { key: 'k9', label: 'K/9', sortable: true, format: rate2 },
  ],
  trend: [
    { key: 'era', label: '평균자책점' },
    { key: 'whip', label: 'WHIP' },
  ],
  summary: [
    { key: 'era', label: '평균자책점', format: rate2 },
    { key: 'whip', label: 'WHIP', format: rate2 },
    { key: 'ip', label: '이닝' },
    { key: 'SO', label: '탈삼진' },
  ],
};

export const GROUP_NAMES = {
  C: '포수', '1B': '1루수', '2B': '2루수', '3B': '3루수', SS: '유격수',
  LF: '좌익수', CF: '중견수', RF: '우익수', DH: '지명타자', IF: '내야수', OF: '외야수',
  SP: '선발', RP: '구원', CL: '마무리',
};

export const formatCell = (column, row) => (column.format ? column.format(row[column.key]) : row[column.key]);
