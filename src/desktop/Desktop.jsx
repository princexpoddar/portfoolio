import { lazy, Suspense, useCallback, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { person } from "../data/portfolioData";
import { APPS, DESKTOP, appById, locate, projectById, projectPath } from "./apps";
import { AppContent } from "./AppContent";
import { DeskContext } from "./desk";
import { Dock } from "./Dock";
import { AppIcon, IconPaints } from "./Icons";
import { PaperToss } from "./PaperToss";
import { Phone } from "./Phone";
import { Search } from "./Search";
import { Sky, SunAndMoon } from "./Sky";
import { SnapHint, Window } from "./Window";
import { activeId, openWindow, reducer, viewport } from "./windows";

const Studio = lazy(() => import("../components/Studio"));
const LABELS = Object.fromEntries(APPS.map((a) => [a.id, a.label]));

const phoneQuery = window.matchMedia("(max-width: 767px)");
const watchPhone = (fn) => {
  phoneQuery.addEventListener("change", fn);
  return () => phoneQuery.removeEventListener("change", fn);
};

const start = ({ app, project }) => openWindow({ windows: {}, order: [], vp: viewport(), project }, app?.id ?? "about");

// `onLeave` goes back to the 3D room; `time` and `sky` are shared with it.
export default function Desktop({ time, sky, onLeave }) {
  const { pathname, key } = useLocation();
  const arrivedBy = useNavigationType();
  const navigate = useNavigate();
  const phone = useSyncExternalStore(watchPhone, () => phoneQuery.matches);
  const { app: here, project: linked } = locate(pathname);

  const [state, dispatch] = useReducer(reducer, pathname, (path) => start(locate(path)));
  const [skill, setSkill] = useState(null);
  const [searching, setSearching] = useState(false);
  const [snap, setSnap] = useState(null);
  const active = activeId(state);

  const projectId = state.project;
  const pathOf = useCallback((id) => (id === "projects" ? projectPath(projectId) : appById(id).path), [projectId]);

  // Takes a window, or a project inside the Projects window.
  const open = useCallback(
    (id) => {
      const project = projectById(id);
      dispatch(project ? { type: "open", id: "projects", project: id } : { type: "open", id });
      const path = project ? projectPath(id) : pathOf(id);
      if (window.location.pathname !== path) navigate(path);
    },
    [navigate, pathOf]
  );
  const allProjects = useCallback(() => {
    dispatch({ type: "open", id: "projects", project: null });
    navigate(projectPath(null));
  }, [navigate]);

  const focus = (id) => {
    if (active === id) return;
    dispatch({ type: "focus", id });
    navigate(pathOf(id), { replace: true });
  };

  // Closing or minimising hands the address, and the keyboard, to the next window down.
  const leave = (action) => {
    const next = activeId(reducer(state, action));
    dispatch(action);
    navigate(next ? pathOf(next) : DESKTOP, { replace: true });
    if (!next) document.getElementById(`dock-${action.id}`)?.focus();
  };

  const pick = (id) => {
    if (active === id) leave({ type: "minimize", id });
    else open(id);
  };

  // Back and forward raise the window that address belongs to.
  const seen = useRef(key);
  useEffect(() => {
    if (seen.current === key) return;
    seen.current = key;
    if (arrivedBy !== "POP") return;
    const to = locate(pathname);
    dispatch({ type: "open", id: to.app?.id ?? "about", project: to.app?.id === "projects" ? to.project : undefined });
  }, [key, pathname, arrivedBy]);

  useEffect(() => {
    const name = projectById(linked)?.title ?? here?.label;
    const label = here && here.id !== "about" ? `${name}, ${person.name}` : `${person.name}, ${person.role.toLowerCase()}`;
    document.title = label;
  }, [here, linked]);

  useEffect(() => {
    const onResize = () => dispatch({ type: "viewport", vp: viewport() });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearching(true);
      } else if (e.key === "F6" && !phone) {
        const up = state.order.filter((id) => !state.windows[id].minimized);
        if (up.length < 2) return;
        e.preventDefault();
        open(e.shiftKey ? up.at(-2) : up[0]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state, open, phone]);

  const project = projectById(phone ? linked : projectId);
  const desk = useMemo(() => ({ open, allProjects, project, skill, setSkill }), [open, allProjects, project, skill]);
  // Windows throw their shadow away from the sun, like everything else.
  const cast = { "--cast": `${Math.round(((sky.sun ?? 0.5) - 0.5) * -44)}px` };

  return (
    <DeskContext.Provider value={desk}>
      <IconPaints />
      {phone ? (
        <div className="relative min-h-dvh overflow-x-clip">
          <Sky sky={sky} />
          <Phone app={here} project={project} onOpen={open} onHome={() => navigate(DESKTOP)} onLeave={onLeave} onBack={allProjects} time={time} sky={sky} />
        </div>
      ) : (
        <div className="fixed inset-0 overflow-hidden" style={cast}>
          <Sky sky={sky}>
            <SunAndMoon sky={sky} />
          </Sky>
          <Suspense fallback={null}>
            <Studio light={sky.light} shift={[0.232, 0]} fit={4} onOpen={open} labels={LABELS} className="!absolute inset-0" />
          </Suspense>

          <nav aria-label="Desktop icons" className="pointer-events-none absolute left-4 top-4">
            <ul className="on-sky grid grid-flow-col grid-rows-4 gap-x-1" style={{ gridAutoColumns: 112 }}>
              {APPS.map((a) => (
                <li key={a.id} style={{ height: "min(124px, calc((100dvh - 104px) / 4))" }}>
                  <a
                    href={a.path}
                    draggable="false"
                    onClick={(e) => {
                      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
                      e.preventDefault();
                      open(a.id);
                    }}
                    className="pointer-events-auto flex h-full max-h-[116px] flex-col items-center justify-center gap-1 rounded-xl px-1 text-center text-[13px] font-medium leading-4 text-ink transition-colors duration-200 hover:bg-sheet/50"
                  >
                    <AppIcon id={a.id} className="min-h-0 w-[72px] shrink" />
                    {a.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <SnapHint mode={snap} vp={state.vp} />
          <main id="main">
            {APPS.filter((a) => state.windows[a.id]).map((app) => (
              <Window
                key={app.id}
                app={app}
                win={state.windows[app.id]}
                vp={state.vp}
                z={state.order.indexOf(app.id)}
                active={active === app.id}
                trail={app.id === "projects" ? project?.title : undefined}
                onBack={app.id === "projects" && project ? allProjects : undefined}
                onFocus={() => focus(app.id)}
                onClose={() => leave({ type: "close", id: app.id })}
                onMinimize={() => leave({ type: "minimize", id: app.id })}
                onMode={(mode) => dispatch({ type: "mode", id: app.id, mode })}
                onRect={(rect) => dispatch({ type: "rect", id: app.id, rect })}
                onSnapHint={setSnap}
              >
                <AppContent app={app} />
              </Window>
            ))}
          </main>

          <div className="pointer-events-none absolute inset-x-0 bottom-[72px] top-0 z-[150] overflow-hidden">
            <PaperToss windows={state.windows} minX={250} />
          </div>

          <Dock windows={state.windows} active={active} onPick={pick} onSearch={() => setSearching(true)} onLeave={onLeave} time={time} />
        </div>
      )}
      {searching && <Search onClose={() => setSearching(false)} onOpen={open} />}
    </DeskContext.Provider>
  );
}
