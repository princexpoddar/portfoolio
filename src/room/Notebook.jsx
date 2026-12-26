import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { person } from "../data/portfolioData";
import { SECTIONS, THINGS, pathOf } from "./places";

const NUMBERS = { projects: 1, about: 2, experience: 3, toolkit: 4, awards: 5, resume: 6, contact: 7 };

// The room from above, drawn in ink, with every section numbered as in the list.
function Plan({ plan, me, onGo }) {
  return (
    <svg viewBox="-5.1 -4.3 10.2 8.6" className="w-full" fill="none" stroke="#2a231c" strokeWidth="0.045" strokeLinecap="round" strokeLinejoin="round">
      <rect x="-4.6" y="-3.8" width="9.2" height="7.6" strokeWidth="0.11" />
      <path d="M.3 -3.8H2.5M-4.600 -.98V.78M4.600 .6V1.8" stroke="#f5eedf" strokeWidth="0.15" />
      <path d="M.3 -3.88H2.5M.3 -3.72H2.5M-4.680 -.98V.78M-4.520 -.98V.78M4.600 .6h-1.150A1.200 1.200 0 014.600 1.8" strokeWidth="0.03" />
      <rect x="-1.3" y="-1.1" width="3.5" height="2.5" stroke="#a8361a" strokeDasharray=".12 .09" strokeWidth="0.035" />
      {plan.solids.map(([a, b, c, d]) => (
        <rect key={`${a}${c}`} x={a} y={c} width={b - a} height={d - c} rx="0.07" fill="#2a231c" fillOpacity="0.07" />
      ))}
      <g transform={`translate(${me.x} ${me.z}) rotate(${(-me.turn * 180) / Math.PI})`} stroke="none" fill="#a8361a">
        <path d="M0 .52L.2 .1H-.2z" />
        <circle r="0.19" />
      </g>
      <text x={me.x} y={me.z + (me.z > 2.8 ? -0.42 : 0.72)} textAnchor="middle" className="hand" fontSize="0.5" fill="#a8361a" stroke="none">
        you
      </text>
      {SECTIONS.map(([id, label]) => {
        const [x, z] = plan.places[id];
        return (
          <g key={id} role="presentation" onClick={() => onGo(id)} className="cursor-pointer" transform={`translate(${Math.max(-4.15, x)} ${Math.max(-3.3, z)})`}>
            <title>{label}</title>
            <circle r="0.32" fill="#2a231c" stroke="none" />
            <text y="0.13" textAnchor="middle" fontSize="0.38" fontWeight="500" fill="#f7f0e2" stroke="none">
              {NUMBERS[id]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function Notebook({ plan, me, place, eyes, muted, onGo, onEyes, onMute, onClose }) {
  const box = useRef(null);
  useEffect(() => {
    const el = box.current;
    el.showModal();
    return () => el.close();
  }, []);
  const row = "flex h-11 w-full items-center gap-3 border-b border-(--rule) text-left text-[17px] transition-colors duration-150 hover:text-(--red)";
  const small = "text-[15px] underline decoration-(--rule) decoration-2 underline-offset-4 hover:text-(--red) hover:decoration-(--red)";
  return (
    <dialog
      ref={box}
      aria-label="Contents"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === box.current && onClose()}
      className="room m-0 ml-auto h-dvh max-h-none w-full max-w-none overflow-y-auto bg-transparent p-3 backdrop:bg-[#1c120a]/45 md:p-5"
    >
      <div className="notebook sheet pointer-events-auto relative ml-auto grid w-full max-w-[820px] md:grid-cols-2" style={{ "--stock": "#f3e9d3" }}>
        <div aria-hidden="true" className="absolute inset-y-0 left-1/2 w-16 -translate-x-1/2 bg-linear-to-r from-transparent via-[#4a2f12]/18 to-transparent max-md:hidden" />
        <nav aria-label="Contents" className="relative px-6 pb-6 pt-6 md:px-9 md:pt-8">
          <h2 className="font-display text-[32px] font-normal leading-10 tracking-[-0.015em]">Contents</h2>
          <ol className="mt-3">
            {SECTIONS.map(([id, label]) => (
              <li key={id}>
                <Link to={pathOf(id)} onClick={() => onGo(null)} aria-current={place === id ? "page" : undefined} className={`${row} ${place === id ? "text-(--red)" : ""}`}>
                  <span className="figure w-5 text-[15px] text-(--ink-soft)">{NUMBERS[id]}</span>
                  <span className="font-display text-[20px]">{label}</span>
                </Link>
              </li>
            ))}
          </ol>
          <p className="mt-5 text-[15px] text-(--ink-soft)">Also in the room</p>
          <ul className="mt-1 flex flex-wrap gap-x-5">
            {THINGS.map(([id, label]) => (
              <li key={id}>
                <Link to={pathOf(id)} onClick={() => onGo(null)} className={`${small} flex h-10 items-center`}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="relative flex flex-col px-6 pb-7 md:px-9 md:pt-8">
          <div aria-hidden="true" className="max-md:hidden">
            {plan && <Plan plan={plan} me={me} onGo={onGo} />}
          </div>
          <div className="mt-auto flex flex-wrap gap-x-5 border-t border-(--rule) pt-3 md:mt-5">
            <button type="button" onClick={onEyes} className={`${small} h-10`}>
              {eyes ? "See the whole room" : "Look with your own eyes"}
            </button>
            <button type="button" onClick={onMute} className={`${small} h-10`}>
              {muted ? "Turn sound on" : "Turn sound off"}
            </button>
            <a href={`mailto:${person.email}`} className={`${small} flex h-10 items-center`}>
              Email me
            </a>
            <Link to="/simple" className={`${small} flex h-10 items-center`}>
              Plain page
            </Link>
          </div>
          <p className="mt-3 text-[15px] leading-6 text-(--ink-soft) max-md:hidden">Walk with W A S D or click the floor. Drag to look around, and press E to use what’s in front of you</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close the contents" className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-full transition-colors duration-150 hover:bg-(--ink-warm)/10">
          <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <path d="M5 5l10 10M15 5L5 15" />
          </svg>
        </button>
      </div>
    </dialog>
  );
}
