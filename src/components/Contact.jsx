import { useEffect, useRef, useState } from "react";
import { person } from "../data/portfolioData";

const linkClass = "transition-colors duration-150 hover:text-night-1";

export function Contact() {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(person.email);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.href = `mailto:${person.email}`;
    }
  };

  return (
    <section id="contact" aria-label="Contact" className="on-night bg-night text-night-1">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-24 px-6 pb-10 pt-24 sm:px-8 lg:px-12 lg:pt-32">
        <div className="flex flex-col gap-6">
          <h2 className="text-sm font-normal leading-5 text-night-2">{person.availability}</h2>
          <a
            href={`mailto:${person.email}`}
            className="group relative self-start pb-2 font-display text-[clamp(1.75rem,6.2vw,4.5rem)] leading-none tracking-[-0.03em] text-night-1 [overflow-wrap:anywhere]"
          >
            {person.email}
            <span className="scanline" />
          </a>
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3 text-[15px] leading-6 text-night-2">
            <button type="button" onClick={copy} className={`${linkClass} cursor-pointer`}>
              <span aria-live="polite">{copied ? "Copied" : "Copy address"}</span>
            </button>
            <a href={person.github} target="_blank" rel="noreferrer" className={linkClass}>
              GitHub
            </a>
            <a href={person.linkedin} target="_blank" rel="noreferrer" className={linkClass}>
              LinkedIn
            </a>
            {person.resumeUrl && (
              <a href={person.resumeUrl} target="_blank" rel="noreferrer" className={linkClass}>
                Résumé
              </a>
            )}
            <span className="text-night-3">
              {person.location}, {person.timezone}
            </span>
          </div>
        </div>

        <footer className="flex flex-wrap justify-between gap-x-8 gap-y-2 border-t border-night-line pt-6 text-[13px] leading-5 text-night-3">
          <span>© {new Date().getFullYear()} {person.name}</span>
          <span>Designed and built by {person.name} with React and three.js</span>
        </footer>
      </div>
    </section>
  );
}
