import "server-only";
import { and, eq, gte, inArray, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { classes, schools, students, teachSessions, teachers } from "@/lib/db/schema";
import { CODING_LESSONS } from "@/lib/lesson";

/**
 * PER-CENTRE REWARDS (coding-centre — see CODING-CENTRE.md "BUILD 3"). Every centre sets its own reward in the
 * director dashboard: a NAME the director TYPES (e.g. "Ninja Bucks" — never a hardcoded brand), an AMOUNT handed
 * out per genuinely completed check-in, and an on/off toggle. Stored on the centre's reused `schools` row
 * (`schools.rewards`). When ON, a ninja who REALLY finishes a coding check-in sees a big "you earned it" screen,
 * and the dashboard lists who earned what today so a sensei can hand it out. Protégé NEVER stores balances or pays
 * anything — it only TELLS the sensei (counts × the configured amount). When OFF nothing extra renders — the win
 * is Gloam levelling up (the existing eureka/level-up), so it still feels like a win.
 */

export type Reward = { on: boolean; name: string; amount: number };

/** Sanity-clamp a stored/typed reward. A name is capped; a negative/huge/NaN amount is tamed to a whole number. */
export function cleanReward(r: Partial<Reward> | null | undefined): Reward {
  const name = String(r?.name ?? "").trim().slice(0, 40);
  const amount = Math.max(0, Math.min(100000, Math.floor(Number(r?.amount) || 0)));
  return { on: !!r?.on && !!name && amount > 0, name, amount };
}

const CODING_IDS = new Set(CODING_LESSONS.map((l) => l.id));

/** The centre's reward setting (off if unset). Reads the director's `schools` row. */
export async function getReward(schoolId: string | null): Promise<Reward> {
  if (!schoolId) return { on: false, name: "", amount: 0 };
  const row = await db.select({ rewards: schools.rewards }).from(schools).where(eq(schools.id, schoolId)).get();
  return cleanReward(row?.rewards ?? null);
}

/** A director sets their centre's reward (toggle, name, amount). Writes the `schools` row. Returns the clamped value. */
export async function setReward(schoolId: string, input: Partial<Reward>): Promise<Reward> {
  const reward = cleanReward(input);
  await db.update(schools).set({ rewards: reward }).where(eq(schools.id, schoolId)).run();
  return reward;
}

/**
 * The reward a SIGNED-IN ninja should see after finishing a coding check-in — only if their class belongs to a
 * centre director (teachers.kind 'centre') whose rewards are ON. Returns null otherwise, so the SCHOOL flow and
 * rewards-off centres show nothing extra. This is the gate that keeps the reward screen coding-centre-only.
 */
export async function rewardForStudent(classId: string): Promise<Reward | null> {
  const c = await db.select({ teacherId: classes.teacherId }).from(classes).where(eq(classes.id, classId)).get();
  if (!c?.teacherId) return null;
  const owner = await db.select({ kind: teachers.kind, schoolId: teachers.schoolId }).from(teachers).where(eq(teachers.id, c.teacherId)).get();
  if (owner?.kind !== "centre") return null; // not a coding centre → never a reward screen (school flow untouched)
  const reward = await getReward(owner.schoolId);
  return reward.on ? reward : null;
}

/**
 * Midnight (Toronto) today, as a Date — the day boundary the rest of the app uses (lib/ai/allowance.ts).
 * Toronto's wall-clock is some whole-hour offset behind UTC (EST −5 / EDT −4). We read now's Toronto hour and
 * UTC hour to recover that offset, then subtract the Toronto wall-clock time-of-day from now. No tz library.
 */
function startOfTodayToronto(): Date {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Toronto", hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(now);
  const num = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? "0");
  const h = num("hour") % 24; // en-US can render midnight as "24"; fold it to 0
  const msIntoDay = (h * 3600 + num("minute") * 60 + num("second")) * 1000 + now.getMilliseconds();
  return new Date(now.getTime() - msIntoDay);
}

export type EarnedRow = { nickname: string; dojo: string; checkIns: number };
export type EarnedToday = {
  reward: Reward;
  /** each ninja who completed at least one coding check-in today, with how many (× amount = what to hand out) */
  rows: EarnedRow[];
};

/**
 * WHO EARNED WHAT TODAY (dashboard — BUILD 3 point 4). Across all a director's dojos, the ninjas who GENUINELY
 * completed a coding check-in today (a finished `teachSessions` row on a built-in CODING lesson, finishedAt today),
 * and how many — so a sensei hands out (count × amount). Derived honestly from real finished sessions; nicknames
 * only, never a score. Returns the centre's reward alongside so the dashboard can show the totals or, when off,
 * fall back to plain completion counts.
 */
export async function earnedToday(teacherId: string, schoolId: string | null): Promise<EarnedToday> {
  const reward = await getReward(schoolId);
  const rooms = await db.select({ id: classes.id, name: classes.name }).from(classes).where(eq(classes.teacherId, teacherId)).all();
  const since = startOfTodayToronto();
  const rows: EarnedRow[] = [];
  for (const c of rooms) {
    const kids = await db.select({ id: students.id, nickname: students.nickname }).from(students).where(eq(students.classId, c.id)).all();
    const ids = kids.map((k) => k.id);
    if (!ids.length) continue;
    const name = new Map(kids.map((k) => [k.id, k.nickname]));
    const sessions = await db
      .select({ studentId: teachSessions.studentId, lessonId: teachSessions.lessonId })
      .from(teachSessions)
      .where(and(inArray(teachSessions.studentId, ids), isNotNull(teachSessions.finishedAt), gte(teachSessions.finishedAt, since)))
      .all();
    const counts = new Map<string, number>();
    for (const s of sessions) if (CODING_IDS.has(s.lessonId)) counts.set(s.studentId, (counts.get(s.studentId) ?? 0) + 1);
    for (const [id, n] of counts) rows.push({ nickname: name.get(id) ?? "", dojo: c.name, checkIns: n });
  }
  rows.sort((a, b) => b.checkIns - a.checkIns || a.nickname.localeCompare(b.nickname));
  return { reward, rows };
}
