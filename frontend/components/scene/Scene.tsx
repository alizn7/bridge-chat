const ARCH_STEP = 150.85;
const LAMP_STEP = 301.7;

const stars = [
  [18.5, 102, 2.3], [97, 237, 1.9], [222, 57, 1.9], [448, 34, 2.3], [620, 150, 1.6],
  [833, 29, 1.9], [1093, 124, 2.6], [1319, 61, 1.9], [1410, 260, 1.9],
];
const ripples = [
  [1003, 684, 181], [1032, 704, 127], [1012, 726.5, 158], [1050, 751.5, 88], [1037, 781, 113],
];

export default function Scene({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1440 860"
      preserveAspectRatio="xMidYMax slice"
      className={`absolute inset-0 h-full w-full ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b3741" />
          <stop offset=".53" stopColor="#1f6069" />
          <stop offset=".84" stopColor="#ea8765" />
          <stop offset="1" stopColor="#f29a6e" />
        </linearGradient>
        <linearGradient id="deck" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#134c58" />
          <stop offset="1" stopColor="#092e37" />
        </linearGradient>
        <linearGradient id="pier" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6b4434" />
          <stop offset=".45" stopColor="#1f3a3c" />
          <stop offset="1" stopColor="#152e31" />
        </linearGradient>
        <linearGradient id="mirror" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e88a68" />
          <stop offset=".75" stopColor="#3d7074" />
          <stop offset="1" stopColor="#366b6e" />
        </linearGradient>
        <linearGradient id="river" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#285b60" />
          <stop offset="1" stopColor="#0d3842" />
        </linearGradient>
        <radialGradient id="glow">
          <stop offset="0" stopColor="#ffd98a" stopOpacity=".95" />
          <stop offset="1" stopColor="#ffc46b" stopOpacity="0" />
        </radialGradient>
        <pattern id="arches" width={ARCH_STEP} height="110" patternUnits="userSpaceOnUse" x="132.5" y="576">
          <path d="M0 92V59.7a59.7 59.7 0 0 1 119.4 0V92z" fill="#6d5c62" />
        </pattern>
        <pattern id="arch-mirrors" width={ARCH_STEP} height="110" patternUnits="userSpaceOnUse" x="132.5" y="667.5">
          <path d="M0 0v26a59.7 47 0 0 0 119.4 0V0z" fill="url(#mirror)" />
        </pattern>
      </defs>

      <rect width="1440" height="540" fill="url(#sky)" />
      {stars.map(([x, y, r], i) => (
        <circle key={x} className="scene-star" cx={x} cy={y} r={r} fill="#fff" style={{ animationDelay: `${i * -0.7}s` }} />
      ))}

      <circle cx="1094" cy="499" r="171" fill="#ffe6b5" opacity=".34" />
      <circle cx="1094" cy="502" r="108" fill="#ffe6b5" />
      <path
        d="M0 473c90-5 160 2 250-13 60-10 100-9 140-7 110 6 190 27 285 27 130 0 250-50 405-50 110 0 160 27 280 27 30 0 55-1 80-3v80H0z"
        fill="#c67662"
      />
      <path d="M1225 530c70-7 140-8 215-5v10h-215z" fill="#6d5c62" />

      {Array.from({ length: 6 }, (_, i) => -34 + i * LAMP_STEP).map((x, i) => (
        <g key={x}>
          <circle className="scene-glow" cx={x} cy="472" r="50" fill="url(#glow)" style={{ animationDelay: `${i * -1.3}s` }} />
          <rect x={x - 3.4} y="476" width="6.8" height="56" fill="#08282f" />
          <circle cx={x} cy="470.6" r="10.4" fill="#feefcb" />
        </g>
      ))}

      <rect y="529" width="1440" height="5" fill="#ffb07f" />
      <rect y="534" width="1440" height="136" fill="url(#deck)" />
      <rect y="576" width="1440" height="92" fill="url(#arches)" />
      <rect y="669.5" width="1440" height="107" fill="url(#pier)" />
      <rect y="667.5" width="1440" height="74" fill="url(#arch-mirrors)" />
      <rect y="776" width="1440" height="84" fill="url(#river)" />
      {ripples.map(([x, y, w], i) => (
        <rect
          key={y}
          className="scene-ripple"
          x={x}
          y={y}
          width={w}
          height="5.6"
          rx="2.8"
          fill="#ffe0a0"
          opacity=".76"
          style={{ animationDelay: `${i * -1.1}s` }}
        />
      ))}
    </svg>
  );
}
