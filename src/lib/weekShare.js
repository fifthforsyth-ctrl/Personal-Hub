import { SLOT, layoutDay, gridRange, plannedMinutes, fmtHours, hourLabel, shortTime, colorOf, tint } from "./schedule.js";
import { parseDateStr, fmtWeekHeading } from "./planDates.js";
import { wrapText } from "./quoteShare.js";

// "Share week": the week's schedule drawn as one picture and put on the
// clipboard, so it pastes straight into a text. Seven days side by side on
// one clock, every block with its name and time, in the Week tab's look
// (white card on the warm page, ink and the block colours, orange for today).
//
// Where everything goes is pure and tested; drawing needs a browser.

export const IMG_W = 1600;
const M = 48; // page margin
const HEAD_H = 150; // title and summary above the card
const PAD = 24; // inside the card
const GUTTER = 74; // hour labels
const GAP = 8; // between days
const DAY_HEAD = 96;
const SLOT_H = 34; // thirty minutes
const FOOT = 40;

const DOW = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

// "week-2026-11-29.png"
export function weekFileName(days) {
  return `week-${days[0]}.png`;
}

// Where every day, hour line and block sits in the picture.
export function layoutWeekImage(days, byDay, { today = null, thisYear = null } = {}) {
  const all = days.flatMap((d) => byDay.get(d) ?? []);
  const range = gridRange(all);
  const rows = Math.max(1, (range.end - range.start) / SLOT);
  const card = { x: M, y: M + HEAD_H, w: IMG_W - M * 2, h: PAD * 2 + DAY_HEAD + rows * SLOT_H };
  const gridX = card.x + PAD + GUTTER;
  const gridY = card.y + PAD + DAY_HEAD;
  const colW = (card.w - PAD * 2 - GUTTER - GAP * 6) / 7;
  const y = (m) => gridY + ((m - range.start) / SLOT) * SLOT_H;

  const cols = days.map((d, i) => {
    const chunks = byDay.get(d) ?? [];
    const dt = parseDateStr(d);
    return {
      date: d,
      x: gridX + i * (colW + GAP),
      w: colW,
      dow: DOW[dt.getDay()],
      num: String(dt.getDate()),
      sum: chunks.length ? `${fmtHours(plannedMinutes(chunks))} planned` : "Open",
      today: d === today,
    };
  });

  const blocks = [];
  cols.forEach((col) => {
    for (const { chunk, start, end, col: c, cols: n } of layoutDay(byDay.get(col.date) ?? [])) {
      const top = Math.max(gridY, y(start));
      const bottom = Math.min(y(range.end), y(end));
      const w = (col.w - (n - 1) * 3) / n;
      blocks.push({
        chunk,
        x: col.x + c * (w + 3),
        y: top + 1,
        w,
        h: Math.max(6, bottom - top - 2),
        time: `${shortTime(start)}–${shortTime(end % (24 * 60))}`,
        color: colorOf(chunk.color),
        narrow: n > 1,
      });
    }
  });

  const hours = [];
  for (let m = range.start; m <= range.end; m += 60) hours.push({ y: y(m), label: hourLabel(m), last: m === range.end });

  const total = days.reduce((s, d) => s + plannedMinutes(byDay.get(d) ?? []), 0);
  return {
    width: IMG_W,
    height: card.y + card.h + FOOT + M / 2,
    title: fmtWeekHeading(days[0], thisYear),
    summary: total ? `${fmtHours(total)} planned · ${all.length} ${all.length === 1 ? "block" : "blocks"}` : "Nothing planned yet",
    card,
    grid: { x: gridX, y: gridY, w: card.w - PAD * 2 - GUTTER, h: rows * SLOT_H, slotH: SLOT_H },
    range,
    cols,
    blocks,
    hours,
  };
}

// --- Browser only from here down ---------------------------------------

const SANS = 'Geist, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const MONO = '"Geist Mono", ui-monospace, Menlo, monospace';

async function fontsReady() {
  if (typeof document === "undefined" || !document.fonts) return;
  try {
    await Promise.all([document.fonts.load(`700 52px Geist`), document.fonts.load(`600 19px Geist`), document.fonts.load(`400 16px "Geist Mono"`)]);
  } catch {
    // The fallbacks look fine.
  }
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// A line cut to fit, with an ellipsis.
function fit(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > maxW) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

// Draws the week and gives back a PNG blob.
export async function renderWeekImage(days, byDay, opts = {}) {
  await fontsReady();
  const L = layoutWeekImage(days, byDay, opts);
  const scale = 1;
  const canvas = document.createElement("canvas");
  canvas.width = L.width * scale;
  canvas.height = L.height * scale;
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  ctx.textBaseline = "alphabetic";

  // The page.
  ctx.fillStyle = "#f3f2ef";
  ctx.fillRect(0, 0, L.width, L.height);

  // Title: a small orange rule, the week, what's planned.
  ctx.fillStyle = "#f26a1b";
  ctx.fillRect(M, M + 4, 44, 5);
  ctx.fillStyle = "#85827c";
  ctx.font = `600 20px ${MONO}`;
  ctx.fillText("MY WEEK", M + 58, M + 13);
  ctx.fillStyle = "#121212";
  ctx.font = `700 60px ${SANS}`;
  ctx.fillText(L.title, M, M + 84);
  ctx.fillStyle = "#6b6964";
  ctx.font = `500 24px ${SANS}`;
  ctx.fillText(L.summary, M, M + 124);

  // The white card.
  const c = L.card;
  ctx.save();
  ctx.shadowColor = "rgba(20, 18, 14, 0.07)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, c.x, c.y, c.w, c.h, 28);
  ctx.fill();
  ctx.restore();

  // Day heads.
  for (const col of L.cols) {
    const hx = col.x + 4;
    const hy = c.y + PAD;
    if (col.today) {
      ctx.fillStyle = "rgba(242, 106, 27, 0.1)";
      roundRect(ctx, col.x, hy - 6, col.w, DAY_HEAD - 12, 14);
      ctx.fill();
    }
    ctx.fillStyle = col.today ? "#b8470a" : "#85827c";
    ctx.font = `600 16px ${MONO}`;
    ctx.fillText(col.dow, hx + 8, hy + 18);
    ctx.fillStyle = col.today ? "#b8470a" : "#121212";
    ctx.font = `700 34px ${SANS}`;
    ctx.fillText(col.num, hx + 8, hy + 54);
    ctx.fillStyle = "#6b6964";
    ctx.font = `500 15px ${SANS}`;
    ctx.fillText(fit(ctx, col.sum, col.w - 16), hx + 8, hy + 76);
  }

  // Hour lines across the week, faint half hours between.
  const g = L.grid;
  for (let i = 0; i <= g.h / g.slotH; i++) {
    const ly = Math.round(g.y + i * g.slotH) + 0.5;
    ctx.strokeStyle = i % 2 === 0 ? "#e8e6e1" : "#f3f2ef";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(g.x, ly);
    ctx.lineTo(g.x + g.w, ly);
    ctx.stroke();
  }
  ctx.fillStyle = "#85827c";
  ctx.font = `500 15px ${MONO}`;
  ctx.textAlign = "right";
  for (const h of L.hours) {
    if (h.last) continue;
    ctx.fillText(h.label, g.x - 12, h.y + 6);
  }
  ctx.textAlign = "left";

  // Today's column, a faint orange wash under its blocks.
  for (const col of L.cols) {
    if (!col.today) continue;
    ctx.fillStyle = "rgba(242, 106, 27, 0.045)";
    ctx.fillRect(col.x, g.y, col.w, g.h);
  }

  // The blocks: a soft wash of their colour with a solid edge (ink is solid
  // with white words), the name, and the time when there's room.
  for (const b of L.blocks) {
    const ink = b.color.key === "ink";
    const plain = b.color.key === "plain";
    ctx.fillStyle = ink ? b.color.hex : tint(b.color.hex, plain ? 0.2 : 0.18);
    roundRect(ctx, b.x, b.y, b.w, b.h, 7);
    ctx.fill();
    ctx.save();
    roundRect(ctx, b.x, b.y, b.w, b.h, 7);
    ctx.clip();
    if (!ink) {
      ctx.fillStyle = b.color.hex;
      ctx.fillRect(b.x, b.y, 4, b.h);
    }

    const tx = b.x + (ink ? 9 : 11);
    const tw = b.w - (ink ? 16 : 18);
    const size = b.narrow ? 15 : 18;
    const lh = Math.round(size * 1.2);
    const timeH = b.narrow ? 16 : 19;
    const room = b.h - 10;
    if (room >= size && tw > 12) {
      ctx.font = `600 ${size}px ${SANS}`;
      const measure = (s) => ctx.measureText(s).width;
      const withTime = room >= lh + timeH + 2;
      const fitLines = Math.max(1, Math.floor((room - (withTime ? timeH : 0)) / lh));
      let lines = wrapText(String(b.chunk.title ?? "").trim() || "Block", measure, tw);
      if (lines.length > fitLines) {
        lines = lines.slice(0, fitLines);
        lines = lines.map((l) => fit(ctx, l, tw));
        lines[fitLines - 1] = fit(ctx, `${lines[fitLines - 1].replace(/…$/, "")}…`, tw);
      } else {
        lines = lines.map((l) => fit(ctx, l, tw));
      }
      ctx.fillStyle = ink ? "#ffffff" : "#121212";
      const top = b.y + (b.h < lh + 8 ? Math.max(2, (b.h - lh) / 2) : 6);
      lines.forEach((l, i) => ctx.fillText(l, tx, top + size + i * lh - 2));
      if (withTime) {
        ctx.fillStyle = ink ? "rgba(255,255,255,0.72)" : "#5f5d59";
        ctx.font = `500 ${b.narrow ? 13 : 15}px ${MONO}`;
        ctx.fillText(fit(ctx, b.time, tw), tx, top + lines.length * lh + timeH - 2);
      }
    }
    ctx.restore();
  }

  return await new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't draw the week."))), "image/png"));
}

// Puts the picture on the clipboard. Call it straight from the tap: iPhone
// only lets a page write to the clipboard inside the tap itself, so the
// clipboard is asked right away and handed the picture as a promise that
// fills in once it's drawn. Resolves true when it's on the clipboard, false
// when this browser can't (or won't) take a picture there.
export async function copyImage(blobPromise) {
  const canWrite = typeof navigator !== "undefined" && navigator.clipboard?.write && typeof window !== "undefined" && typeof window.ClipboardItem === "function";
  if (!canWrite) return false;
  try {
    await navigator.clipboard.write([new window.ClipboardItem({ "image/png": blobPromise })]);
    return true;
  } catch (err) {
    // Some browsers want the picture itself, not a promise of it.
    if (err?.name === "NotAllowedError") return false;
    try {
      const blob = await blobPromise;
      await navigator.clipboard.write([new window.ClipboardItem({ "image/png": blob })]);
      return true;
    } catch {
      return false;
    }
  }
}
