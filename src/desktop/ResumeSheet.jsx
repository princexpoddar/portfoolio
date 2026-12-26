import { experience, person, projects, recognition, toolkit } from "../data/portfolioData";

const { education } = person;

const Block = ({ title, children }) => (
  <section className="mt-7 grid gap-3 border-t border-line-strong pt-4 @xl:grid-cols-[120px_1fr] @xl:gap-6 print:grid-cols-[110px_1fr]">
    <h2 className="text-sm font-medium">{title}</h2>
    <div className="flex flex-col gap-4">{children}</div>
  </section>
);

const Item = ({ title, side, children }) => (
  <div className="break-inside-avoid">
    <div className="flex items-baseline justify-between gap-4 text-sm font-medium">
      <h3>{title}</h3>
      <span className="figure shrink-0 font-normal text-ink-3">{side}</span>
    </div>
    <p className="mt-1 text-[13px] leading-5 text-ink-2">{children}</p>
  </div>
);

export function ResumeSheet() {
  return (
    <article>
      <h1 className="font-display text-[40px] leading-none tracking-[-0.02em]">{person.name}</h1>
      <p className="mt-3 text-[15px] text-ink-2">
        {person.role}, {person.location}
      </p>
      <p className="mt-1 flex flex-wrap gap-x-5 text-[13px] leading-6 text-ink-2">
        <a href={`mailto:${person.email}`}>{person.email}</a>
        <a href={person.github}>{person.github.replace("https://", "")}</a>
        <a href={person.linkedin}>{person.linkedin.replace("https://", "")}</a>
      </p>
      <Block title="Experience">
        {experience.map((e) => (
          <Item key={e.org} title={`${e.role}, ${e.org}`} side={e.dates}>
            {e.text}
          </Item>
        ))}
      </Block>
      <Block title="Projects">
        {projects.map((p) => (
          <Item key={p.id} title={`${p.title}: ${p.subtitle.toLowerCase()}`} side={p.year}>
            {p.story.results}
          </Item>
        ))}
      </Block>
      <Block title="Education">
        <Item title={education.school} side={education.years}>
          {education.programme}. {education.grade}
        </Item>
      </Block>
      <Block title="Recognition">
        <ul className="flex flex-col gap-1.5 text-[13px] leading-5 text-ink-2">
          {recognition.map((r) => (
            <li key={r.title}>
              <span className="text-ink">{r.title}.</span> {r.detail}
            </li>
          ))}
        </ul>
      </Block>
      <Block title="Skills">
        <ul className="flex flex-col gap-1.5 text-[13px] leading-5 text-ink-2">
          {toolkit.map((g) => (
            <li key={g.group}>
              <span className="text-ink">{g.group}:</span> {g.items.join(", ")}
            </li>
          ))}
        </ul>
      </Block>
    </article>
  );
}
