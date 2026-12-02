// The colours a task on Tasks can wear: the same palette as the Quests
// lists (components/camp/ColorPick.jsx STEP_COLORS, 0088), kept here as
// plain data so it can be tested.
export const TASK_HEX = {
  red: "#d64541",
  orange: "#f26a1b",
  yellow: "#e2a72e",
  green: "#3d9a5b",
  teal: "#23948c",
  blue: "#3b6fd8",
  purple: "#8a55c9",
  slate: "#5d6470",
};

// The colour a task wears: its own, or (`inherited`, { color }) the one its
// column or the task it's under has. "none" keeps it plain even there.
export function tintOf(own, inherited) {
  const key = own === "none" ? null : own || inherited?.color || null;
  const hex = key ? TASK_HEX[key] : null;
  return hex ? { className: " is-tinted", style: { "--tint": hex } } : { className: "", style: undefined };
}
