import { lazy, Suspense } from "react";
import { person } from "../data/portfolioData";
import { skyAt } from "../desktop/daylight";

// three.js loads in its own chunk, so the text paints before the 3D code arrives.
const Studio = lazy(() => import("./Studio"));
const { light } = skyAt(9.5);
const STUDIO_SIZE = "aspect-[10/9] w-full sm:aspect-[4/3] lg:aspect-auto lg:h-[min(64vh,600px)] lg:min-h-[420px]";

export function Hero() {
  return (
    <section
      aria-label="Introduction"
      className="mx-auto grid max-w-[1280px] items-center gap-10 px-6 pb-16 pt-12 sm:px-8 lg:min-h-[calc(100svh-64px)] lg:grid-cols-[5fr_7fr] lg:gap-6 lg:px-12 lg:py-8"
    >
      <div className="flex flex-col gap-6">
        <p className="rise text-sm leading-5 text-ink-2" style={{ "--i": 0 }}>
          {person.availability}
        </p>
        <h1
          className="rise font-display text-[clamp(3.25rem,6.6vw,5.5rem)] font-normal leading-none tracking-[-0.03em] text-ink"
          style={{ "--i": 1 }}
        >
          {person.name}
        </h1>
        <p className="rise max-w-[34rem] text-lg leading-7 text-ink-2 sm:text-xl sm:leading-[30px]" style={{ "--i": 2 }}>
          {person.intro}
        </p>
        <div className="rise mt-2 flex flex-wrap gap-3" style={{ "--i": 3 }}>
          <a
            href="#work"
            className="inline-flex h-12 items-center rounded-[10px] bg-ink px-5 text-[15px] font-medium text-paper shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] transition-[background-color,transform] duration-150 hover:bg-ink/85 active:scale-[0.98]"
          >
            See selected work
          </a>
          <a
            href={person.github}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-12 items-center rounded-[10px] border border-line-strong bg-raised px-5 text-[15px] font-medium text-ink transition-[background-color,transform] duration-150 hover:bg-[#dedfd9] active:scale-[0.98]"
          >
            GitHub profile
          </a>
        </div>
      </div>

      <figure className="m-0" aria-label="A 3D model of a small sunlit studio with a desk, bookcase, armchair and sleeping cat">
        <Suspense fallback={<div className={STUDIO_SIZE} />}>
          <Studio light={light} className={STUDIO_SIZE} />
        </Suspense>
      </figure>
    </section>
  );
}
