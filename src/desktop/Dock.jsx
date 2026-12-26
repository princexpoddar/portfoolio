import { APPS } from "./apps";
import { AppIcon } from "./Icons";
import { TimeSlider } from "./Sky";

export function Dock({ windows, active, onPick, onSearch, onLeave, time }) {
  return (
    <div className="absolute inset-x-0 bottom-0 z-[200] grid h-[72px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-6 border-t border-line-strong bg-paper px-5">
      <TimeSlider time={time} className="max-w-[380px]" />

      <nav aria-label="Dock">
        <ul className="flex items-center gap-1">
          {APPS.map((app) => {
            const win = windows[app.id];
            return (
              <li key={app.id} className="group/dock relative">
                <button
                  type="button"
                  id={`dock-${app.id}`}
                  aria-label={`${app.label}${win ? (win.minimized ? ", minimised" : ", open") : ""}`}
                  onClick={() => onPick(app.id)}
                  className="relative flex size-12 items-center justify-center rounded-lg transition-colors duration-150 hover:bg-raised"
                >
                  <AppIcon id={app.id} className="size-10" />
                  {win && (
                    <span className={`absolute bottom-0 h-0.5 rounded-full ${active === app.id ? "w-6 bg-orange" : "w-1.5 bg-ink/50"}`} />
                  )}
                </button>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-full left-1/2 mb-3 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs text-paper opacity-0 transition-opacity duration-150 group-hover/dock:opacity-100 group-has-[:focus-visible]/dock:opacity-100"
                >
                  {app.label}
                </span>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="flex items-center justify-end gap-1 text-sm">
        <button type="button" onClick={onSearch} className="flex h-10 items-center gap-2 rounded-lg px-3 text-ink-2 transition-colors duration-150 hover:bg-raised hover:text-ink">
          Search
          <kbd className="hidden rounded border border-line-strong px-1.5 font-sans text-xs leading-5 text-ink-3 xl:inline">Ctrl K</kbd>
        </button>
        <button type="button" onClick={onLeave} className="flex h-10 items-center whitespace-nowrap rounded-lg px-3 text-ink-2 transition-colors duration-150 hover:bg-raised hover:text-ink">
          Leave the desk
        </button>
        <a href="/simple" className="hidden h-10 lg:flex items-center whitespace-nowrap rounded-lg px-3 text-ink-2 transition-colors duration-150 hover:bg-raised hover:text-ink">
          Simple view
        </a>
      </div>
    </div>
  );
}
