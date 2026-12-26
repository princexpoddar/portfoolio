// The desktop's day: sky colours, light on the ground, and whether windows go dark.

export const ZONE = "Asia/Kolkata";

export function hourIn(zone, date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return get("hour") + get("minute") / 60;
}

export function clockLabel(hour) {
  const total = Math.round(hour * 60) % 1440;
  const h = Math.floor(total / 60);
  return `${h % 12 || 12}:${String(total % 60).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

// hour, sky top, sky bottom, light on the ground
const KEYS = [
  [0, [11, 21, 38], [41, 67, 92], [0.36, 0.55, 0.9]],
  [4.6, [15, 27, 47], [48, 72, 98], [0.36, 0.55, 0.9]],
  [5.6, [56, 66, 100], [142, 98, 104], [0.66, 0.62, 0.78]],
  [6.5, [168, 192, 212], [246, 211, 184], [1.1, 0.92, 0.78]],
  [8.5, [186, 211, 219], [220, 229, 224], [1.02, 1.0, 0.96]],
  [12, [189, 215, 222], [219, 229, 224], [1.0, 1.0, 1.0]],
  [16, [190, 213, 219], [227, 229, 218], [1.03, 1.0, 0.94]],
  [18, [172, 184, 204], [247, 198, 158], [1.16, 0.88, 0.68]],
  [18.8, [54, 60, 96], [150, 86, 88], [0.72, 0.58, 0.7]],
  [19.8, [18, 31, 54], [56, 78, 106], [0.38, 0.55, 0.88]],
  [24, [11, 21, 38], [41, 67, 92], [0.36, 0.55, 0.9]],
];

// The same stops, drawn along the time slider.
export const DAY_GRADIENT = `linear-gradient(90deg, ${KEYS.map(([h, , c]) => `rgb(${c.join(" ")}) ${((h / 24) * 100).toFixed(1)}%`).join(", ")})`;

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const css = (c) => `rgb(${c.map(Math.round).join(" ")})`;
const luminance = (c) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const INK = luminance([20, 24, 28]);
const PALE = luminance([240, 243, 245]);

// Labels sit across most of the sky, so judge each text colour where it reads worst.
function paleReadsBetter(top, low) {
  const ends = [luminance(top), luminance(mix(top, low, 0.75))];
  return Math.min(...ends.map((l) => contrast(PALE, l))) > Math.min(...ends.map((l) => contrast(INK, l)));
}

const RISE = 5.7;
const SET = 18.7;

export function skyAt(hour) {
  const i = Math.max(1, KEYS.findIndex(([h]) => h >= hour));
  const [h0, top0, low0, lit0] = KEYS[i - 1];
  const [h1, top1, low1, lit1] = KEYS[i];
  const t = clamp01((hour - h0) / (h1 - h0));
  const top = mix(top0, top1, t);
  const low = mix(low0, low1, t);

  const day = (hour - RISE) / (SET - RISE); // 0 at sunrise, 1 at sunset
  const dark = (((hour - SET + 24) % 24) / (24 - SET + RISE)); // the same for the moon
  const night = clamp01(hour < 12 ? (6.2 - hour) / 1.2 : (hour - 18.2) / 1.2);

  // Along the room's two walls: over the left one at sunrise, the back one at sunset.
  const arc = clamp01(day);
  const turn = ((8 + arc * 74) * Math.PI) / 180;
  const high = Math.sin(Math.PI * arc);
  const sun = [-Math.cos(turn), 0.16 + 0.78 * high, -Math.sin(turn)];
  const moon = [-0.75, 0.85, -0.6];
  const moonlit = night > 0.5;

  return {
    top: css(top),
    low: css(low),
    colors: { top, low },
    night,
    dark: paleReadsBetter(top, low),
    sun: day > 0 && day < 1 ? day : null,
    moon: dark > 0 && dark < 1 ? dark : null,
    light: {
      night,
      ambient: mix(lit0, lit1, t),
      direction: moonlit ? moon : sun,
      color: moonlit ? [0.5, 0.65, 1] : mix([1, 0.52, 0.26], [1, 0.95, 0.86], Math.min(1, high * 1.5)),
      // Both fade to nothing at twilight, so the hand-over between them is never seen.
      power: moonlit ? (night - 0.5) * 0.36 : clamp01(day * 14) * clamp01((1 - day) * 14) * (0.7 + 0.3 * high),
    },
  };
}
