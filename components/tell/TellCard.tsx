"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { drawTellCard, type CardRig, type TellCardData } from "@/lib/share/card";
import { getAgeStyle } from "@/lib/age-styles";

/**
 * THE TELL share card. The one thing that leaves the app: today's take (the hook), your result, the identity tag
 * Gloam gave you, and a REDACTED one-liner so a friend has to play to beat you. On a phone it shares straight to
 * wherever kids share; on a laptop it saves a PNG. Either way it carries the link to today's take.
 */
export function TellCard({ data, onClose }: { data: Omit<TellCardData, "fonts" | "url">; onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [busy, setBusy] = useState(true);
  const [shared, setShared] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      try {
        await document.fonts.ready;
      } catch {
        // fonts API unavailable: the fallbacks in the card still render
      }
      const probe = document.createElement("span");
      probe.style.fontFamily = "var(--font-fraunces)";
      document.body.appendChild(probe);
      const display = getComputedStyle(probe).fontFamily || "Georgia, serif";
      probe.remove();
      const body = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";

      const rig = (getAgeStyle("senior").look.rig ?? null) as CardRig | null;
      await drawTellCard(canvas, { ...data, url: "protege-edu.vercel.app/tell", fonts: { display, body } }, rig);
      if (!cancelled) setBusy(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [data]);

  const save = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], "my-tell.png", { type: "image/png" });
      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
        navigator
          .share({ files: [file], title: "the tell" })
          .then(() => setShared(true))
          .catch(() => {});
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "my-tell.png";
        a.click();
        URL.revokeObjectURL(url);
        setShared(true);
      }
    }, "image/png");
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4" onClick={onClose} role="dialog" aria-modal="true">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 280, damping: 26 }}
        className="flex max-h-[92dvh] flex-col items-center gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <canvas ref={canvasRef} className="h-auto max-h-[72dvh] w-auto rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.5)] ring-1 ring-white/10" style={{ aspectRatio: "4 / 5" }} />
        <div className="flex items-center gap-3">
          <button
            onClick={save}
            disabled={busy}
            className="min-h-11 rounded-full px-6 py-2.5 text-[15px] font-semibold text-[#20160a] transition-transform hover:scale-[1.03] disabled:opacity-40"
            style={{ background: "#f4b740" }}
          >
            {shared ? "saved ✓" : "save your card"}
          </button>
          <button onClick={onClose} aria-label="close" className="min-h-11 rounded-full px-4 text-sm font-bold text-white/60 transition hover:text-white">
            ✕
          </button>
        </div>
      </motion.div>
    </div>
  );
}
