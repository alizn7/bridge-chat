import type { ReactNode } from 'react';

type Look = {
  bg: string;
  skin: string;
  shirt: string;
  hair?: string;
  cut?: 'side' | 'crop' | 'curly' | 'long' | 'bun';
  scarf?: string;
  scarfShade?: string;
  glasses?: boolean;
  beard?: boolean;
};

const people: Record<string, Look> = {
  p1: { bg: '#ffc46b', skin: '#e9b08c', hair: '#1d1a22', cut: 'side', shirt: '#0d4f5b' },
  p2: { bg: '#ff9a80', skin: '#f3c7a5', scarf: '#0d4f5b', scarfShade: '#0a3f49', shirt: '#08303a' },
  p3: { bg: '#7dc4c0', skin: '#dba27c', hair: '#14161d', cut: 'side', shirt: '#ff7253', glasses: true },
  p4: { bg: '#c7b5e8', skin: '#f0c4a2', scarf: '#6a4fa3', scarfShade: '#543b8a', shirt: '#4a3180', glasses: true },
  p5: { bg: '#ffd992', skin: '#f0bd98', hair: '#5a3026', cut: 'crop', shirt: '#2b8a8c' },
  p6: { bg: '#a8d58d', skin: '#c48a62', hair: '#14161d', cut: 'side', shirt: '#eef3f4' },
  p7: { bg: '#f7b3c2', skin: '#f3c7a5', scarf: '#b8375a', scarfShade: '#982a49', shirt: '#7b1f3a' },
  p8: { bg: '#8fc7e8', skin: '#e3ad88', hair: '#3a2320', cut: 'long', shirt: '#f2b544' },
  p9: { bg: '#f3a683', skin: '#a96f4b', hair: '#1b1820', cut: 'curly', shirt: '#0d3d47' },
  p10: { bg: '#b9dcd2', skin: '#eab795', hair: '#8a8f98', cut: 'crop', shirt: '#33545c', beard: true },
  p11: { bg: '#e2c4f0', skin: '#f3c7a5', hair: '#7a3b2e', cut: 'bun', shirt: '#ff7253', glasses: true },
  p12: { bg: '#ffe0a8', skin: '#d99e76', scarf: '#2b8a8c', scarfShade: '#1f7072', shirt: '#0d4f5b' },
};

const cuts: Record<NonNullable<Look['cut']>, ReactNode> = {
  side: <path d="M16.6 28.5C15.6 14 23 7.5 32.6 7.5 42.4 7.5 49 13.6 47.6 28.5c-1.6-5.2-3-7.6-4.6-8.6-6 1.4-15.200 1.100-20.800-.3-2.800 2-4.400 4.700-5.600 8.900z" />,
  crop: <path d="M17 24.500C16 11 23.500 5.500 33 5.500S49 10 47.300 24.500l-2.700-6.700c-7.700.900-15.700.700-24.200 0z" />,
  curly: (
    <path d="M17.500 27c-4-2-4.400-7-1.400-9.300-.8-4.200 2.700-7.300 6-6.900 1.700-3.800 6.400-4.900 9.400-2.800 3-2.100 7.700-1 9.400 2.300 3.900-.2 6.600 3 5.900 6.700 3.200 2.500 2.800 7.800-.9 9.700-.6-4-1.800-6.500-3.700-8.200-6.700 1.500-13.700 1.500-20.500 0-2.200 1.900-3.500 4.700-4.200 8.500z" />
  ),
  long: <path d="M16.500 45V25C16.500 13 23 7 32 7s15.500 6 15.500 18v20h-7V24c-4-1.500-6.500-4-8-7-2 3.500-5 6-9 7.300V45z" />,
  bun: (
    <>
      <circle cx="32" cy="6.500" r="5.500" />
      <path d="M17.500 27.500C16 15 23 9 32 9s16 6 14.500 18.500c-1.500-5-4-8.500-7-10.500-4.500 3-13 3.500-17 2-2.500 2-4 4.500-5 8.500z" />
    </>
  ),
};

function Portrait({ look }: { look: Look }) {
  return (
    <>
      <rect width="64" height="64" fill={look.bg} />
      <circle cx="50" cy="20" r="21" fill="#fff" opacity=".17" />
      {look.scarf && <path d="M13 62V28C13 13 21 5.500 32 5.500S51 13 51 28v34z" fill={look.scarf} />}
      {look.scarf && <path d="M42 9.500C48 13 51 19.500 51 28v34H40c5-14 7-35 2-52.500z" fill={look.scarfShade} />}
      {!look.scarf && (
        <>
          {look.cut === 'long' && <path d="M16.500 25h31v24h-31z" fill={look.hair} />}
          <path d="M26.500 38h11v14h-11z" fill={look.skin} />
          <path d="M26.500 41.500c3.500 3.300 7.500 3.300 11 0V45c-3.500 2.600-7.500 2.600-11 0z" fill="#000" opacity=".14" />
        </>
      )}
      <path d="M7 64c2-11 11-16.500 19.500-16.500 3 3 8 3 11 0C46 47.500 55 53 57 64z" fill={look.shirt} />
      <ellipse cx="32" cy="28.500" rx={look.scarf ? 10.500 : 12.200} ry={look.scarf ? 13.500 : 14.500} fill={look.skin} />
      <path
        d={look.scarf ? 'M35 15.300c4.600 1.500 7.500 6.600 7.500 13.200S39.600 40.200 35 41.700c4-6.500 4-20 0-26.400z' : 'M36 14.800c5 1.800 8.200 7 8.200 13.700S41 40.400 36 42.200c4.200-7 4.200-20.400 0-27.400z'}
        fill="#000"
        opacity=".08"
      />
      {look.beard && <path d="M20 30c.5 9 5.500 14 12 14s11.500-5 12-14c-2 4-4.500 5.200-7 5-3-1.500-7-1.500-10 0-2.500.2-5-1-7-5z" fill={look.hair} />}
      {look.cut && <g fill={look.hair}>{cuts[look.cut]}</g>}
      <g fill="#1c1418">
        <circle cx="27.200" cy="28" r="1.250" />
        <circle cx="36.800" cy="28" r="1.250" />
      </g>
      <path d="M28 34.500c2.300 2.300 5.700 2.300 8 0" stroke="#7c2d20" strokeWidth="1.300" fill="none" strokeLinecap="round" />
      <path d="M25 24.300q2.200-1.200 4.200-.2M34.800 24.100q2-1 4.200.2" stroke="#1c1418" strokeWidth=".9" fill="none" strokeLinecap="round" />
      {look.glasses && (
        <g fill="none" stroke="#2a1d1d" strokeWidth="1">
          <circle cx="27.200" cy="28" r="3.900" />
          <circle cx="36.800" cy="28" r="3.900" />
          <path d="M31 28h2" />
        </g>
      )}
    </>
  );
}

const emblems: Record<string, ReactNode> = {
  g1: (
    <>
      <rect width="64" height="64" fill="#0d4f5b" />
      <circle cx="24.500" cy="27" r="12.500" fill="#ff7253" />
      <rect x="29.500" y="28" width="22" height="22" rx="5" fill="#ffc46b" />
      <path d="M36.900 28a12.500 12.500 0 0 1-7.400 10.500V33a5 5 0 0 1 5-5z" fill="#fff" />
    </>
  ),
  g2: (
    <>
      <rect width="64" height="64" fill="#ffc98a" />
      <circle cx="43.500" cy="20.500" r="8.500" fill="#fff2d3" />
      <path d="M-2 56 21.500 24 40 47l3.500-16.500L66 58v8H-2z" fill="#1f6069" />
      <path d="m30 50 13.500-19.500L66 58v8H30z" fill="#1f6069" />
      <path d="M21.500 24 35 42.500 28 54l-8-13.500z" fill="#0d3d47" />
      <path d="m21.500 24 6.200 8.300-3-.8-3 3.700-2.800-3.200-3.200.6z" fill="#fff" />
    </>
  ),
  g3: (
    <>
      <rect width="64" height="64" fill="#ff7253" />
      <rect x="15" y="16.500" width="34" height="14" rx="4" fill="#0d3d47" />
      <rect x="15" y="34" width="34" height="14" rx="4" fill="#0d3d47" />
      <circle cx="22.500" cy="23.500" r="2.600" fill="#ffc46b" />
      <circle cx="22.500" cy="41" r="2.600" fill="#7ee0bd" />
      <path d="M30 23.500h13M30 41h13" stroke="#fff" strokeWidth="2.800" strokeLinecap="round" />
    </>
  ),
  g4: (
    <>
      <rect width="64" height="64" fill="#6a4fa3" />
      <path d="M14 20c7-2.500 13-1.500 18 2.500 5-4 11-5 18-2.500v25c-7-2.500-13-1.500-18 2.500-5-4-11-5-18-2.500z" fill="#fff2d3" />
      <path d="M32 22.500v25" stroke="#c7b5e8" strokeWidth="2.400" />
      <path d="M41 17.500h5V33l-2.500-2.500L41 33z" fill="#ff7253" />
    </>
  ),
  g5: (
    <>
      <rect width="64" height="64" fill="#7dc4c0" />
      <path d="M17 26h26v12a11 11 0 0 1-11 11h-4a11 11 0 0 1-11-11z" fill="#0d3d47" />
      <path d="M43 29.500h3a5 5 0 0 1 0 10.500h-3.500" stroke="#0d3d47" strokeWidth="3.600" fill="none" />
      <path d="M25 21c-2.500-3 2.500-5 0-8M34 21c-2.500-3 2.500-5 0-8" stroke="#fff" strokeWidth="2.600" fill="none" strokeLinecap="round" />
    </>
  ),
  g6: (
    <>
      <rect width="64" height="64" fill="#a8d58d" />
      <path d="M31 52V30" stroke="#0d3d47" strokeWidth="3.600" strokeLinecap="round" />
      <path d="M31 36C19 36 14 29 14 18c12 0 17 7 17 18z" fill="#1f7a5a" />
      <path d="M32 31c0-10 6-16 18-16 0 11-6 16-18 16z" fill="#0d4f5b" />
    </>
  ),
  g7: (
    <>
      <rect width="64" height="64" fill="#0d3d47" />
      <path d="M12 46V32a20 20 0 0 1 40 0v14h-10V33a10 10 0 0 0-20 0v13z" fill="#ff7253" />
      <rect x="8" y="45" width="48" height="6" rx="1" fill="#ffc46b" />
    </>
  ),
  g8: (
    <>
      <rect width="64" height="64" fill="#f7b3c2" />
      <circle cx="32" cy="32" r="17" fill="#fff" />
      <path d="m32 23.500 8 6-3 9.500H27l-3-9.500z" fill="#7b1f3a" />
      <path d="M32 15v8.500M40 29.500l8-3M37 39l5 6.500M27 39l-5 6.500M24 29.500l-8-3" stroke="#7b1f3a" strokeWidth="2.200" />
    </>
  ),
};

export const personAvatars = Object.keys(people);
export const groupAvatars = Object.keys(emblems);

const fallbacks = ['#0d4f5b', '#b8402a', '#6a4fa3', '#1f7a5a', '#a3335a', '#2f6d8c'];

export default function Avatar({
  avatar,
  name,
  seed,
  group = false,
  online,
  className = 'h-[52px] w-[52px]',
}: {
  avatar?: string | null;
  name: string;
  seed: number;
  group?: boolean;
  online?: boolean;
  className?: string;
}) {
  const key = group ? avatar || groupAvatars[seed % groupAvatars.length] : avatar;
  const art = key ? (group ? emblems[key] : people[key] && <Portrait look={people[key]} />) : null;

  return (
    <span className={`relative inline-block shrink-0 ${className}`}>
      <svg viewBox="0 0 64 64" className="h-full w-full rounded-full" aria-hidden="true">
        {art || (
          <>
            <rect width="64" height="64" fill={fallbacks[seed % fallbacks.length]} />
            <text
              x="32"
              y="33"
              fill="#fff"
              fontSize="29"
              fontWeight="700"
              textAnchor="middle"
              dominantBaseline="central"
            >
              {[...name][0]?.toUpperCase()}
            </text>
          </>
        )}
      </svg>
      {online && (
        <span className="absolute bottom-0 left-0 aspect-square w-[34%] rounded-full border-[3px] border-panel bg-online">
          <span className="sr-only">آنلاین</span>
        </span>
      )}
    </span>
  );
}
