import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { person } from "../data/portfolioData";

const LINKS = [
  { id: "work", label: "Work" },
  { id: "experience", label: "Experience" },
  { id: "about", label: "About" },
  { id: "contact", label: "Contact" },
];

function SectionLink({ id, label, onHome, className, children, onClick }) {
  if (onHome) {
    return (
      <a href={`#${id}`} className={className} onClick={onClick}>
        {children ?? label}
      </a>
    );
  }
  return (
    <Link to={`/simple#${id}`} className={className} onClick={onClick}>
      {children ?? label}
    </Link>
  );
}

export function Nav({ active = null }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();
  const onHome = pathname === "/simple";

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const close = () => setOpen(false);

  return (
    <header
      className={`sticky top-0 z-30 border-b bg-paper transition-[border-color] duration-200 ${
        scrolled || open ? "border-line" : "border-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-6 sm:px-8 lg:px-12">
        <Link to="/simple" className="text-base font-medium text-ink" onClick={close}>
          {person.name}
        </Link>

        <nav aria-label="Sections" className="hidden items-center gap-8 text-sm md:flex">
          {LINKS.map((link) => (
            <SectionLink
              key={link.id}
              {...link}
              onHome={onHome}
              className={`group relative py-2 transition-colors duration-150 ${
                active === link.id ? "text-ink" : "text-ink-2 hover:text-ink"
              }`}
            >
              {link.label}
              <span className="scanline" data-on={String(active === link.id)} />
            </SectionLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            to="/"
            className="inline-flex h-9 items-center rounded-lg px-3 text-sm text-ink-2 transition-colors duration-150 hover:text-ink"
          >
            3D room
          </Link>
          <a
            href={`mailto:${person.email}`}
            className="hidden h-9 items-center rounded-lg bg-ink px-4 text-sm font-medium text-paper transition-colors duration-150 hover:bg-ink/85 sm:inline-flex"
          >
            Email me
          </a>
          <button
            type="button"
            className="inline-flex h-9 items-center rounded-lg border border-line-strong px-3 text-sm font-medium text-ink transition-colors duration-150 hover:bg-raised md:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-menu" aria-label="Sections" className="border-t border-line bg-paper px-6 pb-6 sm:px-8 md:hidden">
          <ul className="flex flex-col py-2">
            {LINKS.map((link) => (
              <li key={link.id}>
                <SectionLink
                  {...link}
                  onHome={onHome}
                  onClick={close}
                  className="flex h-11 items-center text-base text-ink"
                />
              </li>
            ))}
          </ul>
          <a
            href={`mailto:${person.email}`}
            className="flex h-11 items-center justify-center rounded-[10px] bg-ink text-[15px] font-medium text-paper"
          >
            Email me
          </a>
        </nav>
      )}
    </header>
  );
}
