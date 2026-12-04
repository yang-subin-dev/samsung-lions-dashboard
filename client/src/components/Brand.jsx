import emblem from '../assets/sl-emblem.png';

// 헤더 로고: SL 엠블럼 + 서비스명
export default function Brand() {
  return (
    <a className="brand" href="#/">
      <img className="brand-mark" src={emblem} alt="" width="32" height="33" />
      삼성 라이온즈 기록실
    </a>
  );
}
