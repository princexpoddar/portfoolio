import { useEffect, useRef, useState } from "react";
import { experience, person, recognition, toolkit } from "../data/portfolioData";
import { projectsUsing } from "../desktop/apps";
import { ResumeSheet } from "../desktop/ResumeSheet";

// What you hold when you pick something up: one kind of paper for each part of the site.

const link = "underline decoration-(--rule) decoration-2 underline-offset-4 transition-colors duration-150 hover:text-(--red) hover:decoration-(--red)";
const stamp = "inline-flex h-11 items-center rounded-[4px] bg-(--ink-warm) px-5 text-[15px] font-medium text-[#f7f0e2] transition-colors duration-150 hover:bg-(--red)";
const outline = "inline-flex h-11 items-center rounded-[4px] border-[1.5px] border-(--ink-warm)/60 px-5 text-[15px] font-medium transition-colors duration-150 hover:bg-(--ink-warm)/8";
const Out = ({ href, children }) => (
  <a href={href} target="_blank" rel="noreferrer" className={link}>
    {children}
  </a>
);

export function PutBack({ onClose, children = "Put it back" }) {
  return (
    <button type="button" onClick={onClose} className={`sheet lift flex h-11 shrink-0 items-center gap-2 px-4 text-[15px] font-medium transition-colors duration-150 hover:text-(--red)`} style={{ "--stock": "#efe3cb", "--tilt": "0deg" }}>
      <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7 5L3 9l4 4M3.500 9H13a4 4 0 010 8h-2" />
      </svg>
      {children}
    </button>
  );
}

function Letter() {
  return (
    <article className="sheet lift unfold w-full max-w-[580px]" style={{ "--stock": "#f4ead6" }}>
      <div className="fold px-7 py-8 md:px-14 md:py-12">
        <p className="text-right text-[15px] leading-6 text-(--ink-soft)">{person.location}</p>
        <h1 className="mt-4 font-display text-[34px] font-normal leading-10 tracking-[-0.015em]">Hello, I’m Prabal</h1>
        <div className="mt-5 flex flex-col gap-4 font-display text-[18px] leading-[29px]">
          {person.about.map((t) => (
            <p key={t.slice(0, 24)}>{t}</p>
          ))}
        </div>
        <p className="signature mt-5 text-[52px] leading-none" aria-hidden="true">
          {person.name}
        </p>
        <dl className="mt-7 grid gap-x-8 gap-y-3 border-t border-(--rule) pt-5 text-base leading-6 md:grid-cols-2">
          <div>
            <dt className="text-sm text-(--ink-soft)">Studying</dt>
            <dd>
              {person.education.programme}, {person.education.school}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-(--ink-soft)">Now</dt>
            <dd>{person.availability}</dd>
            <dd>{person.education.grade}</dd>
          </div>
        </dl>
      </div>
    </article>
  );
}

const Pin = ({ color }) => (
  <svg viewBox="0 0 32 32" className="absolute -top-3 left-1/2 size-8 -translate-x-1/2" aria-hidden="true">
    <ellipse cx="19" cy="24" rx="8" ry="3" fill="#2a1a0c" opacity=".25" />
    <circle cx="16" cy="15" r="8" fill={color} />
    <circle cx="13" cy="12" r="2.600" fill="#fff" opacity=".45" />
  </svg>
);

function Cards() {
  return (
    <div className="flex w-full max-w-[920px] flex-col gap-7 pt-3 lg:flex-row lg:items-start">
      <h1 className="sr-only">Experience</h1>
      {experience.map((e, i) => (
        <article key={e.org} className="sheet sway relative flex-1 px-7 pb-7 pt-9 md:px-8" style={{ "--stock": "#fbf6ea", "--tilt": i ? "8deg" : "-9deg", animationDelay: `${i * 90}ms` }}>
          <Pin color={i ? "#38637d" : "#c9431d"} />
          <p className="figure text-[15px] font-medium leading-6 text-(--red)">{e.dates}</p>
          <h2 className="mt-1 font-display text-[28px] font-normal leading-8 tracking-[-0.01em]">{e.org}</h2>
          <p className="mt-1 text-base leading-6 text-(--ink-soft)">{e.role}</p>
          <p className="mt-4 border-t-[1.5px] border-(--red)/50 pt-4 text-[17px] leading-[27px]">{e.text}</p>
          <p className="mt-4 text-[15px] leading-6 text-(--ink-soft)">{e.stack}</p>
        </article>
      ))}
    </div>
  );
}

const Laurel = () => (
  <svg viewBox="0 0 120 60" className="mx-auto h-14" fill="none" stroke="#9a7422" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
    {[1, -1].map((s) => (
      <g key={s} transform={s > 0 ? undefined : "translate(120 0) scale(-1 1)"}>
        <path d="M56 54C34 52 22 36 24 10" />
        {[
          [25, 16, -70],
          [25, 26, -50],
          [29, 36, -30],
          [36, 45, -10],
          [46, 51, 8],
        ].map(([x, y, a]) => (
          <g key={y} transform={`translate(${x} ${y}) rotate(${a})`} fill="#c79a45" stroke="none">
            <path d="M0 0c4-7 10-8 14-6-2 5-8 8-14 6z" />
            <path d="M0 0c-6-3-12-1-14 3 5 3 11 2 14-3z" opacity=".8" />
          </g>
        ))}
      </g>
    ))}
    <path d="M60 14l3.700 8 8.600 1-6.400 5.900 1.700 8.600L60 33.200l-7.600 4.300 1.700-8.600-6.400-5.900 8.600-1z" fill="#c79a45" stroke="none" />
  </svg>
);

function Certificate() {
  return (
    <article className="sheet lift w-full max-w-[760px] p-3 md:p-4" style={{ "--stock": "#f8f1df", "--tilt": "4deg" }}>
      <div className="border-[3px] border-double border-[#a9853a] px-5 py-7 text-center md:px-12 md:py-9">
        <Laurel />
        <h1 className="mt-3 font-display text-[34px] font-normal leading-10 tracking-[-0.015em]">Recognition</h1>
        <ul className="mt-5">
          {recognition.map((r) => (
            <li key={r.title} className="border-t border-(--rule) py-3.5">
              <h2 className="font-display text-[20px] leading-7">{r.title}</h2>
              <p className="text-[15px] leading-6 text-(--ink-soft)">{r.detail}</p>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}

function LibraryCard({ skill, onSkill, onProject }) {
  const used = skill ? projectsUsing(skill) : [];
  return (
    <article className="sheet lift w-full max-w-[600px]" style={{ "--stock": "#ecdcb9", "--tilt": "-4deg" }}>
      <header className="flex items-end justify-between gap-4 border-b-[1.5px] border-(--red)/60 px-6 pb-3 pt-7 md:px-9">
        <h1 className="font-display text-[34px] font-normal leading-10 tracking-[-0.015em]">Toolkit</h1>
        <p className="figure pb-1 text-[15px] text-(--ink-soft)">{toolkit.reduce((n, g) => n + g.items.length, 0)} on the shelf</p>
      </header>
      <div className="px-6 md:px-9">
        {toolkit.map((g) => (
          <section key={g.group} className="grid gap-x-6 border-b border-(--rule) py-3 md:grid-cols-[140px_1fr]">
            <h2 className="py-1.5 text-base font-medium leading-7">{g.group}</h2>
            <ul className="flex flex-wrap gap-x-1">
              {g.items.map((item) => (
                <li key={item}>
                  <button
                    type="button"
                    aria-pressed={skill === item}
                    onClick={() => onSkill(skill === item ? null : item)}
                    className={`h-10 rounded-[3px] px-2.5 text-[17px] transition-colors duration-150 ${skill === item ? "bg-(--red) text-[#fff6e6]" : "hover:bg-(--ink-warm)/10"}`}
                  >
                    {item}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p aria-live="polite" className="min-h-[84px] py-5 text-[17px] leading-7">
          {!skill && "Pull a book out to see which projects use it"}
          {skill && !used.length && `${skill} isn’t in the stack of the four projects here`}
          {used.map((p, i) => (
            <span key={p.id}>
              {i === 0 ? `${skill}, used in ` : i === used.length - 1 ? " and " : ", "}
              <button type="button" onClick={() => onProject(p.id)} className={link}>
                {p.title}
              </button>
            </span>
          ))}
        </p>
      </div>
    </article>
  );
}

function Printout() {
  return (
    <article className="sheet feed w-full max-w-[680px]" style={{ "--stock": "#fdfcf8" }}>
      <div className="px-6 py-8 @container md:px-12 md:py-11">
        <a href={person.resumeUrl ?? "/resume/print"} target="_blank" rel="noreferrer" className={`${stamp} mb-8`}>
          {person.resumeUrl ? "Open the PDF" : "Print or save as PDF"}
        </a>
        <ResumeSheet />
      </div>
    </article>
  );
}

// The stamp carries the fort you can see from the window.
const Stamp = () => (
  <svg viewBox="0 0 132 116" className="h-24 shrink-0 md:h-28" aria-hidden="true">
    <rect x="1.500" y="1.500" width="92" height="112" fill="#fdf8ec" stroke="#cbb893" strokeWidth="3" strokeDasharray="1 6" strokeLinecap="round" />
    <rect x="9" y="9" width="77" height="97" fill="#f0b48c" />
    <circle cx="62" cy="34" r="11" fill="#fff1cf" />
    <path d="M9 78l8-22h58l11 22v28H9z" fill="#a9623e" />
    <path d="M18 56V44h5v-6h5v6h9v-8h6v8h9v-8h6v8h8v12z" fill="#7d4128" />
    <path d="M9 88c22-10 48 6 77-4v22H9z" fill="#5d7f4c" />
    <g fill="none" stroke="#3d352c" opacity=".62" strokeWidth="1.500">
      <circle cx="94" cy="74" r="25" />
      <circle cx="94" cy="74" r="17" />
      <path d="M118 62c5-4 8 4 13 0M119 72c5-4 8 4 13 0M119 82c5-4 8 4 13 0" />
    </g>
    <text x="94" y="78" textAnchor="middle" fontSize="9" fill="#3d352c" fontFamily="Geist, sans-serif" fontWeight="500">
      Gwalior
    </text>
  </svg>
);

function Postcard() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(person.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.href = `mailto:${person.email}`;
    }
  };
  return (
    <article className="sheet lift w-full max-w-[660px] px-6 py-7 md:px-10 md:py-9" style={{ "--stock": "#f6edda", "--tilt": "7deg" }}>
      <div className="flex items-start justify-between gap-6">
        <div>
          <h1 className="font-display text-[34px] font-normal leading-10 tracking-[-0.015em]">Write to me</h1>
          <p className="mt-2 text-[17px] leading-7 text-(--ink-soft)">{person.availability}</p>
        </div>
        <Stamp />
      </div>
      <a href={`mailto:${person.email}`} className="mt-5 block border-b-[1.5px] border-(--ink-warm)/50 pb-2 font-display text-[clamp(20px,5.600vw,30px)] leading-10 transition-colors duration-150 hover:text-(--red)">
        {person.email}
      </a>
      <p className="flex flex-wrap gap-x-7 border-b-[1.5px] border-(--ink-warm)/50 py-3 text-[17px] leading-7">
        <Out href={person.github}>GitHub</Out>
        <Out href={person.linkedin}>LinkedIn</Out>
        <span className="ml-auto text-(--ink-soft)">{person.location}</span>
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <a href={`mailto:${person.email}`} className={stamp}>
          Write an email
        </a>
        <button type="button" onClick={copy} className={outline} aria-live="polite">
          {copied ? "Copied" : "Copy address"}
        </button>
      </div>
    </article>
  );
}

const PAPERS = { about: Letter, experience: Cards, awards: Certificate, toolkit: LibraryCard, resume: Printout, contact: Postcard };

// `from` is where the object is on screen, so the paper can rise out of it.
export function Paper({ id, label, from, onClose, ...rest }) {
  const box = useRef(null);
  useEffect(() => box.current.focus({ preventScroll: true }), []);
  const Page = PAPERS[id];
  return (
    <section
      ref={box}
      role="dialog"
      aria-label={label}
      tabIndex={-1}
      onClick={(e) => e.target.closest(".sheet") || onClose()}
      className="absolute inset-0 z-20 outline-none"
      style={{ "--from-x": `${from[0]}px`, "--from-y": `${from[1]}px` }}
    >
      <div className="size-full overflow-y-auto overscroll-contain [scrollbar-width:none]">
        <div className="flex min-h-full items-center justify-center px-3 pb-6 pt-[34dvh] md:py-10 md:pl-[27vw] md:pr-[172px]">
          <Page {...rest} />
        </div>
      </div>
      <div className="absolute right-3 top-3 md:right-5 md:top-5">
        <PutBack onClose={onClose} />
      </div>
    </section>
  );
}
