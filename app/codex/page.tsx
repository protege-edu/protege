"use client";

import { Codex } from "@/components/codex/Codex";

/**
 * THE CODEX — vertical slice. An ancient book whose pages were corrupted by a liar; you rewrite them by teaching
 * the truth. Open to anyone, isolated route, so it can be played and tested. One hard-coded page for now.
 */
export default function CodexPage() {
  return (
    <div data-age-style="senior" lang="en" className="h-dvh bg-bg text-ink">
      <Codex />
    </div>
  );
}
