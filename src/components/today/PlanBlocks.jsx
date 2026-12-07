import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronDown, NotebookPen } from "lucide-react";
import { colorOf } from "../../lib/schedule";
import { fmtTime, fmtTimeRange } from "../../lib/planDates";
import { planForToday, applyOverrides, blocksOf } from "../../lib/todayPlan";
import LoadError from "../ui/LoadError";
import { usePlanTicks } from "./usePlanTicks";

// Your plan for today, right under your minutes (Aaron, 2026-11-02): "all
// daily blocks visible, with just the blocks ahead of me expanded to see all
// the tasks."
//
// The block you're in now is marked and open, and so is each one ahead,
// with what you'll do in it: the tasks you planned into it on the day page,
// and what you picked for today on a quest's page when the block is tied
// to that quest or camp (src/lib/todayPlan.js decides which block takes
// what). A note you picked there with tasks under it is a small heading
// over them. Each row is one line: when it starts, its name, and how many
// things in it are still to do.
//
// Blocks behind you fold into one line in the card's corner ("Up and
// grind, Exercise done"), so the card starts at now (Clean slate,
// 2026-11-23). A tap on that line brings them back, each with how much of
// it got done, and a tap on one opens it to tick something you finished
// late.
//
// A tick saves straight away and shows before it's saved, and it holds until
// the card has read it back, so a reload already on its way (another card's
// change, the phone coming back) can't clear the box. Done things stay
// where they were, struck through, so nothing jumps out from under your
// thumb. What fits no block waits at the foot under "Not in a block", so
// nothing on today is hidden: planned tasks with no time, then each quest's,
// with a way into that quest.
//
// The card loads its own tasks, so Today opens as fast as it did; while
// they come, or if they don't, the blocks still show from the day's plan.
// Changing a block still happens on the day page, one tap away.
//
// Each of today's blocks has its own round box, to mark the block itself
// done (Aaron, 2026-12-07). A block that's over and wasn't marked leaves
// the card for the foot of Today ("Not marked off", UnmarkedBlocks below),
// where it waits for its tick; marked ones fold into the corner line.
//
// `tomorrow` shows the next day's plan the same way (Aaron, 2026-11-28:
// "swipe right to see tomorrow's plan"): every block is still ahead, so
// all of them are open with what's in them.
export default function PlanBlocks({ userId, date, chunks, tomorrow = false, onToggleBlock = null }) {
  const clock = useNowMinutes();
  const now = tomorrow ? -1 : clock;
  const [openPast, setOpenPast] = useState(() => new Set());
  const [showPast, setShowPast] = useState(false);

  // Loading, reloading and ticking live in usePlanTicks, which the evening's
  // "What got done" shares, so a tick behaves the same in both places.
  const { data, error, reload, overrides, toggle } = usePlanTicks(userId, date);

  const shown = useMemo(() => applyOverrides(data, overrides), [data, overrides]);
  const plan = useMemo(
    () => planForToday({ chunks: chunks ?? [], tasks: shown.data?.tasks ?? [], questWork: shown.data?.work ?? null, nowMin: now, date }),
    [chunks, shown, now, date]
  );

  const flipPast = (id) =>
    setOpenPast((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // Today hasn't answered yet: nothing to show, rather than "nothing planned".
  if (chunks === undefined) return null;

  const { blocks, loose } = plan;
  const looseCount = loose.planned.length + loose.quests.length;
  const blocksMissing = chunks === null;
  // With blocks to mark, one that's over and unmarked waits at the foot of
  // Today instead; only the marked ones fold into the corner.
  const marking = Boolean(onToggleBlock);
  const unmarked = marking ? blocks.filter((b) => b.state === "past" && !b.done_at) : [];
  const onCard = marking ? blocks.filter((b) => !(b.state === "past" && !b.done_at)) : blocks;
  const past = onCard.filter((b) => b.state === "past");
  // With nothing now or ahead, the day's blocks are all there is to show.
  const allPast = past.length === onCard.length;
  const listed = showPast || allPast ? onCard : onCard.filter((b) => b.state !== "past");

  return (
    <div className="card plan-blocks">
      <div className="plan-blocks__head">
        <span className="card-title">{tomorrow ? "Tomorrow's plan" : "Today's plan"}</span>
        {!blocksMissing && past.length > 0 && !allPast && (
          <button type="button" className="plan-blocks__earlier" aria-expanded={showPast} onClick={() => setShowPast((v) => !v)}>
            <span className="truncate">{past.map((b) => b.title || "Untitled block").join(", ")} done</span>
            <ChevronDown size={14} className={"plan-blocks__chev" + (showPast ? " is-open" : "")} />
          </button>
        )}
      </div>

      {error && <LoadError what={tomorrow ? "tomorrow's tasks" : "today's tasks"} error={error} onRetry={reload} stale={Boolean(data)} className="plan-blocks__error" />}

      {blocksMissing ? (
        <p className="card-note plan-blocks__note">
          Couldn't load {tomorrow ? "tomorrow's" : "today's"} blocks. They'll be back when Today reloads.
        </p>
      ) : (
        blocks.length > 0 && onCard.length === 0 ? (
          <p className="card-note plan-blocks__note">Every block is behind you. The ones not marked off wait at the bottom of Today.</p>
        ) : blocks.length === 0 && looseCount === 0 && <p className="card-note plan-blocks__note">{tomorrow ? "Nothing planned for tomorrow yet." : "Nothing planned for today yet."}</p>
      )}

      {!blocksMissing && listed.length > 0 && (
        <ol className="plan-blocks__list">
          {listed.map((b) => (
            <Block key={b.id} block={b} open={b.state !== "past" || openPast.has(b.id)} onFlip={() => flipPast(b.id)} onToggle={toggle} onToggleBlock={onToggleBlock} />
          ))}
        </ol>
      )}

      {!blocksMissing && looseCount > 0 && <Loose loose={loose} date={date} onToggle={toggle} />}

      <Link to={`/plan/day/${date}`} className="plan-blocks__open">
        {blocks.length > 0 ? "Open schedule" : tomorrow ? "Plan tomorrow" : "Plan the day"}
        <ArrowRight size={14} />
      </Link>
    </div>
  );
}

// One block: its time and name, and what's in it when it's open. A block
// behind you opens and closes with a tap on its line.
function Block({ block: b, open, onFlip, onToggle, onToggleBlock }) {
  const past = b.state === "past";
  const blockDone = Boolean(b.done_at);
  const isNow = b.state === "now";
  const canFlip = past && b.items.length > 0;
  const left = b.total - b.done;
  const head = (
    <>
      <span className="plan-blocks__time mono" title={fmtTimeRange(b.start_time, b.end_time)}>
        {shortTime(b.start_time)}
      </span>
      <span className="plan-blocks__title">
        <span className="dot" style={{ background: b.color ? colorOf(b.color).hex : "var(--line-strong)" }} />
        <span className="truncate">{b.title || "Untitled block"}</span>
      </span>
      <span className="plan-blocks__aside">
        {isNow && <span className="plan-blocks__now">Now</span>}
        {past && b.total > 0 && <span className="plan-blocks__count">{b.done} of {b.total} done</span>}
        {!past && b.total > 0 && <span className="plan-blocks__count">{left > 0 ? `${left} to do` : "All done"}</span>}
        {canFlip && <ChevronDown size={14} className={"plan-blocks__chev" + (open ? " is-open" : "")} />}
      </span>
    </>
  );
  const rowClass = "plan-blocks__row" + (isNow ? " is-now" : "") + (past ? " is-past" : "") + (blockDone ? " is-block-done" : "");
  const box = onToggleBlock && <BlockBox block={b} onToggleBlock={onToggleBlock} />;
  const showItems = open && b.items.length > 0;

  return (
    <li className={"plan-block" + (isNow ? " plan-block--now" : "") + (showItems ? " has-items" : "")}>
      {box ? (
        <div className="plan-blocks__boxed">
          {box}
          {canFlip ? (
            <button type="button" className={rowClass + " plan-blocks__row--tap"} aria-expanded={open} onClick={onFlip}>
              {head}
            </button>
          ) : (
            <div className={rowClass}>{head}</div>
          )}
        </div>
      ) : canFlip ? (
        <button type="button" className={rowClass + " plan-blocks__row--tap"} aria-expanded={open} onClick={onFlip}>
          {head}
        </button>
      ) : (
        <div className={rowClass}>{head}</div>
      )}
      {showItems && <Items items={b.items} onToggle={onToggle} />}
    </li>
  );
}

// The round box that marks a whole block done.
function BlockBox({ block: b, onToggleBlock }) {
  const name = b.title || "Untitled block";
  return (
    <label className="plan-item__check plan-blocks__box" data-haptic-skip="">
      <input type="checkbox" checked={Boolean(b.done_at)} onChange={() => onToggleBlock(b)} aria-label={b.done_at ? `Mark “${name}” not done` : `Mark “${name}” done`} />
    </label>
  );
}

// Today's blocks that are over and weren't marked off, at the foot of Today
// (Aaron, 2026-12-07). Each waits here with its box until it's ticked, then
// joins the done ones on the plan card. Nothing shows when there are none.
export function UnmarkedBlocks({ chunks, onToggleBlock }) {
  const now = useNowMinutes();
  if (!chunks?.length) return null;
  const left = blocksOf(chunks, now).filter((b) => b.state === "past" && !b.done_at);
  if (left.length === 0) return null;
  return (
    <div className="card plan-blocks plan-unmarked">
      <div className="plan-blocks__head">
        <span className="card-title">Not marked off</span>
        <span className="plan-unmarked__count mono">{left.length}</span>
      </div>
      <ol className="plan-blocks__list">
        {left.map((b) => (
          <li key={b.id} className="plan-block">
            <div className="plan-blocks__boxed">
              <BlockBox block={b} onToggleBlock={onToggleBlock} />
              <div className="plan-blocks__row is-past">
                <span className="plan-blocks__time mono" title={fmtTimeRange(b.start_time, b.end_time)}>
                  {shortTime(b.start_time)}
                </span>
                <span className="plan-blocks__title">
                  <span className="dot" style={{ background: b.color ? colorOf(b.color).hex : "var(--line-strong)" }} />
                  <span className="truncate">{b.title || "Untitled block"}</span>
                </span>
                <span />
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

// What's not tied to any block: tasks planned with no time, then each
// quest's, under its name (a way into that quest's page; a lesson's work
// is kept on its mountain, and that id opens the lesson's page).
function Loose({ loose, date, onToggle }) {
  const many = loose.quests.length > 1;
  return (
    <div className="plan-blocks__loose">
      <div className="eyebrow plan-blocks__loose-head">Not in a block</div>
      {loose.planned.length > 0 && <Items items={loose.planned} onToggle={onToggle} />}
      {loose.quests.map((g) => (
        <div key={g.questId ?? "none"} className="plan-blocks__group">
          {g.questId ? (
            <Link to={`/tasks/${g.questId}`} className="plan-blocks__group-title">
              <span className="truncate">{g.title}</span>
              <ArrowRight size={13} />
            </Link>
          ) : (
            <span className="plan-blocks__group-title">{g.title}</span>
          )}
          <Items items={g.items} hideFrom={g.title} onToggle={onToggle} />
        </div>
      ))}
      {loose.quests.length > 0 && (
        <p className="plan-blocks__hint">
          {many ? "Tie a block to one of these quests on the " : "Tie a block to this quest on the "}
          <Link to={`/plan/day/${date}`}>schedule</Link>
          {many ? " and its tasks show inside it." : " and these show inside it."}
        </p>
      )}
    </div>
  );
}

function Items({ items, onToggle, hideFrom = null, sub = false }) {
  return (
    <ul className={sub ? "plan-item__subs" : "plan-blocks__items"}>
      {items.map((item) => (
        <Item key={`${item.kind}:${item.id}`} item={item} hideFrom={hideFrom} onToggle={onToggle} />
      ))}
    </ul>
  );
}

// A thing to do: a box to tick, its words, where it's from on Quests, and
// what's under it. A note from Quests with tasks under it is a small label
// over them instead, with no box: the note isn't something to do, they are.
function Item({ item, onToggle, hideFrom }) {
  const from = item.from && item.from !== hideFrom ? item.from : null;
  if (item.heading) {
    return (
      <li className="plan-item plan-item--heading">
        <div className="plan-item__row">
          {/* The pen sits where a box would, as on Quests. */}
          <span className="plan-item__pen" aria-hidden="true">
            <NotebookPen size={13} />
          </span>
          <div className="plan-item__main">
            <span className="plan-item__label">{item.title}</span>
            {from && <span className="plan-item__from">{from}</span>}
          </div>
        </div>
        {item.subs.length > 0 && <Items items={item.subs} onToggle={onToggle} sub />}
      </li>
    );
  }
  return (
    <li className={"plan-item" + (item.done ? " is-done" : "")}>
      <div className="plan-item__row">
        {/* The tick plays its own feel (a firmer one for done), so the
            plain tap every label gets is skipped here. */}
        <label className="plan-item__check" data-haptic-skip="">
          <input
            type="checkbox"
            checked={item.done}
            onChange={() => onToggle(item)}
            aria-label={item.done ? `Mark “${item.title}” not done` : `Mark “${item.title}” done`}
          />
        </label>
        <div className="plan-item__main">
          <span className="plan-item__title">{item.title}</span>
          {from && <span className="plan-item__from">{from}</span>}
        </div>
      </div>
      {item.subs.length > 0 && <Items items={item.subs} onToggle={onToggle} sub />}
    </li>
  );
}

// "5:50a", "12:45p": when a block starts, short enough for one mono column.
function shortTime(t) {
  const full = fmtTime(t);
  return full.slice(0, -3) + (full.endsWith("PM") ? "p" : "a");
}

// Minutes since midnight, kept current so "Now" moves with the clock.
function useNowMinutes() {
  const read = () => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  };
  const [now, setNow] = useState(read);
  useEffect(() => {
    const id = setInterval(() => setNow(read()), 30000);
    return () => clearInterval(id);
  }, []);
  return now;
}
