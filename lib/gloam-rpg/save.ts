// The Long Dream remembers you between runs — on the DEVICE only (localStorage, no account, no data collected). It
// keeps your best stand and the highest tier your Gloam has ever evolved to, so the relationship carries across
// sessions: Gloam greets you with what you reached together. The first thread of the long-term bond.

export interface DreamSave {
  best: number; // longest hold, seconds
  topTier: number; // highest tier Gloam has ever evolved to with you
  runs: number;
}

const KEY = "protege.longdream.v1";
const TIERS = ["", "kindled", "blazing", "radiant"];

export function tierName(t: number): string {
  return TIERS[Math.max(0, Math.min(3, t))];
}

export function loadSave(): DreamSave {
  if (typeof window === "undefined") return { best: 0, topTier: 0, runs: 0 };
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as DreamSave;
      if (typeof s.best === "number") return { best: s.best, topTier: s.topTier ?? 0, runs: s.runs ?? 0 };
    }
  } catch {
    /* private mode / blocked */
  }
  return { best: 0, topTier: 0, runs: 0 };
}

/** write a save to the device and return it — use inside a functional setSave updater to keep the two in step */
export function persist(s: DreamSave): DreamSave {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage blocked */
  }
  return s;
}
