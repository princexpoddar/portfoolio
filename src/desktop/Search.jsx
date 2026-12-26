import { useEffect, useMemo, useRef, useState } from "react";
import { person, projects, toolkit } from "../data/portfolioData";
import { APPS, projectsUsing } from "./apps";

const go = (url) => window.open(url, "_blank", "noopener,noreferrer");

export function Search({ onClose, onOpen }) {
  const dialog = useRef(null);
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  const entries = useMemo(
    () => [
      ...APPS.map((a) => ({ label: a.label, hint: "Window", text: "", run: () => onOpen(a.id) })),
      ...projects.map((p) => ({ label: p.title, hint: p.subtitle, text: p.stack.join(" "), run: () => onOpen(p.id) })),
      ...toolkit.flatMap((g) =>
        g.items.flatMap((skill) => projectsUsing(skill).map((p) => ({ label: skill, hint: `Used in ${p.title}`, text: "", searchOnly: true, run: () => onOpen(p.id) })))
      ),
      { label: "GitHub", hint: "New tab", text: "code", run: () => go(person.github) },
      { label: "LinkedIn", hint: "New tab", text: "", run: () => go(person.linkedin) },
    ],
    [onOpen]
  );

  const q = query.trim().toLowerCase();
  const found = entries.filter((e) => (q ? `${e.label} ${e.hint} ${e.text}`.toLowerCase().includes(q) : !e.searchOnly)).slice(0, 11);

  const choose = (entry) => {
    dialog.current.close();
    entry?.run();
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (found.length) setAt((at + (e.key === "ArrowDown" ? 1 : found.length - 1)) % found.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (found[at]) choose(found[at]);
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-label="Search"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current.close()}
      className="mx-auto mt-[14vh] w-[min(560px,calc(100vw-32px))] rounded-xl bg-sheet p-0 text-ink shadow-[0_0_0_1px_var(--edge),0_32px_64px_-16px_rgb(20_24_28/0.5)] backdrop:bg-[rgb(6_10_16/0.35)]"
    >
      <input
        role="combobox"
        aria-expanded="true"
        aria-controls="search-results"
        aria-activedescendant={found[at] ? `result-${at}` : undefined}
        aria-label="Search projects, skills and windows"
        placeholder="Projects, skills, windows"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setAt(0);
        }}
        onKeyDown={onKeyDown}
        className="h-14 w-full border-b border-line-strong bg-transparent px-5 text-base outline-none placeholder:text-ink-3"
      />
      <ul id="search-results" role="listbox" aria-label="Results" className="p-2">
        {found.map((e, i) => (
          <li
            key={`${e.label}-${e.hint}`}
            id={`result-${i}`}
            role="option"
            aria-selected={i === at}
            onPointerMove={() => setAt(i)}
            onClick={() => choose(e)}
            className={`flex h-11 cursor-pointer items-center justify-between gap-6 rounded-lg px-3 text-sm ${i === at ? "bg-raised" : ""}`}
          >
            <span className="shrink-0 font-medium">{e.label}</span>
            <span className="truncate text-ink-3">{e.hint}</span>
          </li>
        ))}
        {!found.length && <li className="px-3 py-3 text-sm text-ink-2">Nothing matches that. Try a language or a project name.</li>}
      </ul>
    </dialog>
  );
}
