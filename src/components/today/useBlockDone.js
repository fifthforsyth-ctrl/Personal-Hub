import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { setChunkDone } from "../../lib/api";
import { haptic } from "../../lib/haptics";
import { useToast } from "../ui/Feedback";
import { announceChange } from "./announce";

// Marking a block of today's plan done (Aaron, 2026-12-07: "allow me to mark
// off each block like a checkbox when I'm done with it. If I don't mark it
// off there it appears at the bottom of the Today page").
//
// Today's plan card and the "Not marked off" card at the foot of Today both
// tick through this, so a block ticked in one leaves the other at once. A
// tick shows before it's saved and holds until Today has read it back; one
// that doesn't save goes back, with a toast.
//
//   const { chunks, toggleBlock } = useBlockDone(loadedChunks);
//
//   chunks       the day's blocks with your ticks laid over them
//   toggleBlock  (block) => mark it done, or not done
export function useBlockDone(loaded) {
  const toast = useToast();
  const [held, setHeld] = useState(() => new Map());
  const saving = useRef(new Set());

  // Once a load shows the block the way it was ticked, let the tick go.
  useEffect(() => {
    if (!loaded || held.size === 0) return;
    const next = new Map(held);
    for (const c of loaded) {
      if (next.has(c.id) && Boolean(c.done_at) === next.get(c.id) && !saving.current.has(c.id)) next.delete(c.id);
    }
    if (next.size !== held.size) setHeld(next);
  }, [loaded, held]);

  const chunks = useMemo(() => {
    if (!loaded || held.size === 0) return loaded;
    return loaded.map((c) => (held.has(c.id) ? { ...c, done_at: held.get(c.id) ? c.done_at ?? new Date().toISOString() : null } : c));
  }, [loaded, held]);

  const toggleBlock = useCallback(
    async (block) => {
      if (saving.current.has(block.id)) return;
      saving.current.add(block.id);
      const done = !block.done_at;
      haptic(done ? "success" : "tap");
      setHeld((m) => new Map(m).set(block.id, done));
      try {
        await setChunkDone(block.id, done);
        announceChange();
      } catch (err) {
        setHeld((m) => {
          const next = new Map(m);
          next.delete(block.id);
          return next;
        });
        toast.error(err, "Couldn't mark that block. Try again.");
      } finally {
        saving.current.delete(block.id);
      }
    },
    [toast]
  );

  return { chunks, toggleBlock };
}
