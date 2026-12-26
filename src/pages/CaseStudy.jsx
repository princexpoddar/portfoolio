import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { Nav } from "../components/Nav";
import { Contact } from "../components/Contact";
import { Figures } from "../components/Work";
import { person, projects } from "../data/portfolioData";

const SECTIONS = [
  { key: "problem", label: "Problem" },
  { key: "approach", label: "Approach" },
  { key: "architecture", label: "Architecture" },
  { key: "results", label: "Results" },
];

function Row({ label, children }) {
  return (
    <div className="grid gap-3 border-b border-line-strong py-6 md:grid-cols-[minmax(0,3fr)_minmax(0,9fr)] md:gap-8">
      <h2 className="font-display text-[28px] font-normal leading-[1.15]">{label}</h2>
      <p className="max-w-[44rem] text-[17px] leading-[27px] text-ink-2">{children}</p>
    </div>
  );
}

function NotFound() {
  return (
    <main id="main" className="mx-auto flex min-h-[60vh] max-w-[1120px] flex-col justify-center gap-6 px-6 py-24 sm:px-8 lg:px-12">
      <h1 className="font-display text-5xl font-normal leading-[1.1] tracking-[-0.02em]">That project isn’t here</h1>
      <Link to="/simple#work" className="self-start border-b border-ink pb-1 text-[15px] font-medium">
        See all work
      </Link>
    </main>
  );
}

export default function CaseStudy() {
  const { id } = useParams();
  const index = projects.findIndex((p) => p.id === id);
  const project = projects[index];

  useEffect(() => {
    document.title = project ? `${project.title}, ${person.name}` : person.name;
    window.scrollTo(0, 0);
  }, [project]);

  if (!project) {
    return (
      <>
        <Nav />
        <NotFound />
        <Contact />
      </>
    );
  }

  const next = projects[(index + 1) % projects.length];
  const repoLabel = project.repo.replace(/^https?:\/\/(www\.)?github\.com\//, "");

  return (
    <>
      <Nav />
      <main id="main" className="mx-auto max-w-[1120px] px-6 pb-24 pt-10 sm:px-8 lg:px-12">
        <div className="flex justify-between text-sm leading-5">
          <Link to="/simple#work" className="text-ink-2 transition-colors duration-150 hover:text-ink">
            All work
          </Link>
          <span className="figure text-ink-3">
            {index + 1} of {projects.length}
          </span>
        </div>

        <header className="mt-14 flex flex-col gap-8 sm:mt-16">
          <div className="flex flex-col gap-4">
            <h1 className="rise font-display text-[clamp(3.25rem,8vw,5.5rem)] font-normal leading-none tracking-[-0.03em]">
              {project.title}
            </h1>
            <p className="rise max-w-[40rem] text-xl leading-8 text-ink-2 sm:text-[22px]" style={{ "--i": 1 }}>
              {project.subtitle}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-6 border-y border-line-strong py-5 text-sm leading-5 md:grid-cols-4">
            <div className="flex flex-col gap-1">
              <dt className="text-ink-3">Year</dt>
              <dd className="figure m-0">{project.year}</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-ink-3">Role</dt>
              <dd className="m-0">{project.role}</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-ink-3">Field</dt>
              <dd className="m-0">{project.field}</dd>
            </div>
            <div className="flex min-w-0 flex-col gap-1">
              <dt className="text-ink-3">Code</dt>
              <dd className="m-0 min-w-0">
                <a
                  href={project.repo}
                  target="_blank"
                  rel="noreferrer"
                  className="border-b border-ink [overflow-wrap:anywhere] transition-colors duration-150 hover:text-orange-ink"
                >
                  {repoLabel}
                </a>
              </dd>
            </div>
          </dl>
        </header>

        <div className="mt-12">
          <Figures figures={project.figures} size="lg" />
        </div>

        <div className="mt-16 border-t border-line-strong">
          {SECTIONS.map((s) => (
            <Row key={s.key} label={s.label}>
              {project.story[s.key]}
            </Row>
          ))}
          <Row label="Stack">{project.stack.join(", ")}</Row>
        </div>

        <Link
          to={`/simple/work/${next.id}`}
          className="group relative mt-16 flex items-baseline justify-between gap-6 border-b border-line-strong py-6"
        >
          <span className="text-sm text-ink-3">Next project</span>
          <span className="font-display text-[32px] leading-none sm:text-[40px]">{next.title}</span>
          <span className="scanline" />
        </Link>
      </main>
      <Contact />
    </>
  );
}
