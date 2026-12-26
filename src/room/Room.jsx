import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { person } from "../data/portfolioData";
import { DESKTOP, projectPath } from "../desktop/apps";
import { clockLabel } from "../desktop/daylight";
import { TimeSlider } from "../desktop/Sky";
import { QUIVER } from "./archery";
import { loadAssets } from "./assets";
import { Notebook } from "./Notebook";
import { Paper, PutBack } from "./papers";
import { ACTS, HINTS, SECTIONS, TITLES, pathOf } from "./places";
import { createSound } from "./sound";
import { createWorld } from "./world";
import "./room.css";

const EVENTS = ["ready", "failed", "progress", "over", "near", "arrive", "pick", "leave", "moved", "looked", "seated", "playing", "shot"];
const PAPERS = SECTIONS.map(([id]) => id).filter((id) => id !== "projects");
const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const BEST = "room-archery-best";
const readBest = () => {
  try {
    return Number(localStorage.getItem(BEST)) || 0;
  } catch {
    return 0;
  }
};

const iconProps = { viewBox: "0 0 20 20", className: "size-[18px] shrink-0", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
const corner = "plate flex h-11 items-center gap-2 px-3 text-[15px] font-medium transition-colors duration-150 hover:text-(--red)";

// `away` is true while the desktop covers the room; `onSeated` says the camera has reached the screen.
// With `fromDesk` you start by getting up from the computer.
export default function Room({ time, sky, fromDesk, onSeated, away }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const desk = pathname === DESKTOP || pathname.startsWith(`${DESKTOP}/`);
  const spot = pathname.slice(1);
  const place = desk ? "projects" : spot !== "projects" && TITLES[spot] ? spot : null;

  const wrap = useRef(null);
  const world = useRef(null);
  const events = useRef({});
  const contents = useRef(null);
  const [sound] = useState(createSound);
  const [state, setState] = useState("loading"); // loading, ready, failed
  const [progress, setProgress] = useState(0);
  const [plan, setPlan] = useState(null);
  const [arrived, setArrived] = useState(null); // { id, from }
  const [over, setOver] = useState(null);
  const [near, setNear] = useState(null);
  const [moved, setMoved] = useState(false);
  const [looked, setLooked] = useState(false);
  const [music, setMusic] = useState(false);
  const [eyes, setEyes] = useState(true);
  const [muted, setMuted] = useState(sound.isMuted);
  const [skill, setSkill] = useState(null);
  const [shots, setShots] = useState([]);
  const [best, setBest] = useState(readBest);
  const [book, setBook] = useState(null); // where you stood when the notebook was opened

  const leave = useCallback(() => navigate("/"), [navigate]);
  const pick = (id) => {
    setMoved(true);
    if (ACTS.includes(id)) world.current?.act(id);
    else navigate(id === "projects" ? DESKTOP : pathOf(id));
  };
  const openBook = () => {
    sound.wake();
    sound.play("page");
    setBook(world.current?.whereAmI() ?? { x: 0, z: 0, turn: 0 });
  };
  const toggleMute = () => {
    sound.wake();
    sound.setMuted(!muted);
    setMuted(!muted);
  };

  useEffect(() => {
    events.current = {
      ready: () => {
        setPlan(world.current.plan);
        setState("ready");
      },
      failed: () => setState("failed"),
      progress: (n) => setProgress(n),
      over: (id) => setOver(id),
      near: (id) => setNear(id),
      arrive: (id) => setArrived({ id, from: world.current.onScreen(id) }),
      pick,
      leave,
      moved: () => setMoved(true),
      looked: () => setLooked(true),
      seated: onSeated,
      playing: (now) => setMusic(now),
      shot: (s) => {
        const next = [...shots, s];
        setShots(next);
        const total = next.reduce((sum, { points }) => sum + points, 0);
        if (next.length === QUIVER && total > best) {
          setBest(total);
          try {
            localStorage.setItem(BEST, String(total));
          } catch {
            // Without storage the best score lasts for this visit.
          }
        }
      },
    };
  });

  const latest = useRef({ time, sky, place });
  useEffect(() => {
    latest.current = { time, sky, place };
  });

  useEffect(() => {
    let engine;
    let assets;
    let gone = false;
    const on = Object.fromEntries(EVENTS.map((name) => [name, (arg) => events.current[name](arg)]));
    const signs = Promise.race([
      Promise.all([document.fonts.load("500 30px Geist"), document.fonts.load("400 30px Newsreader"), document.fonts.load("500 30px Caveat")]),
      new Promise((r) => setTimeout(r, 2500)),
    ]).catch(() => {});
    Promise.all([loadAssets((n) => !gone && on.progress(n)), signs])
      // Building the room keeps the page busy, so let the bar set off on its last stretch first.
      .then((all) => new Promise((r) => setTimeout(() => r(all), 60)))
      .then(([loaded]) => {
        assets = loaded;
        if (gone) return assets.dispose();
        engine = createWorld(wrap.current, { assets, sound, on, calm });
        for (const el of wrap.current.querySelectorAll("[data-dot]")) engine.dots.set(el.dataset.dot, el);
        world.current = engine;
        const now = latest.current;
        engine.setHour(now.time.hour, now.sky);
        engine.start(fromDesk);
        engine.goTo(now.place);
        return undefined;
      })
      .catch((e) => {
        console.error(e);
        if (!gone) on.failed();
      });
    return () => {
      gone = true;
      world.current = null;
      engine?.dispose();
      if (engine) assets.dispose();
    };
  }, [sound, fromDesk]);

  useEffect(() => world.current?.setHour(time.hour, sky), [time.hour, sky]);
  useEffect(() => world.current?.goTo(place), [place]);
  useEffect(() => world.current?.pickSkill(skill), [skill]);
  useEffect(() => world.current?.setEyes(eyes), [eyes]);
  useEffect(() => {
    if (!away) {
      world.current?.setPaused(false);
      return undefined;
    }
    // Once the desktop has faded in there is nothing left to draw behind it.
    const id = setTimeout(() => world.current?.setPaused(true), 500);
    return () => clearTimeout(id);
  }, [away]);

  // Leaving a place clears what it was showing.
  const [was, setWas] = useState(place);
  if (was !== place) {
    setWas(place);
    setArrived(null);
    setOver(null);
    setShots([]);
    setBook(null);
  }

  const showing = place && arrived?.id === place;
  const paper = PAPERS.includes(place);
  const card = place === "window" || place === "clock";

  // The view moves over to keep what you picked up from beside its paper.
  useEffect(() => {
    const fit = () => {
      const w = window.innerWidth;
      if (paper) world.current?.setShift(w < 768 ? 0 : 0.24, w < 768 ? 0.22 : 0);
      else world.current?.setShift(0, card ? 0.1 : 0);
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [paper, card, state]);

  useEffect(() => {
    if (desk) return undefined;
    const onKey = (e) => {
      if (e.defaultPrevented || document.querySelector("dialog[open]")) return;
      if (e.key === "Escape" && place) leave();
      if (e.code === "KeyM" && !e.ctrlKey && !e.metaKey && !e.altKey) contents.current?.click();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [place, leave, desk]);

  useEffect(() => {
    if (desk) return;
    document.title = place ? `${TITLES[place]}, ${person.name}` : `${person.name}, ${person.role.toLowerCase()}`;
  }, [place, desk]);

  useEffect(() => () => sound.sleep(true), [sound]);

  const total = shots.reduce((sum, s) => sum + s.points, 0);
  const lastShot = shots.at(-1);
  const finished = shots.length === QUIVER;
  const named = over ?? near;

  if (state === "failed") {
    return (
      <main id="main" className="room mx-auto flex min-h-dvh max-w-[520px] flex-col justify-center px-6">
        <h1 className="font-display text-[44px] leading-none tracking-[-0.03em]">{person.name}</h1>
        <p className="mt-4 text-[17px] leading-[26px] text-(--ink-soft)">The 3D room couldn’t open in this browser. Everything in it is on the desktop version too.</p>
        <Link to={DESKTOP} className="mt-6 flex h-11 w-fit items-center rounded-[4px] bg-(--ink-warm) px-5 text-[15px] font-medium text-[#f7f0e2]">
          Open the desktop
        </Link>
      </main>
    );
  }

  return (
    <div className="room fixed inset-0 overflow-hidden bg-[#2b2018]" inert={away} aria-hidden={away || undefined}>
      <div
        ref={wrap}
        className={`absolute inset-0 isolate touch-none select-none transition-opacity duration-1000 ease-(--ease-out) ${state === "ready" ? "opacity-100" : "opacity-0"} ${
          place === "archery" ? "cursor-none" : over ? "cursor-pointer" : eyes && !place ? "cursor-grab active:cursor-grabbing" : "cursor-default"
        }`}
      >
        {Object.entries(HINTS).map(([id, [name, hint]]) => (
          <div key={id} data-dot={id} className="pointer-events-none invisible absolute left-0 top-0" style={{ zIndex: named === id ? 2 : 1 }}>
            {named === id ? (
              <span className="tag-in absolute left-0 top-0 block [filter:drop-shadow(0_3px_6px_rgb(20_10_2/0.45))]" style={{ translate: "-50% -100%" }}>
                <span className="tag flex items-center gap-3 whitespace-nowrap">
                  <span>
                    <span className="block text-[15px] font-medium leading-5">{name}</span>
                    <span className="block text-[13px] leading-[18px] text-(--ink-soft)">{id === "record" && music ? "Stop the record" : hint}</span>
                  </span>
                  {near === id && <kbd className="flex size-6 items-center justify-center rounded-[3px] border border-(--ink-warm)/50 font-sans text-[13px] font-medium max-md:hidden">E</kbd>}
                </span>
              </span>
            ) : (
              <span className="absolute -left-[5px] -top-[5px] size-2.5 rounded-full bg-[#fff6e0] shadow-[0_0_0_1.5px_rgb(60_35_12/0.55),0_2px_6px_rgb(20_10_2/0.5)]" />
            )}
          </div>
        ))}
      </div>

      <div aria-hidden="true" className={`pointer-events-none absolute inset-0 bg-[#1c120a] transition-opacity duration-300 ${showing && paper ? "opacity-30" : "opacity-0"}`} />

      {state === "loading" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 text-[#f3e6cd]" role="status">
          <p className="font-display text-[34px] leading-10 tracking-[-0.015em]">{person.name}</p>
          <span className="block h-[3px] w-44 overflow-hidden rounded-full bg-[#f3e6cd]/20">
            <span className="block h-full origin-left bg-[#e9a45c] transition-transform ease-(--ease-out)" style={progress < 1 ? { transform: `scaleX(${progress * 0.5})`, transitionDuration: "200ms" } : { transform: "scaleX(0.97)", transitionDuration: "7s" }} />
          </span>
          <p className="text-[15px] text-[#d9c6a4]">Opening the door</p>
          <Link to="/simple" className="flex h-11 items-center text-[15px] text-[#f3e6cd] underline decoration-[#f3e6cd]/40 underline-offset-4 hover:decoration-[#f3e6cd]">
            In a hurry? Read the plain page
          </Link>
        </div>
      )}

      {state === "ready" && (
        <header className={`pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2 transition-opacity duration-300 md:inset-x-5 md:top-5 ${showing && paper ? "max-md:hidden" : ""} ${desk ? "opacity-0" : ""}`}>
          <div className={`plate px-4 py-2.5 max-md:flex max-md:h-11 max-md:items-center max-md:px-3 max-md:py-0 ${place === "archery" ? "invisible" : ""}`}>
            <h1 className="whitespace-nowrap font-display text-[24px] font-normal leading-7 tracking-[-0.015em] max-md:text-[20px]">{person.name}</h1>
            <p className="text-[14px] leading-5 text-(--ink-soft) max-md:hidden">{person.role}</p>
          </div>
          <div className={`pointer-events-auto flex gap-2 max-md:gap-1.5 ${desk ? "pointer-events-none" : ""} ${showing && paper ? "invisible" : ""}`}>
            {music && (
              <button type="button" onClick={() => pick("record")} className={`${corner} max-md:hidden`}>
                Stop the record
              </button>
            )}
            <button ref={contents} type="button" onClick={openBook} aria-haspopup="dialog" className={corner}>
              <svg {...iconProps}>
                <path d="M10 5.500C8 4 5.500 3.700 2.500 4v11c3-.3 5.500 0 7.500 1.500 2-1.500 4.500-1.800 7.500-1.500V4c-3-.3-5.500 0-7.500 1.500zM10 5.500v11" />
              </svg>
              Contents
            </button>
            <Link to={pathOf("resume")} className={`${corner} max-md:hidden`}>
              Résumé
            </Link>
            <button type="button" aria-pressed={!eyes} aria-label="See the whole room" title={eyes ? "See the whole room" : "Look with your own eyes"} onClick={() => setEyes(!eyes)} className={`${corner} w-11 justify-center px-0`}>
              <svg {...iconProps}>
                {eyes ? <path d="M10 2.800l7 3.800v7L10 17.400l-7-3.800v-7zM3 6.600l7 3.700 7-3.700M10 10.300v7" /> : <path d="M2.500 10S5.200 5 10 5s7.500 5 7.500 5-2.700 5-7.500 5-7.500-5-7.500-5zM10 12.200a2.200 2.200 0 100-4.400 2.200 2.200 0 000 4.400z" />}
              </svg>
            </button>
            <button type="button" aria-pressed={!muted} aria-label="Sound" title={muted ? "Turn sound on" : "Turn sound off"} onClick={toggleMute} className={`${corner} w-11 justify-center px-0`}>
              <svg {...iconProps}>
                <path d="M3.500 8v4h2.800L10 15.200V4.800L6.300 8z" />
                {muted ? <path d="M13.500 8l4 4M17.500 8l-4 4" /> : <path d="M13 7.500a3.600 3.600 0 010 5M15.200 5.200a6.800 6.800 0 010 9.600" />}
              </svg>
            </button>
          </div>
        </header>
      )}

      {state === "ready" && !place && (
        <div className="pointer-events-none absolute inset-x-4 bottom-6 flex justify-center">
          {near && (
            <button type="button" onClick={() => pick(near)} className="sheet tag-in pointer-events-auto h-12 px-5 text-[16px] font-medium md:hidden">
              {near === "record" && music ? "Stop the record" : HINTS[near][1]}
            </button>
          )}
          {!(near && window.innerWidth < 768) && !(moved && looked) && (
            <p className="hand text-center text-[26px] leading-8 text-[#fff3dc] [text-shadow:0_1px_3px_rgb(20_10_2/0.9),0_0_14px_rgb(20_10_2/0.7)]">
              {!looked && eyes ? (
                "Drag to look around"
              ) : (
                <>
                  <span className="max-md:hidden">Walk with W A S D, or click the floor</span>
                  <span className="md:hidden">Tap the floor to walk</span>
                </>
              )}
            </p>
          )}
        </div>
      )}

      <main id="main">
        {showing && paper && <Paper key={place} id={place} label={TITLES[place]} from={arrived.from} onClose={leave} skill={skill} onSkill={setSkill} onProject={(id) => navigate(projectPath(id))} />}

        {showing && card && (
          <section aria-label={TITLES[place]} className="absolute inset-x-3 bottom-4 mx-auto flex max-w-[480px] flex-col items-center gap-3 md:bottom-8">
            <div className="sheet lift w-full px-6 py-5" style={{ "--tilt": "2deg" }}>
              <p className="font-display text-[19px] leading-7">
                {place === "clock"
                  ? `The hands keep real time in Gwalior, where I live${time.live ? "" : `. You moved them to ${clockLabel(time.hour)}`}`
                  : "The sky outside keeps Gwalior time, and the fort on the hill is a nod to the city’s own"}
              </p>
              <TimeSlider time={time} className="mt-3" />
              {place === "clock" && (
                <button type="button" onClick={() => world.current.ring()} className="mt-3 h-10 text-[16px] font-medium underline decoration-(--rule) decoration-2 underline-offset-4 hover:text-(--red)">
                  Ring the alarm
                </button>
              )}
            </div>
            <PutBack onClose={leave}>{place === "clock" ? "Put it back" : "Close the window"}</PutBack>
          </section>
        )}

        {showing && place === "archery" && (
          <section aria-label="Archery">
            <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#fff6e0] shadow-[0_0_0_1px_rgb(0_0_0/0.4)]">
              <span className="absolute left-1/2 top-1/2 size-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#fff6e0]" />
            </div>
            {lastShot && (
              <p key={shots.length} className="shot-score hand pointer-events-none absolute left-1/2 top-[30%] text-[72px] leading-none text-[#fff6e0] [text-shadow:0_2px_14px_rgb(20_10_2/0.8)]">
                {lastShot.points === 10 ? "Bullseye" : lastShot.points || "Miss"}
              </p>
            )}
            <div className="sheet absolute left-3 top-[68px] px-4 pb-3 pt-2 md:left-5 md:top-5 md:px-5">
              <h2 className="font-display text-[20px] leading-8">Scorecard</h2>
              <ol aria-label="Shots" className="flex border-l border-(--rule)">
                {Array.from({ length: QUIVER }, (_, i) => (
                  <li key={i} className="hand flex size-9 items-center justify-center border-y border-r border-(--rule) text-[26px] leading-none text-(--red)">
                    {shots[i]?.points ?? ""}
                  </li>
                ))}
                <li aria-live="polite" className="hand flex h-9 min-w-12 items-center justify-center border-y border-r border-(--rule) bg-(--ink-warm)/6 px-2 text-[28px] leading-none">
                  <span className="sr-only">Total </span>
                  {total}
                </li>
              </ol>
              {best > 0 && <p className="figure mt-1.5 text-[14px] leading-5 text-(--ink-soft)">Your best is {best} of 50</p>}
            </div>
            <div className="pointer-events-none absolute inset-x-4 bottom-6 flex flex-col items-center gap-3">
              {!shots.length && (
                <p className="hand text-center text-[26px] leading-8 text-[#fff3dc] [text-shadow:0_1px_3px_rgb(20_10_2/0.9),0_0_14px_rgb(20_10_2/0.7)]">
                  <span className="max-md:hidden">Hold the mouse to draw, let go to shoot</span>
                  <span className="md:hidden">Hold and drag to aim, let go to shoot</span>
                </p>
              )}
              <div className="pointer-events-auto flex gap-2">
                {finished && (
                  <button
                    type="button"
                    onClick={(e) => {
                      world.current.newRound();
                      setShots([]);
                      e.currentTarget.blur();
                    }}
                    className="sheet h-11 px-5 text-[15px] font-medium hover:text-(--red)"
                  >
                    Shoot again
                  </button>
                )}
                <PutBack onClose={leave}>Put the bow down</PutBack>
              </div>
            </div>
          </section>
        )}
      </main>

      {book && (
        <Notebook
          plan={plan}
          me={book}
          place={place}
          eyes={eyes}
          muted={muted}
          onGo={(id) => {
            setBook(null);
            setMoved(true);
            if (id) navigate(pathOf(id));
          }}
          onEyes={() => {
            setEyes(!eyes);
            setBook(null);
          }}
          onMute={toggleMute}
          onClose={() => setBook(null)}
        />
      )}
    </div>
  );
}
