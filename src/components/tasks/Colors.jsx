import { Check } from "lucide-react";
import { STEP_COLORS } from "../camp/ColorPick";
import { TASK_HEX as HEX } from "../../lib/taskColors";

export { tintOf } from "../../lib/taskColors";

// A row of swatches, the same colours the Quests lists had (0088). With
// `inherited` ({ color, from }) the first is "Same as its column" (or
// task), then "No color" (stored as "none") for one that should stay plain
// there; without it, "No color" takes the colour off. Tapping the one it
// has takes it off too.
export default function Colors({ value, inherited = null, onChange, label = "Color" }) {
  const from = inherited && HEX[inherited.color] ? inherited : null;
  const own = !from && value === "none" ? null : value || null;
  const same = from ? STEP_COLORS.find((c) => c.key === from.color) : null;
  const plainOn = from ? own === "none" : !own;
  return (
    <div className="tk-colors" role="radiogroup" aria-label={label}>
      {from && (
        <button
          type="button"
          role="radio"
          aria-checked={!own}
          className={"tk-swatch tk-swatch--same" + (!own ? " is-on" : "")}
          style={{ "--swatch": same.hex }}
          title={`Same as its ${from.from}`}
          aria-label={`Same as its ${from.from}`}
          onClick={() => onChange(null)}
        >
          {!own && <Check size={13} strokeWidth={3} aria-hidden="true" />}
        </button>
      )}
      <button
        type="button"
        role="radio"
        aria-checked={plainOn}
        className={"tk-swatch tk-swatch--none" + (plainOn ? " is-on" : "")}
        title="No color"
        aria-label="No color"
        onClick={() => onChange(from ? (own === "none" ? null : "none") : null)}
      />
      {STEP_COLORS.map((c) => (
        <button
          key={c.key}
          type="button"
          role="radio"
          aria-checked={own === c.key}
          className={"tk-swatch" + (own === c.key ? " is-on" : "")}
          style={{ "--swatch": c.hex }}
          title={c.label}
          aria-label={c.label}
          onClick={() => onChange(own === c.key ? null : c.key)}
        >
          {own === c.key && <Check size={13} strokeWidth={3} aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}
