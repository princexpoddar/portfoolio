import { memo, useState } from "react";
import { experience, person, projects, recognition, toolkit } from "../data/portfolioData";
import { appById, projectById, projectPath, projectsUsing } from "./apps";
import { Demo } from "./demos";
import { useDesk } from "./desk";
import { AppIcon } from "./Icons";
import { ResumeSheet } from "./ResumeSheet";

const pad = "p-6 @lg:p-8";
const textLink = "border-b border-ink/40 pb-0.5 transition-colors duration-150 hover:border-orange hover:text-orange-ink";
const primary = "inline-flex h-11 items-center rounded-[10px] bg-ink px-5 text-[15px] font-medium text-paper transition-colors duration-150 hover:bg-ink/85";
const secondary = "inline-flex h-11 items-center rounded-[10px] border border-line-strong px-5 text-[15px] font-medium transition-colors duration-150 hover:bg-raised";

// Opens another window, but stays a real link for new tabs and copying.
function AppLink({ id, className, current, children }) {
  const { open } = useDesk();
  return (
    <a
      href={projectById(id) ? projectPath(id) : appById(id).path}
      className={className}
      aria-current={current ? "page" : undefined}
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        open(id);
      }}
    >
      {children}
    </a>
  );
}

const Out = ({ href, className = textLink, children }) => (
  <a href={href} target="_blank" rel="noreferrer" className={className}>
    {children}
  </a>
);

const row = (on) =>
  `flex min-h-10 w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors duration-150 ${
    on ? "bg-raised font-medium text-ink" : "text-ink-2 hover:bg-raised hover:text-ink"
  }`;

// A sidebar beside the page. Narrow windows and phones drop it; nothing lives only there.
function WithSidebar({ label, items, children }) {
  return (
    <div className="flex min-h-full">
      <nav aria-label={label} className="hidden w-[172px] shrink-0 border-r border-line-strong bg-paper @xl:block @3xl:w-[220px]">
        <ul className="sticky top-0 flex flex-col gap-0.5 p-2.5">{items}</ul>
      </nav>
      <div className="min-w-0 flex-1 @container">{children}</div>
    </div>
  );
}

function About() {
  const links = [
    ["projects", "Projects"],
    ["experience", "Experience"],
    ["awards", "Recognition"],
    ["resume", "Résumé"],
    ["contact", "Contact"],
  ];
  return (
    <WithSidebar
      label="Go to"
      items={links.map(([id, label]) => (
        <li key={id}>
          <AppLink id={id} className={row(false)}>
            <AppIcon id={id} className="size-7 shrink-0" />
            {label}
          </AppLink>
        </li>
      ))}
    >
      <div className={pad}>
        <p className="text-sm text-ink-2">{person.availability}</p>
        <h1 className="mt-3 font-display text-[52px] font-normal leading-none tracking-[-0.03em]">{person.name}</h1>
        <p className="mt-4 text-[17px] leading-[26px] text-ink-2">{person.intro}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <AppLink id="projects" className={primary}>
            See projects
          </AppLink>
          <a href={`mailto:${person.email}`} className={secondary}>
            Email me
          </a>
        </div>
        <div className="mt-8 flex flex-col gap-4 border-t border-line-strong pt-6 text-[15px] leading-6 text-ink-2">
          {person.about.map((t) => (
            <p key={t.slice(0, 20)}>{t}</p>
          ))}
          <p>
            {person.education.programme}, {person.education.school}, {person.education.years}. {person.education.grade}
          </p>
          <p className="flex gap-6 text-ink">
            <Out href={person.github}>GitHub</Out>
            <Out href={person.linkedin}>LinkedIn</Out>
          </p>
        </div>
      </div>
    </WithSidebar>
  );
}

function Projects() {
  const { project, allProjects } = useDesk();
  return (
    <WithSidebar
      label="Projects"
      items={[
        <li key="all">
          <button type="button" onClick={allProjects} aria-current={project ? undefined : "page"} className={row(!project)}>
            <AppIcon id="projects" className="size-7 shrink-0" />
            All projects
          </button>
        </li>,
        ...projects.map((p) => (
          <li key={p.id}>
            <AppLink id={p.id} current={project === p} className={row(project === p)}>
              <AppIcon id={p.id} className="size-7 shrink-0" />
              {p.title}
            </AppLink>
          </li>
        )),
      ]}
    >
      {project ? <Project key={project.id} project={project} /> : <AllProjects />}
    </WithSidebar>
  );
}

function AllProjects() {
  return (
    <div className={pad}>
      <h1 className="font-display text-[40px] font-normal leading-none tracking-[-0.02em]">Projects</h1>
      <ul className="mt-6 grid gap-3 @lg:grid-cols-2">
        {projects.map((p) => (
          <li key={p.id}>
            <AppLink id={p.id} className="flex h-full flex-col rounded-xl border border-line-strong p-4 transition-colors duration-150 hover:bg-raised">
              <span className="flex items-start justify-between">
                <AppIcon id={p.id} className="size-16" />
                <span className="figure text-sm text-ink-3">{p.year}</span>
              </span>
              <span className="mt-3 text-[17px] font-medium leading-6">{p.title}</span>
              <span className="mt-0.5 text-sm leading-5 text-ink-2">{p.subtitle}</span>
              <span className="mt-4 text-sm leading-5 text-ink-2">
                <span className="figure font-medium text-ink">{p.figures[0].value}</span> {p.figures[0].label}
              </span>
            </AppLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

const STORY = [
  ["problem", "Problem"],
  ["approach", "Approach"],
  ["architecture", "Architecture"],
  ["results", "Results"],
];

function Project({ project }) {
  return (
    <div className={pad}>
      <div className="flex items-start justify-between gap-6">
        <div>
          <h1 className="font-display text-[40px] font-normal leading-[1.05] tracking-[-0.02em] @lg:text-[52px]">{project.title}</h1>
          <p className="mt-2 text-[17px] leading-6 text-ink-2">{project.subtitle}</p>
        </div>
        <AppIcon id={project.id} className="hidden size-24 shrink-0 @lg:block" />
      </div>
      <dl className="mt-8 grid grid-cols-1 gap-5 border-y border-line-strong py-5 @md:auto-cols-fr @md:grid-flow-col">
        {project.figures.map((f, i) => (
          <div key={f.label} className="flex flex-col-reverse justify-end gap-1">
            <dt className="text-[13px] leading-[18px] text-ink-2">{f.label}</dt>
            <dd className={`figure text-[28px] font-medium leading-8 ${i === 0 ? "text-orange-ink" : ""}`}>{f.value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-8">
        <Demo id={project.id} />
      </div>
      <div className="mt-10 border-t border-line-strong">
        {STORY.map(([key, label]) => (
          <section key={key} className="grid gap-2 border-b border-line-strong py-5 @lg:grid-cols-[132px_1fr] @lg:gap-6">
            <h2 className="text-[15px] font-medium leading-6">{label}</h2>
            <p className="text-[15px] leading-6 text-ink-2">{project.story[key]}</p>
          </section>
        ))}
        <section className="grid gap-2 border-b border-line-strong py-5 @lg:grid-cols-[132px_1fr] @lg:gap-6">
          <h2 className="text-[15px] font-medium leading-6">My role</h2>
          <p className="text-[15px] leading-6 text-ink-2">
            {project.role}, {project.year}
          </p>
        </section>
        <section className="grid gap-2 py-5 @lg:grid-cols-[132px_1fr] @lg:gap-6">
          <h2 className="text-[15px] font-medium leading-6">Built with</h2>
          <p className="text-[15px] leading-6 text-ink-2">{project.stack.join(", ")}</p>
        </section>
      </div>
      <Out href={project.repo} className={secondary}>
        Source on GitHub
      </Out>
    </div>
  );
}

function Experience() {
  return (
    <div className={pad}>
      <h1 className="font-display text-[40px] font-normal leading-none tracking-[-0.02em]">Experience</h1>
      <ol className="mt-6">
        {experience.map((e) => (
          <li key={e.org} className="border-t border-line-strong py-6">
            <p className="figure text-sm text-ink-3">{e.dates}</p>
            <h2 className="mt-1 text-lg font-medium leading-7">
              {e.role}, {e.org}
            </h2>
            <p className="mt-2 text-[15px] leading-6 text-ink-2">{e.text}</p>
            <p className="mt-3 text-sm text-ink-3">{e.stack}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Awards() {
  return (
    <div className={pad}>
      <h1 className="font-display text-[40px] font-normal leading-none tracking-[-0.02em]">Recognition</h1>
      <ul className="mt-6">
        {recognition.map((r) => (
          <li key={r.title} className="border-t border-line-strong py-4">
            <h2 className="text-base font-medium">{r.title}</h2>
            <p className="mt-1 text-sm leading-5 text-ink-2">{r.detail}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Toolkit() {
  const { skill, setSkill } = useDesk();
  const [group, setGroup] = useState(null);
  const used = skill ? projectsUsing(skill) : [];
  const shown = toolkit.filter((g) => !group || g.group === group);
  return (
    <WithSidebar
      label="Skill groups"
      items={[null, ...toolkit.map((g) => g.group)].map((g) => (
        <li key={g ?? "all"}>
          <button type="button" aria-pressed={group === g} onClick={() => setGroup(g)} className={row(group === g)}>
            {g ?? "Everything"}
          </button>
        </li>
      ))}
    >
    <div className={pad}>
      <h1 className="font-display text-[40px] font-normal leading-none tracking-[-0.02em]">Toolkit</h1>
      <p aria-live="polite" className="mt-3 min-h-12 @md:min-h-6 text-[15px] leading-6 text-ink-2">
        {!skill && "Pick a skill to see which projects use it"}
        {skill && !used.length && `${skill} isn’t in the stack of the four projects here`}
        {used.length > 0 && (
          <>
            {skill} in{" "}
            {used.map((p, i) => (
              <span key={p.id}>
                {i > 0 && ", "}
                <AppLink id={p.id} className={`text-ink ${textLink}`}>
                  {p.title}
                </AppLink>
              </span>
            ))}
          </>
        )}
      </p>
      <div className="mt-6 grid gap-6 @md:grid-cols-2">
        {shown.map((g) => (
          <section key={g.group} className="border-t border-line-strong pt-4">
            <h2 className="text-sm font-medium">{g.group}</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {g.items.map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={skill === item}
                  onClick={() => setSkill(skill === item ? null : item)}
                  className={`h-9 rounded-lg border px-3 text-sm transition-colors duration-150 ${
                    skill === item ? "border-ink bg-ink text-paper" : "border-line-strong text-ink-2 hover:bg-raised hover:text-ink"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
    </WithSidebar>
  );
}

function Resume() {
  return (
    <div className={pad}>
      <div className="mb-8 flex flex-wrap gap-3">
        <a href={person.resumeUrl ?? "/resume/print"} target="_blank" rel="noreferrer" className={primary}>
          {person.resumeUrl ? "Open the PDF" : "Print or save as PDF"}
        </a>
      </div>
      <ResumeSheet />
    </div>
  );
}

function Contact() {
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
    <div className={pad}>
      <p className="text-sm text-ink-2">{person.availability}</p>
      <h1 className="mt-3 font-display text-[clamp(1.125rem,7.200cqw,2.500rem)] font-normal leading-tight tracking-[-0.02em]">
        <a href={`mailto:${person.email}`} className="transition-colors duration-150 [overflow-wrap:anywhere] hover:text-orange-ink">
          {person.email}
        </a>
      </h1>
      <div className="mt-6 flex flex-wrap gap-3">
        <a href={`mailto:${person.email}`} className={primary}>
          Write an email
        </a>
        <button type="button" onClick={copy} className={secondary} aria-live="polite">
          {copied ? "Copied" : "Copy address"}
        </button>
      </div>
      <div className="mt-8 flex gap-6 border-t border-line-strong pt-5 text-[15px]">
        <Out href={person.github}>GitHub</Out>
        <Out href={person.linkedin}>LinkedIn</Out>
        <span className="ml-auto text-ink-3">{person.location}</span>
      </div>
    </div>
  );
}

const VIEWS = { about: About, projects: Projects, experience: Experience, awards: Awards, toolkit: Toolkit, resume: Resume, contact: Contact };

export const AppContent = memo(function AppContent({ app }) {
  const View = VIEWS[app.id];
  return <View />;
});
