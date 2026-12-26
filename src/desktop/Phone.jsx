import { lazy, Suspense, useEffect, useRef } from "react";
import { person } from "../data/portfolioData";
import { APPS } from "./apps";
import { AppIcon } from "./Icons";
import { AppContent } from "./AppContent";
import { PaperToss } from "./PaperToss";
import { SunAndMoon, TimeSlider } from "./Sky";

const Studio = lazy(() => import("../components/Studio"));

export function Phone({ app, project, onOpen, onHome, onBack, onLeave, time, sky }) {
  const sheet = useRef(null);
  useEffect(() => {
    if (app) sheet.current.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [app, project]);

  return (
    <>
      <main id={app ? undefined : "main"} hidden={Boolean(app)} className="relative min-h-dvh pb-[calc(24px+env(safe-area-inset-bottom))]">
        <div className="on-sky px-6 pt-8">
          <h1 className="font-display text-[44px] font-normal leading-none tracking-[-0.03em]">{person.name}</h1>
          <p className="mt-3 text-base leading-6 text-ink-2">{person.intro}</p>
        </div>
        <div className="relative">
          <div className="absolute inset-x-0 top-0 aspect-[5/4]">
            <SunAndMoon sky={sky} phone />
          </div>
          <Suspense fallback={<div className="aspect-[5/4]" />}>
            <Studio light={sky.light} fit={3.6} className="aspect-[5/4] w-full" />
          </Suspense>
          <TimeSlider time={time} className="px-6" />
        </div>
        <nav aria-label="Apps" className="on-sky px-4 pt-6">
          <ul className="grid grid-cols-3 gap-y-5">
            {APPS.map((a) => (
              <li key={a.id}>
                <a
                  href={a.path}
                  onClick={(e) => {
                    e.preventDefault();
                    onOpen(a.id);
                  }}
                  className="flex flex-col items-center gap-1.5 text-center text-[13px] leading-4"
                >
                  <AppIcon id={a.id} className="size-[68px]" />
                  {a.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="relative mt-6 h-[300px]">
          <PaperToss />
        </div>
        <div className="mt-6 flex justify-center gap-2 text-sm text-ink-2">
          <button type="button" onClick={onLeave} className="flex h-11 items-center px-4">
            Back to the room
          </button>
          <a href="/simple" className="flex h-11 items-center px-4">
            Simple view
          </a>
        </div>
      </main>
      {app && (
        <main id="main" ref={sheet} tabIndex={-1} className="relative min-h-dvh bg-sheet outline-none">
          <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-line-strong bg-sheet px-2">
            <button type="button" onClick={project ? onBack : onHome} className="flex h-11 items-center gap-2 rounded-lg px-3 text-[15px] font-medium">
              <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.500" strokeLinecap="round" aria-hidden="true">
                <path d="M10 3L5 8l5 5" />
              </svg>
              {project ? app.label : "Home"}
            </button>
            <span className="px-4 text-sm text-ink-2">{project?.title ?? app.label}</span>
          </header>
          <div className="@container">
            <AppContent app={app} />
          </div>
        </main>
      )}
    </>
  );
}
