import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { DESKTOP } from "./desktop/apps";
import { skyAt } from "./desktop/daylight";
import { useHour } from "./desktop/useHour";

const Room = lazy(() => import("./room/Room"));
const Desktop = lazy(() => import("./desktop/Desktop"));

const atDesk = (path) => path === DESKTOP || path.startsWith(`${DESKTOP}/`);

// The room, and the computer inside it. A link straight to a desktop page skips the room;
// from the room, the desktop appears once the camera has reached the screen.
export default function Site() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const desk = atDesk(pathname);
  const [room, setRoom] = useState(!desk);
  const [fromDesk] = useState(desk);
  const [seated, setSeated] = useState(desk);
  if (!desk && !room) setRoom(true);
  if (!desk && seated) setSeated(false);

  const time = useHour();
  const sky = useMemo(() => skyAt(time.hour), [time.hour]);
  useEffect(() => {
    document.documentElement.toggleAttribute("data-night", sky.dark);
    return () => document.documentElement.removeAttribute("data-night");
  }, [sky.dark]);

  const leave = useCallback(() => navigate("/"), [navigate]);
  const sit = useCallback(() => setSeated(true), []);
  useEffect(() => {
    if (!desk) return undefined;
    const onKey = (e) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (document.querySelector('dialog[open], [data-window] [aria-expanded="true"]')) return;
      leave();
    };
    // Before React closes the menu or search that Escape was meant for.
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [desk, leave]);

  return (
    <>
      {room && (
        <Suspense fallback={<div className="fixed inset-0" style={{ background: `linear-gradient(${sky.top}, ${sky.low})` }} />}>
          <Room time={time} sky={sky} fromDesk={fromDesk} onSeated={sit} away={desk && seated} />
        </Suspense>
      )}
      {desk && seated && (
        <Suspense fallback={null}>
          <div className={room ? "wake fixed inset-0 z-10 overflow-y-auto" : undefined}>
            <Desktop time={time} sky={sky} onLeave={leave} />
          </div>
        </Suspense>
      )}
    </>
  );
}
