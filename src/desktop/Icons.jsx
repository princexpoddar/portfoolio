// Desktop icons, drawn as small objects under one light from the top left.
// 96 unit grid. Gradients live once in <IconPaints/>.

const PAINTS = [
  ["bone-top", "#ffffff", "#e6e8e2"],
  ["bone", "#fbfbf7", "#cfd3cc"],
  ["bone-dark", "#c3c8c1", "#a3aaa4"],
  ["ink-top", "#5b656e", "#3f4850"],
  ["ink", "#3c454d", "#1d2328"],
  ["ink-dark", "#232a30", "#0f1316"],
  ["orange", "#ff7346", "#d6401a"],
  ["orange-dark", "#cc3f19", "#96290c"],
  ["glass", "#3f6b7a", "#0d1f27"],
  ["brass", "#ecd08e", "#a37c34"],
  ["brass-dark", "#8f6a2a", "#6b4d1b"],
  ["earth", "#8d7a63", "#5a4a3a"],
  ["earth-dark", "#6a5846", "#3e3227"],
  ["stone", "#aab1b3", "#7c8588"],
  ["stone-dark", "#737c80", "#50585c"],
];

export function IconPaints() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        {PAINTS.map(([id, from, to]) => (
          <linearGradient key={id} id={`p-${id}`} x1="0" y1="0" x2="0.35" y2="1">
            <stop offset="0" stopColor={from} />
            <stop offset="1" stopColor={to} />
          </linearGradient>
        ))}
        <radialGradient id="p-shadow">
          <stop offset="0" stopColor="#14181c" stopOpacity="0.42" />
          <stop offset="0.6" stopColor="#14181c" stopOpacity="0.16" />
          <stop offset="1" stopColor="#14181c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="p-tube" x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.3" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="0.12" />
          <stop offset="1" stopColor="#000" stopOpacity="0.42" />
        </linearGradient>
        <radialGradient id="p-shell" cx="0.34" cy="0.22" r="0.9">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#e3e6e0" />
          <stop offset="1" stopColor="#9ba39e" />
        </radialGradient>
      </defs>
    </svg>
  );
}

const p = (id) => `url(#p-${id})`;

const Shadow = ({ cy = 84, rx = 38, ry = 8 }) => <ellipse cx="51" cy={cy} rx={rx} ry={ry} fill={p("shadow")} />;

// A box seen from above: the lid's centre, half width and depth.
function Box({ cx = 48, cy, w = 34, depth, paint }) {
  const h = w / 2;
  return (
    <>
      <path d={`M${cx - w} ${cy}L${cx} ${cy + h}v${depth}L${cx - w} ${cy + depth}Z`} fill={p(paint)} />
      <path d={`M${cx + w} ${cy}L${cx} ${cy + h}v${depth}L${cx + w} ${cy + depth}Z`} fill={p(`${paint}-dark`)} />
      <path d={`M${cx} ${cy - h}L${cx + w} ${cy}L${cx} ${cy + h}L${cx - w} ${cy}Z`} fill={p(`${paint}-top`)} />
      <path
        d={`M${cx - w + 1} ${cy + 0.6}L${cx} ${cy + h + 0.4}L${cx + w - 1} ${cy + 0.6}`}
        fill="none"
        stroke="#fff"
        strokeOpacity="0.45"
      />
    </>
  );
}

const Saber = () => (
  <>
    <Shadow cy={83} />
    <path d="M14 62L48 79v7L14 69Z" fill={p("earth")} />
    <path d="M82 62L48 79v7l34-17Z" fill={p("earth-dark")} />
    <path d="M48 45L82 62L48 79L14 62Z" fill={p("stone")} />
    <g stroke="#e9eced" strokeWidth="1.4" strokeOpacity="0.55">
      <path d="M22 62l26-13M29 65.500l26-13M36 69l26-13M43 72.500l26-13" strokeDasharray="2 3 5 2" />
    </g>
    <path d="M14 34L48 51v7L14 41Z" fill={p("earth")} />
    <path d="M82 34L48 51v7l34-17Z" fill={p("earth-dark")} />
    <path d="M48 17L82 34L48 51L14 34Z" fill="#6f9455" />
    <path d="M48 17L62 24L42 34L28 27Z" fill="#b9c078" />
    <path d="M65 42.500C58 38 60 34 52 32.500S38 38 27 27.500" stroke="#1f5266" fill="none" strokeWidth="4.500" />
    <path d="M14.800 34.400L48 51L81.200 34.400" fill="none" stroke="#fff" strokeOpacity="0.4" />
    <path d="M48 34V16" stroke="#14181c" strokeWidth="2.200" />
    <circle cx="48" cy="13" r="7" fill={p("orange")} />
    <circle cx="45.600" cy="10.600" r="2" fill="#fff" fillOpacity="0.7" />
  </>
);

const Niyantran = () => (
  <>
    <Shadow />
    <Box cy={52} depth={18} paint="ink" />
    <path d="M30 51L50 41l5 2.500L35 53.500Z" fill="#0b0e10" />
    <path d="M34 51.500L49.500 43.800" stroke="#6d7880" strokeOpacity="0.5" />
    <path d="M42 48L56 18" stroke="#14181c" strokeWidth="8" strokeLinecap="round" />
    <path d="M41 47L55 18" stroke="#aeb7bd" strokeWidth="4" strokeLinecap="round" />
    <circle cx="57" cy="17" r="10.500" fill={p("orange")} />
    <circle cx="53.500" cy="13" r="3" fill="#fff" fillOpacity="0.6" />
    <circle cx="62" cy="52" r="3.500" fill="#0b0e10" />
    <circle cx="70" cy="51" r="2" fill="#dfe3dc" />
    <path d="M20 60.500l16 8M20 65.500l16 8" stroke="#0b0e10" strokeWidth="2" strokeLinecap="round" />
  </>
);

const Atmos = () => (
  <>
    <Shadow rx={34} />
    <path d="M42 70h12v12a6 3 0 0 1-12 0Z" fill={p("ink")} />
    {[66, 57, 48].map((y) => (
      <g key={y}>
        <path d={`M18 ${y}a30 9 0 0 0 60 0v5a30 9 0 0 1-60 0Z`} fill={p("bone-dark")} />
        <ellipse cx="48" cy={y} rx="30" ry="9" fill={p("bone")} />
      </g>
    ))}
    <ellipse cx="48" cy="46" rx="22" ry="6.500" fill="#1b2a30" />
    <path d="M26 45C26 14 70 14 70 45A22 6.500 0 0 1 26 45Z" fill="#6f98a6" fillOpacity="0.85" />
    <path d="M27 38C36 33 46 43 69 36C70 40 70 43 70 45A22 6.500 0 0 1 26 45C26 42 26 40 27 38Z" fill="#d8a878" />
    <path d="M26.500 42C38 38 52 47 70 42V45A22 6.500 0 0 1 26 45Z" fill="#a8704e" />
    <path d="M33 35C34 27 39 24 44 23" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.75" />
    <circle cx="70" cy="66" r="3" fill={p("orange")} />
  </>
);

const Helmet = () => (
  <>
    <Shadow />
    <path d="M14 48C12 24 32 11 52 12C74 13 86 30 84 50C83 62 80 72 74 80C68 84 52 84 42 82L36 68L18 64C15 60 14.500 54 14 48Z" fill={p("shell")} />
    <path d="M36 68L42 82C52 84 68 84 74 80L76 74C64 77 52 75 46 72Z" fill="#14181c" fillOpacity="0.25" />
    <path d="M13.500 44C14 36 18 30 25 30H52C57 30 60 34 59 40L57 50C56 54 53 56 49 56H20C15 56 13 52 13.500 44Z" fill="#14181c" />
    <path d="M16.500 44C17 37 20 33 26 33H51C55 33 57 36 56 40L54.500 48C54 51 52 53 48.500 53H22C18 53 16 50 16.500 44Z" fill={p("glass")} />
    <path d="M22 44C22 39 25 37 29 37H40L31 50H25C22 50 22 47 22 44Z" fill="#fff" fillOpacity="0.28" />
    <circle cx="62" cy="43" r="4" fill={p("ink")} />
    <path d="M40 14C54 13 70 18 79 34" fill="none" stroke={p("orange")} strokeWidth="5" strokeLinecap="round" />
    <path d="M22 63.500l12 3" stroke="#14181c" strokeOpacity="0.5" strokeWidth="2.500" strokeLinecap="round" />
    <path d="M26 21C32 16 38 14.500 42 14" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
  </>
);

const Notebook = () => (
  <>
    <Shadow />
    <g transform="rotate(-6 48 48)">
      <path d="M24 16h48a5 5 0 0 1 5 5v58a5 5 0 0 1-5 5H24Z" fill="#0f1316" />
      <path d="M25 78h51v3H25Z" fill="#eceee9" />
      <path d="M24 12h48a5 5 0 0 1 5 5v56a5 5 0 0 1-5 5H24a5 5 0 0 1-5-5V17a5 5 0 0 1 5-5Z" fill={p("ink")} />
      <path d="M19 17a5 5 0 0 1 5-5h4v66h-4a5 5 0 0 1-5-5Z" fill="#0f1316" fillOpacity="0.55" />
      <rect x="35" y="22" width="26" height="30" rx="3" fill={p("bone")} />
      <circle cx="48" cy="33" r="5.500" fill="#3c454d" />
      <path d="M38 49c0-13 20-13 20 0Z" fill="#3c454d" />
      <path d="M37 60h22M37 65h14" stroke="#8a949b" strokeWidth="2" strokeLinecap="round" />
      <path d="M67 12h5v66h-5Z" fill={p("orange")} />
      <path d="M24 12.700h48" stroke="#fff" strokeOpacity="0.35" />
    </g>
  </>
);

const Folder = () => (
  <>
    <Shadow />
    <path d="M12 24a5 5 0 0 1 5-5h20a5 5 0 0 1 4 2l4 6h34a5 5 0 0 1 5 5v44a5 5 0 0 1-5 5H17a5 5 0 0 1-5-5Z" fill={p("orange-dark")} />
    <path d="M22 26h52a3 3 0 0 1 3 3v30H19V29a3 3 0 0 1 3-3Z" fill={p("bone")} />
    <path d="M27 33h28M27 38h18" stroke="#8a949b" strokeWidth="2" strokeLinecap="round" />
    <path d="M9 47a5 5 0 0 1 5-5h68a5 5 0 0 1 5 5l-3 31a5 5 0 0 1-5 5H17a5 5 0 0 1-5-5Z" fill={p("orange")} />
    <path d="M10.500 45a4 4 0 0 1 3.500-2h68a4 4 0 0 1 3.500 2" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.500" />
  </>
);

const Briefcase = () => (
  <>
    <Shadow />
    <path d="M35 30v-7a6 6 0 0 1 6-6h14a6 6 0 0 1 6 6v7" fill="none" stroke="#5a3a20" strokeWidth="5" />
    <rect x="11" y="28" width="74" height="54" rx="7" fill="#a86b3c" />
    <path d="M11 35a7 7 0 0 1 7-7h60a7 7 0 0 1 7 7v14c-12 6-24 9-37 9s-25-3-37-9Z" fill="#c4854f" />
    <path d="M11 49c12 6 24 9 37 9s25-3 37-9" fill="none" stroke="#6b4122" strokeWidth="1.800" />
    <path d="M18 29h60" stroke="#fff" strokeOpacity="0.45" strokeWidth="1.500" strokeLinecap="round" />
    <rect x="41" y="50" width="14" height="14" rx="3" fill={p("brass")} />
    <circle cx="48" cy="57" r="2" fill="#5a3a20" />
  </>
);

const Trophy = () => (
  <>
    <Shadow rx={28} />
    <path d="M28 22H16c0 16 5 24 17 25M68 22h12c0 16-5 24-17 25" fill="none" stroke="#a37c34" strokeWidth="5" strokeLinecap="round" />
    <path d="M26 14h44v18c0 16-9 26-22 26S26 48 26 32Z" fill={p("brass")} />
    <ellipse cx="48" cy="14" rx="22" ry="4.500" fill="#8f6a2a" />
    <path d="M33 23v11c0 7 2 12 6 16" fill="none" stroke="#fff" strokeOpacity="0.6" strokeWidth="3.500" strokeLinecap="round" />
    <path d="M44 57h8l2 12H42Z" fill={p("brass-dark")} />
    <path d="M32 69h32v14a3 3 0 0 1-3 3H35a3 3 0 0 1-3-3Z" fill={p("ink")} />
    <rect x="39" y="74" width="18" height="6" rx="1.500" fill={p("brass")} />
  </>
);

const Toolbox = () => (
  <>
    <Shadow />
    <path d="M32 34V24a6 6 0 0 1 6-6h20a6 6 0 0 1 6 6v10" fill="none" stroke="#1d2328" strokeWidth="6" />
    <path d="M33 33V24a5 5 0 0 1 5-5h20" fill="none" stroke="#7b868e" strokeWidth="1.500" />
    <path d="M12 38a6 6 0 0 1 6-6h60a6 6 0 0 1 6 6v14H12Z" fill={p("bone")} />
    <path d="M12 52h72v24a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6Z" fill={p("bone-dark")} />
    <path d="M12 52h72" stroke="#14181c" strokeOpacity="0.55" strokeWidth="2" />
    <path d="M13 53.500h70M17 33h62" stroke="#fff" strokeOpacity="0.6" />
    <rect x="40" y="45" width="16" height="15" rx="3" fill={p("orange")} />
    <rect x="45" y="50" width="6" height="5" rx="1" fill="#7a2008" />
    <path d="M20 64v10M26 64v7M32 64v10M64 64v10M70 64v7M76 64v10" stroke="#14181c" strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" />
  </>
);

const Sheet = () => (
  <>
    <Shadow rx={32} />
    <path d="M20 14a4 4 0 0 1 4-4h34l18 18v52a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4Z" fill={p("bone")} />
    <path d="M58 10l18 18H62a4 4 0 0 1-4-4Z" fill={p("bone-dark")} />
    <circle cx="33" cy="27" r="6.500" fill={p("orange")} />
    <path d="M44 24h9M44 30h12" stroke="#3c454d" strokeWidth="2.800" strokeLinecap="round" />
    <path d="M28 43h40M28 50h40M28 57h28M28 67h40M28 74h32" stroke="#8a949b" strokeWidth="2.400" strokeLinecap="round" />
  </>
);

const Envelope = () => (
  <>
    <Shadow />
    <g transform="rotate(-5 48 50)">
      <rect x="11" y="27" width="74" height="51" rx="4" fill={p("bone-dark")} />
      <path d="M11 74L40 50h16l29 24a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4Z" fill={p("bone")} />
      <path d="M12 29a4 4 0 0 1 3-2h66a4 4 0 0 1 3 2L52 56a6 6 0 0 1-8 0Z" fill="#14181c" fillOpacity="0.2" />
      <path d="M12 28a4 4 0 0 1 3-1.500h66a4 4 0 0 1 3 1.500L52 53a6 6 0 0 1-8 0Z" fill={p("bone-top")} />
      <circle cx="48" cy="51" r="9.500" fill={p("orange")} />
      <path d="M48 46v10M43 51h10" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
    </g>
  </>
);

const DRAWINGS = {
  about: Notebook,
  projects: Folder,
  saber: Saber,
  niyantran: Niyantran,
  atmosedgeai: Atmos,
  "smart-safety-helmet": Helmet,
  experience: Briefcase,
  awards: Trophy,
  toolkit: Toolbox,
  resume: Sheet,
  contact: Envelope,
};

export function AppIcon({ id, className = "" }) {
  const Drawing = DRAWINGS[id];
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true" focusable="false">
      <Drawing />
    </svg>
  );
}
