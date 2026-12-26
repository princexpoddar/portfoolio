import { DAY_GRADIENT, clockLabel } from "./daylight";

const STARS = Array.from({ length: 90 }, (_, i) => ({
  x: (i * 61.8034) % 100,
  y: (i * i * 7.31 + i * 13.7) % 62,
  size: 1 + (i % 3) * 0.7,
  glow: 0.35 + (i % 4) * 0.16,
}));

// Low at both ends of the crossing, highest in the middle.
const wide = (t) => ({ left: `${40 + t * 54}%`, top: `${46 - Math.sin(Math.PI * t) * 38}%` });
const narrow = (t) => ({ left: `${12 + t * 76}%`, top: `${44 - Math.sin(Math.PI * t) * 34}%` });

export function Sky({ sky, children }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" style={{ background: `linear-gradient(${sky.top}, ${sky.low})` }}>
      <svg className="absolute inset-0 size-full" style={{ opacity: sky.night }}>
        {STARS.map((s) => (
          <circle key={s.x} cx={`${s.x}%`} cy={`${s.y}%`} r={s.size / 1.6} fill="#dbe6f2" fillOpacity={s.glow} />
        ))}
      </svg>
      {children}
    </div>
  );
}

export function SunAndMoon({ sky, phone = false }) {
  const onArc = phone ? narrow : wide;
  const size = phone ? "-ml-5 -mt-5 size-10" : "-ml-8 -mt-8 size-16";
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {sky.sun !== null && <span className={`absolute rounded-full bg-[#fff3d6] ${size}`} style={onArc(sky.sun)} />}
      {sky.moon !== null && (
        <svg viewBox="0 0 64 64" className={`absolute ${size}`} style={{ ...onArc(sky.moon), opacity: sky.night }}>
          <circle cx="32" cy="32" r="30" fill="#e9eef0" />
          <circle cx="42" cy="26" r="5" fill="#c8d2d8" />
          <circle cx="24" cy="41" r="7" fill="#cfd8dd" />
          <circle cx="22" cy="21" r="3.500" fill="#cfd8dd" />
        </svg>
      )}
    </div>
  );
}

export function TimeSlider({ time, className = "" }) {
  const { hour, live, choose, reset } = time;
  return (
    <div className={`flex items-center gap-4 ${className}`}>
      <div className="w-[84px] shrink-0">
        <label htmlFor="time-of-day" className="figure block text-sm font-medium leading-5 text-ink">
          {clockLabel(hour)}
        </label>
        {live ? (
          <span className="block text-xs leading-4 text-ink-3">in Gwalior</span>
        ) : (
          <button type="button" onClick={reset} className="block text-xs leading-4 text-orange-ink hover:underline">
            Back to now
          </button>
        )}
      </div>
      <input
        id="time-of-day"
        type="range"
        min="0"
        max="23.99"
        step="0.05"
        value={hour}
        aria-label="Time of day"
        aria-valuetext={clockLabel(hour)}
        onChange={(e) => choose(Number(e.target.value))}
        className="day-slider min-w-0 flex-1"
        style={{ "--day": DAY_GRADIENT }}
      />
    </div>
  );
}
