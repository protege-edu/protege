/**
 * Read the charms a student owns, from the cache the arcade shelf writes when it loads the wallet. Games call
 * this at run start to apply power-ups — client-side and offline-tolerant, so a network blip never blocks play.
 * The server is the source of truth for BUYING; this is only a read cache for applying what's already owned.
 */
export function ownedCharms(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem("protege.arcade.charms");
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export const hasCharm = (id: string): boolean => ownedCharms().includes(id);

/**
 * Spend a run's worth of teaching-light before a game starts (called from each game's "play"/"again"). Returns
 * ok:true when a signed-in student had enough light (and it was spent), AND when logged out (public demo = free
 * play) or on a network blip (never block play). ok:false only when a signed-in student is short — then `error`
 * is the line to show. Keeps a woken game from being infinite free play: every run costs a spark.
 */
export async function spendPlay(slug: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const r = await fetch("/api/arcade", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "play", slug }) });
    if (r.status === 401) return { ok: true }; // not signed in to a class = free play
    const d = (await r.json().catch(() => null)) as { ok?: boolean; error?: string; arcade?: { jar?: number } } | null;
    if (d && typeof d.arcade?.jar === "number") {
      try {
        localStorage.setItem("protege.arcade.jar", String(d.arcade.jar));
      } catch {
        /* no storage */
      }
    }
    return d?.ok ? { ok: true } : { ok: false, error: d?.error ?? "Teach Gloam a little for more light to play." };
  } catch {
    return { ok: true }; // network blip: don't block play
  }
}

/** the last concept the student taught Gloam (cached by the arcade shelf), for the "Gloam's company" charm */
export function arcadeLastConcept(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem("protege.arcade.lastConcept") || null;
  } catch {
    return null;
  }
}
