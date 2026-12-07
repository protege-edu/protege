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

/** the last concept the student taught Gloam (cached by the arcade shelf), for the "Gloam's company" charm */
export function arcadeLastConcept(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem("protege.arcade.lastConcept") || null;
  } catch {
    return null;
  }
}
