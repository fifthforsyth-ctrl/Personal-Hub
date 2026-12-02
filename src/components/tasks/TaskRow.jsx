import { useEffect, useRef, useState } from "react";
import { Check, ClipboardPlus, GripVertical, StickyNote } from "lucide-react";
import { beginDrag } from "../../lib/taskDrag";
import Colors, { tintOf } from "./Colors";

// One task (or note) on a column or the clipboard: a circle to tick it, its
// words, and at the row's end a handle to carry it (onto another task, it
// goes under it).
// Sub-steps sit under it and travel with it. On a column (not the clipboard
// itself) an open one also has a button, just before the handle, to send it
// to the clipboard (onClip).
//
// Tapping the words opens it (Aaron, 2026-12-02: "let me do all the same
// thing to any list of tasks as I was able to before: colors, subtasks,
// notes"): change its words (emptied, it goes), give it a colour, write
// notes, add sub-tasks under it, or make it a note line and back. It wears
// its own colour, or the one of its column or the task it's under
// (`inherited`, { color, from }); its notes show under its words, closed.
export default function TaskRow({ step, subs = [], depth = 0, onTick, onText, onDrop, onClip, onEdit, onAddSub, childrenOf, inherited = null }) {
  const [editing, setEditing] = useState(false);
  const note = step.kind === "note";
  const done = Boolean(step.done_on);
  const kids = childrenOf ? childrenOf(step.id) : subs;
  const tint = tintOf(step.color, inherited);
  const passOn = step.color ? { color: step.color, from: "task" } : inherited;

  return (
    <li
      className={"tk-row" + (done ? " is-done" : "") + (note ? " is-note" : "") + (depth ? " is-sub" : "") + (editing ? " is-open" : "") + tint.className}
      style={tint.style}
      data-step={step.id}
      {...(depth ? {} : { "data-row": step.id })}
    >
      <div className="tk-row__line">
        {note ? (
          <span className="tk-dot" aria-hidden="true" />
        ) : (
          <button type="button" className={"tk-tick" + (done ? " is-on" : "")} aria-label={done ? `Not done: ${step.text}` : `Done: ${step.text}`} aria-pressed={done} onClick={() => onTick(step)}>
            {done && <Check size={14} strokeWidth={3} aria-hidden="true" />}
          </button>
        )}
        {editing ? (
          <EditText text={step.text} onDone={(t) => { if (!t) setEditing(false); if (t !== step.text) onText(step, t); }} onClose={() => setEditing(false)} />
        ) : (
          <button type="button" className="tk-text" onClick={() => setEditing(true)} aria-expanded={false}>
            <span className="tk-text__words">{step.text}</span>
            {step.note && (
              <small className="tk-text__note">
                <StickyNote size={11} aria-hidden="true" />
                <span>{step.note}</span>
              </small>
            )}
          </button>
        )}
        {onClip && !done && !editing && (
          <button type="button" className="tk-toclip" aria-label={`To the clipboard: ${step.text}`} title="To the clipboard" onClick={() => onClip(step)}>
            <ClipboardPlus size={15} aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          className="tk-grip"
          aria-label={`Move “${step.text}”`}
          onPointerDown={(e) => beginDrag(e, { ids: [step.id], label: step.text, onDrop: (to) => onDrop(step, to) })}
        >
          <GripVertical size={16} aria-hidden="true" />
        </button>
      </div>
      {editing && <More step={step} note={note} inherited={inherited} onEdit={onEdit} onAddSub={onAddSub} onText={onText} onClose={() => setEditing(false)} />}
      {kids.length > 0 && (
        <ul className="tk-subs">
          {kids.map((k) => (
            <TaskRow key={k.id} step={k} depth={depth + 1} onTick={onTick} onText={onText} onDrop={onDrop} onEdit={onEdit} onAddSub={onAddSub} inherited={passOn} onClip={onClip} childrenOf={childrenOf} />
          ))}
        </ul>
      )}
    </li>
  );
}

// What an open task can do, under its words: its colour, its notes, a line
// for sub-tasks, note or task, delete, and Done to close it.
function More({ step, note, inherited, onEdit, onAddSub, onText, onClose }) {
  const [text, setText] = useState(step.note ?? "");
  const ref = useRef(null);
  useEffect(() => setText(step.note ?? ""), [step.id, step.note]);
  useEffect(() => grow(ref.current), [text]);
  const saveNote = () => {
    const n = text.trim() || null;
    if (n !== (step.note ?? null)) onEdit?.(step, { note: n });
  };
  return (
    <div className="tk-more">
      {onEdit && (
        <div className="tk-more__field">
          <span className="tk-more__label">Color</span>
          <Colors value={step.color ?? null} inherited={inherited} onChange={(color) => onEdit(step, { color })} />
        </div>
      )}
      {onEdit && (
        <label className="tk-more__field">
          <span className="tk-more__label">Notes</span>
          <textarea
            ref={ref}
            className="tk-more__notes"
            rows={2}
            value={text}
            maxLength={4000}
            placeholder="What you found, what's left, links…"
            onChange={(e) => setText(e.target.value)}
            onBlur={saveNote}
          />
        </label>
      )}
      {onAddSub && (
        <div className="tk-more__field">
          <span className="tk-more__label">Sub-tasks</span>
          <AddTask placeholder="Add a sub-task" onAdd={(texts) => onAddSub(step, texts)} />
        </div>
      )}
      <div className="tk-more__tools">
        {onEdit && (
          <button type="button" className="btn-link" onClick={() => onEdit(step, note ? { kind: "task" } : { kind: "note", done_on: null, urgency: null, working_since: null })}>
            {note ? "Make it a task" : "Make it a note"}
          </button>
        )}
        <button type="button" className="btn-link" onClick={() => onText(step, "")}>
          Delete
        </button>
        <span className="spacer" />
        <button type="button" className="btn btn--sm btn--accent tk-more__done" onClick={() => { saveNote(); onClose(); }}>
          Done
        </button>
      </div>
    </div>
  );
}

function grow(el) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
}

function EditText({ text, onDone, onClose }) {
  const [value, setValue] = useState(text);
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, []);
  return (
    <textarea
      ref={ref}
      className="tk-edit"
      value={value}
      rows={1}
      aria-label="Task"
      onChange={(e) => {
        setValue(e.target.value);
        e.target.style.height = "auto";
        e.target.style.height = `${e.target.scrollHeight}px`;
      }}
      onBlur={() => onDone(value.trim())}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          e.currentTarget.blur();
        }
        if (e.key === "Escape") {
          setValue(text);
          onDone(text);
          onClose?.();
        }
      }}
    />
  );
}

// A line to type new tasks into: Enter adds it; several lines pasted at
// once become several tasks.
export function AddTask({ placeholder = "Add a task", onAdd }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit() {
    const texts = value
      .split(/\r?\n/)
      .map((t) => t.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim())
      .filter(Boolean)
      .map((t) => t.slice(0, 2000));
    if (!texts.length || busy) return;
    setBusy(true);
    const ok = await onAdd(texts);
    setBusy(false);
    if (ok !== false) setValue("");
  }
  return (
    <form
      className="tk-add"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <textarea
        className="tk-add__input"
        value={value}
        rows={1}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
      />
    </form>
  );
}
