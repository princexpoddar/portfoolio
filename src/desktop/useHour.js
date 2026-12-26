import { useEffect, useMemo, useState } from "react";
import { ZONE, hourIn } from "./daylight";

// The hour shown: Gwalior's own time, unless the visitor has moved the slider.
export function useHour() {
  const [now, setNow] = useState(() => hourIn(ZONE));
  const [chosen, setChosen] = useState(null);
  useEffect(() => {
    const id = setInterval(() => setNow(hourIn(ZONE)), 20000);
    return () => clearInterval(id);
  }, []);
  return useMemo(() => ({ hour: chosen ?? now, live: chosen === null, choose: setChosen, reset: () => setChosen(null) }), [now, chosen]);
}
