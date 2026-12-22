import { person, toolkit } from "../data/portfolioData";

export function About() {
  const { education } = person;
  return (
    <section id="about" className="mx-auto max-w-[1280px] px-6 pb-24 sm:px-8 lg:px-12 lg:pb-32">
      <div className="grid gap-8 lg:grid-cols-[4fr_8fr] lg:gap-16">
        <h2 className="font-display text-[40px] font-normal leading-[1.1] tracking-[-0.02em] sm:text-5xl">About</h2>
        <div className="flex flex-col gap-12">
          <div className="flex max-w-[44rem] flex-col gap-4">
            <p className="text-lg leading-7 text-ink sm:text-xl sm:leading-[30px]">{person.about[0]}</p>
            <p className="text-base leading-6 text-ink-2">{person.about[1]}</p>
          </div>

          <dl className="grid gap-2 border-t border-line-strong pt-6 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-8">
            <dt className="text-sm leading-6 text-ink-3">Education</dt>
            <dd className="m-0 flex flex-col text-[15px] leading-6 text-ink">
              <span>{education.programme}</span>
              <span className="text-ink-2">
                {education.school}, {education.years}
                {education.grade ? `, ${education.grade}` : ""}
              </span>
            </dd>
          </dl>

          <div className="grid grid-cols-2 gap-x-6 gap-y-8 border-t border-line-strong pt-6 sm:grid-cols-4">
            {toolkit.map((group) => (
              <div key={group.group} className="flex flex-col">
                <h3 className="mb-2 text-sm font-medium leading-6 text-ink">{group.group}</h3>
                <ul className="flex flex-col text-sm leading-6 text-ink-2">
                  {group.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
