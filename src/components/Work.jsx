import { Link } from "react-router-dom";
import { projects } from "../data/portfolioData";

function Figures({ figures, size = "md" }) {
  const cols = figures.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3";
  const value = size === "lg" ? "text-[32px] sm:text-5xl" : "text-[28px] sm:text-[32px]";
  return (
    <dl className={`grid ${cols} border-t border-line-strong`}>
      {figures.map((f, i) => (
        // Phones: one row per figure, value left and label right. Wider: columns.
        <div
          key={f.label}
          className={`flex flex-row-reverse items-baseline justify-between gap-4 border-b border-line-strong py-4 sm:flex-col-reverse sm:items-start sm:justify-end sm:gap-2 sm:border-b-0 sm:pb-0 sm:pt-5 ${
            i > 0 ? "sm:border-l sm:border-line-strong sm:pl-6" : ""
          } ${i < figures.length - 1 ? "sm:pr-6" : ""}`}
        >
          <dt className="text-right text-[13px] leading-[18px] text-ink-2 sm:text-left">{f.label}</dt>
          <dd className={`figure m-0 whitespace-nowrap font-medium leading-none ${value} ${i === 0 ? "text-orange-ink" : "text-ink"}`}>
            {f.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export { Figures };

function LeadProject({ project }) {
  return (
    <article className="grid gap-10 rounded-2xl border border-line bg-sheet p-6 sm:p-10 lg:grid-cols-2 lg:gap-16">
      <div className="flex flex-col gap-4">
        <p className="flex flex-wrap gap-x-3 text-sm leading-5 text-ink-3">
          <span className="figure">{project.year}</span>
          <span>{project.field}</span>
        </p>
        <h3 className="font-display text-[44px] font-normal leading-none tracking-[-0.03em] sm:text-[56px]">
          {project.title}
        </h3>
        <p className="text-lg leading-7 text-ink">{project.subtitle}</p>
        <p className="max-w-[36rem] text-base leading-6 text-ink-2">{project.summary}</p>
        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2 text-[15px] font-medium">
          <Link to={`/simple/work/${project.id}`} className="group relative pb-1 text-ink">
            Read the case study
            <span className="absolute inset-x-0 -bottom-px h-px bg-ink" />
            <span className="scanline" />
          </Link>
          <a href={project.repo} target="_blank" rel="noreferrer" className="pb-1 text-ink-2 transition-colors duration-150 hover:text-ink">
            Source on GitHub
          </a>
        </div>
      </div>
      <div className="flex flex-col justify-end gap-6">
        <Figures figures={project.figures} />
        <p className="text-[13px] leading-5 text-ink-3">{project.stack.join(", ")}</p>
      </div>
    </article>
  );
}

function ProjectRow({ project }) {
  return (
    <li>
      <Link
        to={`/simple/work/${project.id}`}
        className="group relative grid gap-2 border-b border-line-strong py-7 md:grid-cols-[64px_minmax(0,3fr)_minmax(0,4fr)_minmax(0,2fr)] md:items-baseline md:gap-8"
      >
        <span className="figure text-sm text-ink-3">{project.year}</span>
        <span className="flex flex-col gap-1">
          <span className="font-display text-[28px] leading-[1.1] text-ink sm:text-[32px]">{project.title}</span>
          <span className="text-sm leading-5 text-ink-2">{project.subtitle}</span>
        </span>
        <span className="text-[15px] leading-[22px] text-ink-2 transition-colors duration-150 group-hover:text-ink">
          {project.summary}
        </span>
        <span className="text-sm leading-5 text-ink-3">{project.role}</span>
        <span className="scanline" />
      </Link>
    </li>
  );
}

export function Work() {
  const [lead, ...rest] = projects;
  const years = projects.map((p) => Number(p.year));
  return (
    <section id="work" className="mx-auto max-w-[1280px] px-6 py-24 sm:px-8 lg:px-12 lg:py-32">
      <div className="flex flex-wrap items-baseline justify-between gap-4 pb-10 sm:pb-12">
        <h2 className="font-display text-[40px] font-normal leading-[1.1] tracking-[-0.02em] sm:text-5xl">Selected work</h2>
        <p className="text-sm text-ink-3">
          {projects.length} projects, {Math.min(...years)} to {Math.max(...years)}
        </p>
      </div>
      <LeadProject project={lead} />
      <ul className="mt-12 border-t border-line-strong sm:mt-16">
        {rest.map((project) => (
          <ProjectRow key={project.id} project={project} />
        ))}
      </ul>
    </section>
  );
}
