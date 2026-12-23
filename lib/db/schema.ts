import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { Play } from "@/lib/game/types";
import type { LessonBlueprint } from "@/lib/lesson/types";

/**
 * Everything is stored in Protégé's online database (Turso, lib/db/client.ts).
 * No real names, emails or birthdays, ever. Students are nicknames only.
 *
 * Designed so later ideas need no rewrite:
 *   - Gloam remembering a student all year: sessions + concept events are already per student, across lessons
 *   - "half the class thinks X" and anonymous board-wide insight: concept_events record every judged
 *     explanation by concept, without anything that identifies a person
 */

/**
 * A teacher. Their own email is their login name (it's the teacher's information, not a student's).
 * Passwords and recovery codes are stored only as scrypt hashes; a Google account only as a keyed hash.
 */
/**
 * A school using Protégé. Its staff code is how a new teacher proves they work there: the owner gives it to
 * the school, and any teacher there can make a new one (the old one stops working at once).
 */
export const schools = sqliteTable("schools", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  staffCode: text("staff_code").notNull().unique(),
  /**
   * CODING-CENTRE rewards (see CODING-CENTRE.md "BUILD 3"). A centre reuses its `schools` row, so its per-centre
   * reward setting lives here: { on, name, amount } — the reward NAME the director TYPES (never a hardcoded brand),
   * the AMOUNT handed out per completed check-in, and whether rewards are on at all. Protégé NEVER stores balances
   * or pays anything — this is only what the dashboard TELLS the sensei to hand out. Null/default = off (every
   * existing school row reads as off, so nothing changes for schools). */
  rewards: text("rewards", { mode: "json" }).$type<{ on: boolean; name: string; amount: number }>(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const teachers = sqliteTable("teachers", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash"),
  recoveryHash: text("recovery_hash"),
  googleIdHash: text("google_id_hash").unique(),
  failedLogins: integer("failed_logins").notNull().default(0),
  lockedUntil: integer("locked_until", { mode: "timestamp_ms" }),
  /** bumped whenever the password changes, and baked into the sign-in cookie: old cookies then stop validating, so
   *  a password reset actually kicks out any stolen session (session revocation). */
  sessionEpoch: integer("session_epoch").notNull().default(0),
  /** the teacher finished the first-run setup */
  onboardedAt: integer("onboarded_at", { mode: "timestamp_ms" }),
  /** the school they signed up with (its staff code). Null: the owner, before they add their own school */
  schoolId: text("school_id").references(() => schools.id),
  /** whoever runs this Protégé (the first account): adds schools and gives them their staff codes */
  owner: integer("owner", { mode: "boolean" }).notNull().default(false),
  /**
   * CODING-CENTRE: tells a coding-centre DIRECTOR apart from a SCHOOL teacher (same table — a director reuses
   * the teacher row, a dojo reuses a class, a ninja reuses a student). Drives role-based landing: 'centre' lands
   * on /coding/dojo and never sees school wording; 'school' (the default — every existing teacher) lands on
   * /teacher, unchanged. Additive + default-safe: existing rows read as 'school'. See CODING-CENTRE.md "BUILD 2". */
  kind: text("kind", { enum: ["school", "centre"] }).notNull().default("school"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

/** A teacher's class. The grade picks the age style. Students join with its code. */
export const classes = sqliteTable("classes", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  /** 0 = kindergarten */
  grade: integer("grade").notNull(),
  /** whose class it is (null only for classes made before teacher accounts, until claimed) */
  teacherId: text("teacher_id").references(() => teachers.id),
  /** what students type to join, like GLOW-42 */
  code: text("code").unique(),
  /** "Continue with Google" for students: off unless the teacher's school allows it */
  googleSignIn: integer("google_sign_in", { mode: "boolean" }).notNull().default(false),
  /** the game layer (challenges, the rival, the boss fight, fireflies): on unless the teacher switches it off */
  game: integer("game", { mode: "boolean" }).notNull().default(true),
  /** the teacher paused the class (every Gloam falls asleep) */
  pausedAt: integer("paused_at", { mode: "timestamp_ms" }),
  /**
   * When this class and all its students' work are deleted by themselves (privacy by default: the end of
   * the school year, set when the class is made; the teacher can change it). null = only when the teacher deletes it.
   */
  deleteOn: integer("delete_on", { mode: "timestamp_ms" }),
  /** the language of the screens around the lessons (joining, your Gloam): "en" or "fr" */
  language: text("language").notNull().default("en"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

/**
 * A student: a nickname in a class. NO real names, emails or birthdays, ever.
 * They log back in with a secret picture key (stored only as a hash), or, if their teacher turned it on,
 * with Google, stored only as a keyed hash of Google's account id: never their email, name or photo.
 */
export const students = sqliteTable("students", {
  id: text("id").primaryKey(),
  nickname: text("nickname").notNull(),
  /** Which class they joined (null for the practice student on this computer) */
  classId: text("class_id").references(() => classes.id),
  keyHash: text("key_hash"),
  googleIdHash: text("google_id_hash"),
  failedKeys: integer("failed_keys").notNull().default(0),
  lockedUntil: integer("locked_until", { mode: "timestamp_ms" }),
  /** they've met Gloam (first-time intro done) */
  metGloamAt: integer("met_gloam_at", { mode: "timestamp_ms" }),
  /**
   * Their "Ways to play" (lib/access/settings.ts): only what they or their teacher changed; null = their age's defaults.
   * It can hint at a disability, so it's only ever shown to the student and their own teacher, never in summaries or exports.
   */
  access: text("access", { mode: "json" }).$type<Record<string, unknown>>(),
  /**
   * Ways to play their TEACHER switched on (an accommodation). Kept apart from `access` so a teacher only
   * ever sees what they set, never what the student chose for themselves. The student's own choices win.
   */
  accommodations: text("accommodations", { mode: "json" }).$type<Record<string, unknown>>(),
  lastSeenAt: integer("last_seen_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

/**
 * A lesson the teacher brought. The AI drafts a blueprint once; the teacher edits and approves it.
 * STUDENTS ONLY EVER SEE APPROVED LESSONS.
 */
/**
 * A unit: one upload of a teacher's notes (any length), split into lessons that each fit what Gloam can
 * read at once (lib/teacher/plan.ts). Its lessons are drafted one at a time, in order (lib/teacher/units.ts).
 */
export const units = sqliteTable("units", {
  id: text("id").primaryKey(),
  teacherId: text("teacher_id")
    .notNull()
    .references(() => teachers.id),
  title: text("title").notNull(),
  /** Where it came from, e.g. "Unit 3 - Ecology.pptx" */
  sourceName: text("source_name"),
  grade: integer("grade").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const lessons = sqliteTable("lessons", {
  id: text("id").primaryKey(),
  /** whose lesson it is (null = built into Protégé, or made before teacher accounts until claimed) */
  teacherId: text("teacher_id").references(() => teachers.id),
  title: text("title").notNull(),
  grade: integer("grade").notNull(),
  /** queued: in a unit, waiting for its turn to be drafted */
  status: text("status", { enum: ["queued", "drafting", "draft", "approved", "failed"] }).notNull(),
  /** the unit it's part of (null: a lesson on its own), and its place in it (0 first) */
  unitId: text("unit_id").references(() => units.id),
  position: integer("position"),
  /** the teacher typed this title themselves: drafting keeps it (otherwise Gloam suggests one) */
  ownTitle: integer("own_title", { mode: "boolean" }),
  blueprint: text("blueprint", { mode: "json" }).$type<LessonBlueprint>(),
  /** Where it came from, e.g. "Seasons notes.pdf" */
  sourceName: text("source_name"),
  /** The part of the teacher's material that was used, kept so the blueprint can be regenerated */
  sourceText: text("source_text"),
  /** Plain-language note if drafting failed, for the teacher */
  problem: text("problem"),
  /** While drafting: the step it's on, for the teacher ("Writing Gloam's lines for idea 2 of 4") */
  progress: text("progress"),
  /** The teacher asked for this one sooner: queued lessons are drafted newest-asked first */
  soonerAt: integer("sooner_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  approvedAt: integer("approved_at", { mode: "timestamp_ms" }),
});

/** Which lessons a class can teach Gloam */
export const classLessons = sqliteTable(
  "class_lessons",
  {
    classId: text("class_id")
      .notNull()
      .references(() => classes.id),
    lessonId: text("lesson_id")
      .notNull()
      .references(() => lessons.id),
    assignedAt: integer("assigned_at", { mode: "timestamp_ms" }).notNull(),
    /** the order students see the class's lessons in (0 first; the teacher can move them) */
    position: integer("position"),
    /** when this lesson is due for this class; null = no deadline (the default — nothing is ever forced) */
    dueAt: integer("due_at", { mode: "timestamp_ms" }),
  },
  (t) => [primaryKey({ columns: [t.classId, t.lessonId] })],
);

/** One student teaching one lesson */
export const teachSessions = sqliteTable("teach_sessions", {
  id: text("id").primaryKey(),
  studentId: text("student_id")
    .notNull()
    .references(() => students.id),
  lessonId: text("lesson_id").notNull(),
  classId: text("class_id").references(() => classes.id),
  /** JSON: { conceptId: 0-3 } */
  understanding: text("understanding", { mode: "json" }).$type<Record<string, 0 | 1 | 2 | 3>>().notNull(),
  /** JSON: the ideas fully understood, in the order they were lit (the journey's checkpoints) */
  checkpoints: text("checkpoints", { mode: "json" }).$type<string[]>().notNull().default([]),
  /** JSON: the game layer for this lesson (lib/game/types.ts Play): each idea's challenge, how it went, what's open */
  play: text("play", { mode: "json" }).$type<Play>(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
});

/**
 * Each student's own Gloam, across every lesson: it grows with everything they teach it.
 * This is the start of "Gloam grows all year". The level comes from `light` (lib/companion/level.ts).
 */
export const gloams = sqliteTable("gloams", {
  studentId: text("student_id")
    .primaryKey()
    .references(() => students.id),
  /** every idea this student has fully taught Gloam, across all lessons */
  light: integer("light").notNull().default(0),
  /** lessons taught all the way to the end */
  lessons: integer("lessons").notNull().default(0),
  /** fireflies caught by teaching well (Gloam's jar), and how many were spent in Gloam's stash */
  fireflies: integer("fireflies").notNull().default(0),
  spent: integer("spent").notNull().default(0),
  /** JSON: the stash items this student owns, and the ones Gloam is wearing */
  owned: text("owned", { mode: "json" }).$type<string[]>().notNull().default([]),
  wearing: text("wearing", { mode: "json" }).$type<string[]>().notNull().default([]),
  /** JSON: the outfits Gloam has on (glasses, a scarf, a beanie, a cape), bought in its stash */
  dressed: text("dressed", { mode: "json" }).$type<string[]>().notNull().default([]),
  /** JSON: the moths this student has drawn in by teaching — a species + a morph seed per catch (lib/moth). Grows
   *  forever (never a fixed set), and is NEVER shown on any shared/class surface: private, no comparison, no ranking. */
  moths: text("moths", { mode: "json" }).$type<import("@/lib/moth/discover").Catch[]>().notNull().default([]),
  /** JSON: the Long Night keepsakes — one brass charm per idea explained CLEARLY, forged year-long on Gloam's
   *  lantern cord (lib/keepsake). Earned by understanding, never persistence. Private, never on a shared surface. */
  keepsakes: text("keepsakes", { mode: "json" }).$type<import("@/lib/keepsake/store").Keepsake[]>().notNull().default([]),
  /** JSON: the memory moat — the student's OWN WORDS for each idea they taught Gloam (the actual explanation that
   *  made it click), stored ENCRYPTED at rest (lib/memory/store). What lets Gloam recall the specific thing THIS
   *  student taught, in their phrasing, at the right later moment. Private, never shared, never ranked. */
  memories: text("memories", { mode: "json" }).$type<import("@/lib/memory/store").StoredMemory[]>().notNull().default([]),
  /** JSON: what the rival remembers about this student across lessons (game facts only: never anything personal) */
  rival: text("rival", { mode: "json" }).$type<{ met: number; beaten: number; lastTopic: string }>(),
  /** the NAME of the last concept this student fully taught Gloam (a lesson idea, never anything personal): Gloam
   * greets them remembering it. Only ever filled into a hand-written line, never sent to the AI. */
  lastLitConcept: text("last_lit_concept"),
  /** JSON: the arcade games this student has WOKEN, as plays-remaining per slug ({ "dart": 2 }). Waking a game
   *  with teaching-light grants a small PACK of plays; when they run out the game goes dark again and must be
   *  re-woken by teaching more — so ongoing play stays tied to ongoing teaching. (Legacy rows hold a string[] of
   *  woken slugs; lib/student/arcade.ts shims those to a fresh pack.) Spends from the same one firefly jar. */
  games: text("games", { mode: "json" }).$type<Record<string, number> | string[]>().notNull().default([]),
  /** JSON: arcade charms (power-ups) bought with teaching-light; each is tied to a concept the student taught, so
   *  equipping one quietly recalls a real idea they explained. Anti-frustration aids only, never pay-to-win. */
  charms: text("charms", { mode: "json" }).$type<string[]>().notNull().default([]),
  /** CODING-CENTRE: the ninja's current coding level/belt step (0-based index into the built-in CODING lessons).
   *  Remembered per ninja so each after-level check-in auto-advances; a sensei can correct it in one tap. Only used
   *  in coding-centre mode (see CLAUDE.md "CODING-CENTRE PROTÉGÉ"); 0 for every school student (harmless default). */
  codingLevel: integer("coding_level").notNull().default(0),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

/**
 * A whole-class boss: the teacher starts it from the projector, and every student's clear explanations (in any
 * of the class's lessons) hit the same Muddle until the class beats it. `need`: how many hits it takes (set from
 * the class's size). Never a ranking: the projector only ever shows the class, not who hit it.
 */
export const classBosses = sqliteTable("class_bosses", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  classId: text("class_id")
    .notNull()
    .references(() => classes.id),
  need: integer("need").notNull(),
  hits: integer("hits").notNull().default(0),
  startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
  /** when it ended: beaten by the class, or ended by the teacher */
  endedAt: integer("ended_at", { mode: "timestamp_ms" }),
  beaten: integer("beaten", { mode: "boolean" }).notNull().default(false),
});

/** Who helped beat a class boss (for their own reward: fireflies, once). Never shown to anyone else. */
export const classBossHits = sqliteTable(
  "class_boss_hits",
  {
    bossId: integer("boss_id")
      .notNull()
      .references(() => classBosses.id),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id),
    hits: integer("hits").notNull().default(0),
    rewarded: integer("rewarded", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.bossId, t.studentId] })],
);

/**
 * A student may be in danger, hurt, abused, bullied, or thinking of hurting themselves or someone else: the
 * safety check stopped their lesson and raised this so their teacher is told right away. The message is kept so
 * the teacher can act. Cleared when the teacher marks it seen. Erased with the student and the class.
 */
export const safetyAlerts = sqliteTable("safety_alerts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  classId: text("class_id")
    .notNull()
    .references(() => classes.id),
  studentId: text("student_id")
    .notNull()
    .references(() => students.id),
  sessionId: text("session_id").references(() => teachSessions.id),
  /** "concern" = possible danger (urgent), "unkind" = mean about a classmate (low priority) */
  kind: text("kind", { enum: ["concern", "unkind"] }).notNull().default("concern"),
  /** what the student wrote (so the teacher sees exactly what happened) — ENCRYPTED AT REST (AES-256-GCM, sealField);
   *  this is the most sensitive text in the product, so a stolen DB without APP_SECRET can't read it. See lib/teacher/alerts.ts */
  message: text("message").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  /** when a teacher marked it seen (null: still needs attention) */
  acknowledgedAt: integer("acknowledged_at", { mode: "timestamp_ms" }),
});

/**
 * Every challenge and boss fight that ended: which kind, which idea, won or skipped, and how many tries.
 * The teacher's dashboard reads it ("caught Gloam's mistake", "beat the rival"). Never a score.
 */
export const encounters = sqliteTable("encounters", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sessionId: text("session_id")
    .notNull()
    .references(() => teachSessions.id),
  kind: text("kind", { enum: ["notebook", "rival", "whatif", "order", "recital", "boss"] }).notNull(),
  conceptId: text("concept_id"),
  outcome: text("outcome", { enum: ["won", "skipped"] }).notNull(),
  tries: integer("tries").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const messages = sqliteTable("messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sessionId: text("session_id")
    .notNull()
    .references(() => teachSessions.id),
  /** the rival and the Muddle (the game layer) speak in the conversation too */
  from: text("from", { enum: ["student", "gloam", "rival", "muddle"] }).notNull(),
  text: text("text").notNull(),
  emotion: text("emotion"),
  /** Gloam's lines only: the idea its question was about (so a short answer to it is judged against that idea) */
  about: text("about"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

/**
 * Every time the judge looks at an explanation. This is what the teacher dashboard uses
 * to show what each student explained well and where they got stuck.
 */
export const conceptEvents = sqliteTable("concept_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sessionId: text("session_id")
    .notNull()
    .references(() => teachSessions.id),
  conceptId: text("concept_id").notNull(),
  quality: text("quality", { enum: ["wrong", "vague", "partial", "clear"] }).notNull(),
  levelBefore: integer("level_before").notNull(),
  levelAfter: integer("level_after").notNull(),
  /** which NAMED misconception this turn matched (Concept.misconceptions id), for the teacher's "confuses X" read;
   *  null when it's not a wrong-and-named answer. Nickname-only data — never sent to the AI. */
  misconceptionId: text("misconception_id"),
  /** the student's verbatim words for this turn — the PROOF behind the read a teacher can click and defend. */
  message: text("message"),
  /** did the student give a real WHY/HOW this turn (not just restate)? The teacher's "understood" means reasoned,
   *  not "eventually got there" — kids still light every candle, but only reasoning counts as truly understood. */
  gaveReason: integer("gave_reason", { mode: "boolean" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

/**
 * Who looked at or changed a student's information, and when (for the school board's privacy officer:
 * MFIPPA safeguards, breach investigations). Ids and the kind of action only, never what anyone wrote.
 * Read it with `npm run access-log`. Kept for two years (lib/privacy/sweep.ts).
 */
export const accessLog = sqliteTable("access_log", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  at: integer("at", { mode: "timestamp_ms" }).notNull(),
  teacherId: text("teacher_id").notNull(),
  action: text("action").notNull(),
  classId: text("class_id"),
  studentId: text("student_id"),
});

/** Small settings, like the teacher passcode (stored as a hash, never plain text) */
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

/**
 * Shared rate-limit counters (lib/auth/db-limit). The in-memory limiter is per-serverless-instance, so on Vercel a
 * flood spread across lambdas gets independent buckets. For the brute-force-sensitive endpoints (sign-in) this is a
 * single shared counter, so the limit holds no matter which instance a request lands on. `reset` is an ms epoch.
 */
export const rateLimits = sqliteTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  reset: integer("reset").notNull(),
});

/**
 * How much Gloam's brain (Claude) was used today, per class, student and teacher, so one class (or a stranger)
 * can't run up the bill (lib/ai/allowance.ts). Counts only: never what anyone wrote. Old days are cleared daily.
 */
export const aiUsage = sqliteTable(
  "ai_usage",
  {
    /** "class:<id>", "student:<id>", "drafts:<teacher id>", or "all" */
    key: text("key").notNull(),
    /** the day, like 2026-10-31 (Toronto time) */
    day: text("day").notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.key, t.day] })],
);
