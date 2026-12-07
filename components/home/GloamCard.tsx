"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import type { AgeStyle } from "@/lib/age-styles";
import type { StudentHome } from "@/lib/student/home";
import { titleFor } from "@/lib/companion/titles";
import { drawGloamCard, type CardData } from "@/lib/share/card";
import { InkButton } from "@/components/ui/InkButton";

/**
 * The "My Gloam" card: a shareable portrait of your Gloam and what you made it. On a phone it shares straight to
 * wherever a kid shares things (so one friend brings another); on a laptop it saves a PNG. The one thing that
 * leaves the app — so it carries protege-edu.vercel.app, where a friend gets their own.
 */
export function GloamCard({ style, home, taught, onClose }: { style: AgeStyle; home: StudentHome; taught: number; onClose: () => void }) {
  const t = style.copy.home;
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
        // fonts API unavailable: fall through, the fallbacks below still render
      }
      // the real font families the live page resolved (next/font hashes the names)
      const probe = document.createElement("span");
      probe.style.fontFamily = "var(--font-fraunces)";
      document.body.appendChild(probe);
      const display = getComputedStyle(probe).fontFamily || "Georgia, serif";
      probe.remove();
      const body = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";

      const title = titleFor(taught);
      const keepsakeIdeas = home.keepsakes.map((k) => k.concept).filter(Boolean);
      const journalIdeas = home.journal.flatMap((j) => j.ideas.map((i) => i.name));
      const data: CardData = {
        nickname: home.nickname,
        level: home.gloam.level,
        title: title.index >= 0 ? t.titles[title.index] ?? null : null,
        callsMeLabel: t.cardCallsMe,
        taughtLabel: t.cardTaught,
        ideas: keepsakeIdeas.length ? keepsakeIdeas : journalIdeas,
        url: "protege-edu.vercel.app",
        tone: style.look.tone,
        fonts: { display, body },
      };
      await drawGloamCard(canvas, data, style.look.rig?.body.src ?? "", style.look.rig?.lantern.lit ?? "");
      if (!cancelled) setBusy(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [style, home, taught, t]);

  const save = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], "my-gloam.png", { type: "image/png" });
      // phones: share straight to messages/socials; laptops: download the PNG
      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
        navigator
          .share({ files: [file], title: "my Gloam" })
          .then(() => setShared(true))
          .catch(() => {});
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "my-gloam.png";
        a.click();
        URL.revokeObjectURL(url);
        setShared(true);
      }
    }, "image/png");
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4" onClick={onClose} role="dialog" aria-modal="true">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 280, damping: 26 }}
        className="flex max-h-[92dvh] flex-col items-center gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <canvas ref={canvasRef} className="h-auto max-h-[72dvh] w-auto rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.5)] ring-1 ring-white/10" style={{ aspectRatio: "4 / 5" }} />
        <div className="flex items-center gap-3">
          <InkButton onClick={save} disabled={busy}>
            {shared ? "✓" : t.cardSave}
          </InkButton>
          <button onClick={onClose} aria-label="close" className="min-h-11 rounded-full px-4 text-sm font-bold text-white/70 transition hover:text-white">
            ✕
          </button>
        </div>
      </motion.div>
    </div>
  );
}
