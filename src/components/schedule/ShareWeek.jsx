import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Share, Image as ImageIcon, Download } from "lucide-react";
import Sheet from "../ascent/Sheet";
import { useToast } from "../ui/Feedback";
import { haptic } from "../../lib/haptics";
import { renderWeekImage, copyImage, weekFileName } from "../../lib/weekShare";
import { shareSupport } from "../../lib/quoteShare";
import { parseDateStr, todayStr } from "../../lib/planDates";
import "../../styles/share.css";

// "Share week": one tap puts a picture of the week on the clipboard, ready
// to paste into a text. Nothing is sent from the Hub.
//
// The clipboard is asked inside the tap itself (iPhone refuses it a moment
// later), and handed the picture as a promise while it's drawn. If this
// browser won't take a picture there, a sheet shows the picture with the
// phone's share sheet and a save button instead.
export default function ShareWeek({ days, byDay, ready, className = "btn btn--sm btn--accent" }) {
  const toast = useToast();
  const [fallback, setFallback] = useState(null);
  const [busy, setBusy] = useState(false);

  function share() {
    if (!ready || busy) return;
    setBusy(true);
    const today = todayStr();
    const blob = renderWeekImage(days, byDay, { today, thisYear: parseDateStr(today).getFullYear() });
    blob.catch(() => {}); // handled below; this keeps an early failure from being "unhandled"
    copyImage(blob)
      .then(async (copied) => {
        if (copied) {
          haptic("success");
          toast.show("Copied the week. Paste it into a text.");
          return;
        }
        setFallback(await blob);
      })
      .catch((err) => toast.error(err, "Couldn't draw the week."))
      .finally(() => setBusy(false));
  }

  return (
    <>
      <button type="button" className={className} onClick={share} disabled={!ready || busy} title="Copy a picture of this week to send in a text">
        <Share size={14} aria-hidden="true" />
        {busy ? "Copying…" : "Share week"}
      </button>
      {fallback && createPortal(<FallbackSheet blob={fallback} name={weekFileName(days)} onClose={() => setFallback(null)} />, document.body)}
    </>
  );
}

// Couldn't copy: the picture, with the phone's share sheet (Messages is in
// it) or a plain save.
function FallbackSheet({ blob, name, onClose }) {
  const toast = useToast();
  const [url, setUrl] = useState(null);
  const file = new File([blob], name, { type: "image/png" });
  const can = shareSupport(file);

  useEffect(() => {
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);

  async function send() {
    try {
      await navigator.share({ files: [file] });
      onClose();
    } catch (err) {
      if (err?.name === "AbortError") return; // closed the share sheet
      toast.error(err, "Couldn't open sharing.");
    }
  }

  return (
    <Sheet title="Share this week" onClose={onClose}>
      <div className="share-quote">
        <p className="share-quote__note share-quote__note--left">This browser wouldn't put the picture on the clipboard, so here it is to send or save.</p>
        <div className="share-quote__preview">{url && <img src={url} alt="This week's schedule" />}</div>
        <div className="share-quote__actions">
          {can.files ? (
            <button type="button" className="btn btn--accent" onClick={send}>
              <ImageIcon size={15} aria-hidden="true" />
              Send the picture
            </button>
          ) : (
            url && (
              <a className="btn btn--accent" href={url} download={name}>
                <Download size={15} aria-hidden="true" />
                Save the picture
              </a>
            )
          )}
        </div>
        {can.files && <p className="share-quote__hint">Opens your phone's share sheet: pick Messages and who gets it there.</p>}
      </div>
    </Sheet>
  );
}
