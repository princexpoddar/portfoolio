import { useEffect, useMemo, useRef, useState } from "react";
import { PATCHES, WATER, patchFeatures, pickQueries, rawHeight } from "../lib/terrain";

const N = 160;

let ground = null;
function getGround() {
  if (ground) return ground;
  const raw = new Float32Array((N + 1) * (N + 1));
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) raw[j * (N + 1) + i] = rawHeight((2 * i) / N - 1, (2 * j) / N - 1);
  const cells = patchFeatures(raw, N);
  ground = { raw, cells, presets: pickQueries(cells) };
  return ground;
}

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, t)));

function optical(h, light) {
  if (h < WATER) return [31, 82, 102];
  let c = mix([176, 184, 116], [92, 128, 72], (h - 0.16) / 0.16);
  c = mix(c, [150, 138, 122], (h - 0.42) / 0.16);
  c = mix(c, [232, 233, 230], (h - 0.68) / 0.14);
  return c.map((v) => v * light);
}

function radar(h, light, i, j) {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  const speckle = 0.7 + 0.6 * (s - Math.floor(s));
  const v = h < WATER ? 22 : Math.min(255, 118 * light * light * speckle);
  return [v, v * 1.02, v * 1.05];
}

function paint(canvas, sensor) {
  const { raw } = getGround();
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(N, N);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const k = j * (N + 1) + i;
      const slope = (Math.max(raw[k + 1], WATER) - Math.max(raw[k], WATER) + Math.max(raw[k + N + 1], WATER) - Math.max(raw[k], WATER)) * 14;
      const rgb = sensor(raw[k], Math.min(1.5, Math.max(0.45, 1 + slope)), i, j);
      const o = (j * N + i) * 4;
      img.data.set([rgb[0], rgb[1], rgb[2], 255], o);
    }
  }
  ctx.putImageData(img, 0, 0);
}

const box = (cell) => ({
  left: `${((cell % PATCHES) / PATCHES) * 100}%`,
  top: `${(Math.floor(cell / PATCHES) / PATCHES) * 100}%`,
  width: `${100 / PATCHES}%`,
  height: `${100 / PATCHES}%`,
});

const chip = (on) =>
  `h-9 rounded-lg border px-3 text-sm transition-colors duration-150 ${
    on ? "border-ink bg-ink text-paper" : "border-line-strong text-ink-2 hover:bg-raised hover:text-ink"
  }`;

function CrossSensorSearch() {
  const { cells, presets } = useMemo(() => getGround(), []);
  const [query, setQuery] = useState(presets[1]);
  const left = useRef(null);
  const right = useRef(null);

  useEffect(() => {
    paint(left.current, radar);
    paint(right.current, optical);
  }, []);

  const matches = useMemo(() => {
    const q = cells[query];
    const far = (c) => Math.hypot((c.level - q.level) * 1.2, (c.water - q.water) * 1.6, c.roughN - q.roughN);
    return cells
      .map((c, i) => [far(c), i])
      .sort((a, b) => a[0] - b[0])
      .slice(0, 6)
      .map(([, i]) => i);
  }, [cells, query]);

  const pick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const at = (v, size) => Math.min(PATCHES - 1, Math.max(0, Math.floor((v / size) * PATCHES)));
    setQuery(at(e.clientY - r.top, r.height) * PATCHES + at(e.clientX - r.left, r.width));
  };

  return (
    <div>
      <div className="grid grid-cols-2 gap-4">
        <figure className="m-0">
          <div className="relative cursor-crosshair overflow-hidden rounded-md" onClick={pick}>
            <canvas ref={left} width={N} height={N} className="block aspect-square w-full" />
            <span className="absolute border-2 border-white outline-2 outline-orange" style={box(query)} />
          </div>
          <figcaption className="mt-2 text-[13px] text-ink-2">Radar: click a patch</figcaption>
        </figure>
        <figure className="m-0">
          <div className="relative overflow-hidden rounded-md">
            <canvas ref={right} width={N} height={N} className="block aspect-square w-full" />
            {matches.map((m, i) => (
              <span key={m} className={`absolute border-2 ${i === 0 ? "border-orange bg-orange/50" : "border-orange"}`} style={box(m)} />
            ))}
          </div>
          <figcaption className="mt-2 text-[13px] text-ink-2">Optical: closest six patches</figcaption>
        </figure>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {["Peak", "River", "Farmland", "Forest"].map(
          (name, i) =>
            presets[i] !== undefined && (
              <button key={name} type="button" aria-pressed={query === presets[i]} className={chip(query === presets[i])} onClick={() => setQuery(presets[i])}>
                {name}
              </button>
            )
        )}
      </div>
      <p className="mt-4 text-[13px] leading-5 text-ink-3">
        A toy version on generated terrain. It compares height, water and roughness in your browser; SABER compares learned embeddings of real images.
      </p>
    </div>
  );
}

function Pipeline({ steps }) {
  const [at, setAt] = useState(0);
  return (
    <div>
      <ol className="grid gap-1 @lg:auto-cols-fr @lg:grid-flow-col">
        {steps.map(([name], i) => (
          <li key={name}>
            <button type="button" aria-pressed={i === at} onClick={() => setAt(i)} className="group block w-full py-2 text-left">
              <span className="flex items-center" aria-hidden="true">
                <span className={`size-3 shrink-0 rounded-full border-2 transition-colors duration-150 ${i <= at ? "border-orange bg-orange" : "border-ink-3 bg-sheet"}`} />
                <span className={`hidden h-0.5 flex-1 @lg:block ${i === steps.length - 1 ? "bg-transparent" : i < at ? "bg-orange" : "bg-line-strong"}`} />
              </span>
              <span className={`mt-2 block text-sm font-medium ${i === at ? "text-ink" : "text-ink-2 group-hover:text-ink"}`}>{name}</span>
            </button>
          </li>
        ))}
      </ol>
      <p aria-live="polite" className="mt-2 min-h-12 text-[15px] leading-6 text-ink-2">
        {steps[at][1]}
      </p>
    </div>
  );
}

function Switch({ on, onChange, children }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex h-12 w-full items-center justify-between gap-4 text-left text-[15px]">
      {children}
      <span className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-150 ${on ? "bg-ink" : "bg-ink/25"}`}>
        <span className={`size-5 rounded-full bg-sheet transition-transform duration-150 ease-(--ease-out) ${on ? "translate-x-5" : ""}`} />
      </span>
    </button>
  );
}

function Interlock() {
  const [worn, setWorn] = useState(false);
  const [sober, setSober] = useState(true);
  const [crashed, setCrashed] = useState(false);
  const ready = worn && sober;
  const set = (fn) => (v) => {
    fn(v);
    setCrashed(false);
  };
  const status = crashed
    ? ["Emergency SMS sent", "The bike unit texts the rider’s GPS location, within 8 seconds in prototype trials."]
    : ready
      ? ["Ignition unlocked", "Both checks passed, so the helmet tells the bike over RF 433 MHz to close the relay."]
      : ["Ignition locked", !worn ? "The helmet isn’t on, so the relay stays open." : "The MQ-3 sensor reads alcohol, so the relay stays open."];
  return (
    <div className="grid gap-6 @lg:grid-cols-2 @lg:gap-10">
      <div>
        <div className="divide-y divide-line-strong border-y border-line-strong">
          <Switch on={worn} onChange={set(setWorn)}>
            Helmet on
          </Switch>
          <Switch on={sober} onChange={set(setSober)}>
            Breath clear of alcohol
          </Switch>
        </div>
        <button type="button" disabled={!ready || crashed} onClick={() => setCrashed(true)} className={`${chip(false)} mt-4 disabled:opacity-40`}>
          Simulate a crash
        </button>
      </div>
      <div aria-live="polite">
        <p className={`font-display text-[28px] leading-8 ${ready ? "text-orange-ink" : "text-ink"}`}>{status[0]}</p>
        <p className="mt-2 text-[15px] leading-6 text-ink-2">{status[1]}</p>
      </div>
    </div>
  );
}

const DEMOS = {
  saber: { title: "Try it: match one place across sensors", view: <CrossSensorSearch /> },
  niyantran: {
    title: "Follow one camera frame",
    view: (
      <Pipeline
        steps={[
          ["Phone", "The app samples camera frames and sends them on. It runs no heavy model itself, so it stays responsive."],
          ["Go gateway", "A Gin service checks the JWT and routes the request in under 15 ms."],
          ["Redis queue", "Heavy vision jobs wait here, so a slow job never blocks live telemetry."],
          ["PyTorch worker", "A worker takes the next job from the queue and runs the vision model on the server."],
          ["PostgreSQL", "Results are stored here for the app to read back."],
        ]}
      />
    ),
  },
  atmosedgeai: {
    title: "Follow a forecast",
    view: (
      <Pipeline
        steps={[
          ["Live feeds", "CPCB ground sensors, Open-Meteo weather and NASA FIRMS fire detections arrive through async FastAPI services."],
          ["PostGIS", "The feeds are merged over space and time, so every ward has its own history."],
          ["XGBoost", "The model forecasts air quality up to 72 hours ahead."],
          ["SHAP", "Each forecast comes with the factors that pushed it up or down."],
          ["Advice", "Gemini turns the forecast into health advice in several languages."],
        ]}
      />
    ),
  },
  "smart-safety-helmet": { title: "Try the ignition lock", view: <Interlock /> },
};

export function Demo({ id }) {
  const demo = DEMOS[id];
  if (!demo) return null;
  return (
    <section>
      <h2 className="mb-5 text-base font-medium">{demo.title}</h2>
      {demo.view}
    </section>
  );
}
