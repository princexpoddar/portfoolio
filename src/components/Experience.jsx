import { experience, recognition } from "../data/portfolioData";

const h2 = "font-display text-[40px] font-normal leading-[1.1] tracking-[-0.02em] sm:text-5xl";

export function Experience() {
  return (
    <section id="experience" className="mx-auto max-w-[1280px] px-6 pb-24 sm:px-8 lg:px-12 lg:pb-32">
      <div className="grid gap-8 lg:grid-cols-[4fr_8fr] lg:gap-16">
        <h2 className={h2}>Experience</h2>
        <ul className="border-t border-line-strong">
          {experience.map((item) => (
            <li
              key={item.org}
              className="grid gap-2 border-b border-line-strong py-6 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-8"
            >
              <span className="text-sm leading-6 text-ink-3">{item.dates}</span>
              <div className="flex flex-col gap-2">
                <h3 className="text-lg font-medium leading-6 text-ink">
                  {item.role}
                  <span className="block font-normal text-ink-2">{item.org}</span>
                </h3>
                <p className="max-w-[44rem] text-[15px] leading-[22px] text-ink-2">{item.text}</p>
                <p className="text-[13px] leading-5 text-ink-3">{item.stack}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-24 grid gap-8 lg:mt-32 lg:grid-cols-[4fr_8fr] lg:gap-16">
        <h2 className={h2}>Recognition</h2>
        <ul className="grid border-t border-line-strong sm:grid-cols-2 sm:gap-x-8">
          {recognition.map((item) => (
            <li key={item.title} className="flex flex-col gap-1 border-b border-line-strong py-5">
              <span className="text-base font-medium leading-6 text-ink">{item.title}</span>
              <span className="text-sm leading-5 text-ink-2">{item.detail}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
