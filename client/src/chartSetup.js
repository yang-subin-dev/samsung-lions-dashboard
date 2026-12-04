// Chart.js 공통 설정: 필요한 요소만 등록하고 글꼴·색을 통일
import {
  Chart,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend,
} from 'chart.js';

Chart.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend);

Chart.defaults.font.family = "'Pretendard Variable', Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";
Chart.defaults.font.size = 12;
Chart.defaults.color = '#4a525c';

// 색상은 3가지로 제한. 선 모양(실선/점선)도 함께 달리해 색만으로 구분하지 않도록 함 (접근성)
export const SERIES = [
  { color: '#0a5aa8', dash: [] },
  { color: '#d9822b', dash: [6, 4] },
  { color: '#5b6b7c', dash: [2, 3] },
];
