import "server-only";
import { randomUUID } from "node:crypto";
import { eq, isNull } from "drizzle-orm";
import { clear, readSigned, setSigned } from "@/lib/auth/cookies";
import { hash, keyedHash, randomCode, verify } from "@/lib/auth/crypto";
import { db } from "@/lib/db/client";
import { classes, lessons, settings, teachers } from "@/lib/db/schema";
import { BUILT_IN } from "@/lib/lesson";
import { createSchool, joinSchool, schoolByStaffCode } from "./schools";

/**
 * Teacher accounts. No paid login service: an email + password (hashed with scrypt) stored on this
 * Protégé, optional "Continue with Google", and a recovery code (shown once at sign-up) for a
 * forgotten password, because sending a reset email would need an email service.
 */
const COOKIE = "protege_teacher";
const DAYS = 14;
const MAX_TRIES = 5;
const LOCK_MINUTES = 10;

export type Teacher = Pick<typeof teachers.$inferSelect, "id" | "email" | "name" | "onboardedAt" | "schoolId" | "owner" | "kind">;

const pick = (t: typeof teachers.$inferSelect): Teacher => ({ id: t.id, email: t.email, name: t.name, onboardedAt: t.onboardedAt, schoolId: t.schoolId, owner: t.owner, kind: t.kind });

/** Where a teacher lands after signing in: a coding-centre DIRECTOR (kind 'centre') always goes to the coding
 *  dashboard and never sees the school tools; everyone else (kind 'school', the default) goes to /teacher.
 *  REUSE, not duplication — the same account, routed by its kind. See CODING-CENTRE.md "BUILD 2". */
export const landingFor = (t: Pick<Teacher, "kind">) => (t.kind === "centre" ? "/coding/dojo" : "/teacher");

export const anyTeachers = async () => !!await db.select({ id: teachers.id }).from(teachers).limit(1).get();

/** The signed-in teacher, or null. The cookie carries "id:epoch"; a stale epoch (the password changed since) is
 *  treated as signed-out — that's how a reset revokes any still-held session. */
export async function currentTeacher(): Promise<Teacher | null> {
  const raw = await readSigned(COOKIE);
  if (!raw) return null;
  const [id, epoch] = raw.split(":");
  if (!id) return null;
  const t = await db.select().from(teachers).where(eq(teachers.id, id)).get();
  if (!t) return null;
  if ((t.sessionEpoch ?? 0) !== Number(epoch ?? -1)) return null; // revoked (password changed since this cookie)
  return pick(t);
}

export async function signInAs(teacherId: string, request?: Request) {
  const t = await db.select({ e: teachers.sessionEpoch }).from(teachers).where(eq(teachers.id, teacherId)).get();
  await setSigned(COOKIE, `${teacherId}:${t?.e ?? 0}`, DAYS, request);
}

export async function signOut() {
  await clear(COOKIE);
}

/**
 * The very first teacher account takes over everything made before accounts existed
 * (the practice class, lessons drafted with the old passcode), and the old passcode is retired.
 */
async function claimUnowned(teacherId: string) {
  await db.update(classes).set({ teacherId }).where(isNull(classes.teacherId)).run();
  for (const l of await db.select({ id: lessons.id }).from(lessons).where(isNull(lessons.teacherId)).all()) {
    if (!(l.id in BUILT_IN)) await db.update(lessons).set({ teacherId }).where(eq(lessons.id, l.id)).run();
  }
  await db.delete(settings).where(eq(settings.key, "teacher_passcode")).run();
  await setupDone();
}

export type SignUpResult = { ok: true; teacher: Teacher; recoveryCode: string } | { ok: false; error: string };

/** Make an account. `code` is the setup code (the first account: the owner) or a school's staff code (everyone after). */
export async function signUp(input: { email: string; password: string; name: string; code?: string }): Promise<SignUpResult> {
  const email = input.email.trim().toLowerCase();
  const joining = await whoIsJoining(input.code);
  if (!joining) return { ok: false, error: await wrongCode() };
  if (await db.select({ id: teachers.id }).from(teachers).where(eq(teachers.email, email)).get()) {
    return { ok: false, error: "There's already an account with that email. Sign in instead." };
  }
  const recoveryCode = randomCode(3, 4);
  const id = randomUUID();
  await db
    .insert(teachers)
    .values({ id, email, name: input.name.trim(), passwordHash: hash(input.password), recoveryHash: hash(recoveryCode), schoolId: joining.schoolId, owner: joining.owner, createdAt: new Date() })
    .run();
  if (joining.owner) await claimUnowned(id);
  return { ok: true, teacher: pick((await db.select().from(teachers).where(eq(teachers.id, id)).get())!), recoveryCode };
}

export type SignInResult = { ok: true; teacher: Teacher } | { ok: false; error: string };

/** Email + password, with a short lock-out after too many wrong tries */
export async function signIn(emailRaw: string, password: string): Promise<SignInResult> {
  const email = emailRaw.trim().toLowerCase();
  const t = await db.select().from(teachers).where(eq(teachers.email, email)).get();
  const wrong: SignInResult = { ok: false, error: "That email and password don't match. Try again." };
  if (!t) return wrong;
  if (t.lockedUntil && t.lockedUntil.getTime() > Date.now()) {
    const mins = Math.ceil((t.lockedUntil.getTime() - Date.now()) / 60000);
    return { ok: false, error: `Too many wrong tries. Wait ${mins} minute${mins === 1 ? "" : "s"}, or use your recovery code.` };
  }
  if (!t.passwordHash) return { ok: false, error: "This account signs in with Google. Use \"Continue with Google\"." };
  if (!verify(password, t.passwordHash)) {
    const failed = t.failedLogins + 1;
    await db.update(teachers)
      .set({ failedLogins: failed >= MAX_TRIES ? 0 : failed, lockedUntil: failed >= MAX_TRIES ? new Date(Date.now() + LOCK_MINUTES * 60000) : null })
      .where(eq(teachers.id, t.id))
      .run();
    return wrong;
  }
  await db.update(teachers).set({ failedLogins: 0, lockedUntil: null }).where(eq(teachers.id, t.id)).run();
  return { ok: true, teacher: pick(t) };
}

/** Forgot your password: email + recovery code + a new password. Gives a NEW recovery code (each one works once). */
export async function recover(emailRaw: string, code: string, newPassword: string): Promise<{ ok: true; teacher: Teacher; recoveryCode: string } | { ok: false; error: string }> {
  const email = emailRaw.trim().toLowerCase();
  const t = await db.select().from(teachers).where(eq(teachers.email, email)).get();
  if (!t || !verify(code.trim().toUpperCase(), t.recoveryHash)) return { ok: false, error: "That email and recovery code don't match." };
  const recoveryCode = randomCode(3, 4);
  // bump the session epoch: any cookie still signed with the old epoch stops validating (revokes stolen sessions)
  await db.update(teachers).set({ passwordHash: hash(newPassword), recoveryHash: hash(recoveryCode), sessionEpoch: (t.sessionEpoch ?? 0) + 1, failedLogins: 0, lockedUntil: null }).where(eq(teachers.id, t.id)).run();
  return { ok: true, teacher: pick(t), recoveryCode };
}

/**
 * Lost the password AND the recovery code: whoever runs Protégé resets it (the owner page, or
 * npm run reset-teacher -- <email>). Gives a new recovery code, which signs them in like the usual "forgot password".
 */
export async function resetByOwner(emailRaw: string): Promise<string | null> {
  const t = await db.select().from(teachers).where(eq(teachers.email, emailRaw.trim().toLowerCase())).get();
  if (!t) return null;
  const recoveryCode = randomCode(3, 4);
  await db.update(teachers).set({ recoveryHash: hash(recoveryCode), failedLogins: 0, lockedUntil: null }).where(eq(teachers.id, t.id)).run();
  return recoveryCode;
}

/**
 * A SIGNED-IN teacher re-saving their way back in: mint a fresh recovery code any time (the old one stops
 * working). Protégé sends no email, so this is how a teacher who never saved — or lost — their code can get a
 * new one WITHOUT being locked out, as long as they can still sign in. The caller must already be this teacher.
 */
export async function newRecoveryCode(teacherId: string): Promise<string | null> {
  const t = await db.select().from(teachers).where(eq(teachers.id, teacherId)).get();
  if (!t) return null;
  const recoveryCode = randomCode(3, 4);
  await db.update(teachers).set({ recoveryHash: hash(recoveryCode) }).where(eq(teachers.id, teacherId)).run();
  return recoveryCode;
}

/**
 * Continue with Google: find the teacher by their Google account, or by email, or make a new account.
 * A NEW account needs the setup code or a staff code, like signing up with email.
 */
export async function teacherFromGoogle(sub: string, email: string, code?: string): Promise<Teacher | null> {
  const idHash = await keyedHash(sub);
  const byGoogle = await db.select().from(teachers).where(eq(teachers.googleIdHash, idHash)).get();
  if (byGoogle) return pick(byGoogle);
  const byEmail = await db.select().from(teachers).where(eq(teachers.email, email)).get();
  if (byEmail) {
    await db.update(teachers).set({ googleIdHash: idHash }).where(eq(teachers.id, byEmail.id)).run();
    return pick(byEmail);
  }
  const joining = await whoIsJoining(code);
  if (!joining) return null;
  const id = randomUUID();
  await db.insert(teachers).values({ id, email, name: email.split("@")[0], googleIdHash: idHash, schoolId: joining.schoolId, owner: joining.owner, createdAt: new Date() }).run();
  if (joining.owner) await claimUnowned(id);
  return pick((await db.select().from(teachers).where(eq(teachers.id, id)).get())!);
}

/*
 * Who may make a teacher account (Protégé is on the open internet, and students have school accounts too,
 * so an email address proves nothing):
 *   - the FIRST account needs the setup code, which Protégé prints in its logs (only whoever runs it can see
 *     them). That account is the OWNER: it adds schools, and each school gets a staff code.
 *   - after that, a school's STAFF CODE (lib/teacher/schools.ts). The teacher becomes part of that school.
 */
const SETUP = "setup_code";
const store = globalThis as unknown as { protegeSetupShown?: boolean };

/** The setup code (made once, kept until the first account exists). Printed in the logs once per start. */
export async function setupCode(): Promise<string> {
  let row = await db.select().from(settings).where(eq(settings.key, SETUP)).get();
  if (!row) {
    await db.insert(settings).values({ key: SETUP, value: randomCode(2, 4) }).onConflictDoNothing().run();
    row = (await db.select().from(settings).where(eq(settings.key, SETUP)).get())!;
  }
  if (!store.protegeSetupShown) {
    store.protegeSetupShown = true;
    console.log(`\n  ┌──────────────────────────────────────────────┐\n  │  Protégé setup code:  ${row.value}              │\n  │  Type it to make the first teacher account.  │\n  └──────────────────────────────────────────────┘\n`);
  }
  return row.value;
}

async function setupDone() {
  await db.delete(settings).where(eq(settings.key, SETUP)).run();
}

export type SignUpGate = "setup" | "staff";
/** What a new teacher needs: the setup code (no accounts yet) or their school's staff code */
export async function signUpGate(): Promise<SignUpGate> {
  if (await anyTeachers()) return "staff";
  await setupCode();
  return "setup";
}

/**
 * Who this code lets in:
 *   - the FIRST account ever must be the OWNER, with the setup code (empty/wrong → nobody).
 *   - after that, a valid STAFF CODE joins that school; a WRONG code is an error (not a silent trial).
 *   - after that, NO code starts a SOLO TRIAL teacher (schoolId null, owner false) — so one teacher can try
 *     Protégé with their own class in minutes, and connect their school later. This is the bottom-up growth path.
 */
async function whoIsJoining(code: string | undefined): Promise<{ owner: boolean; schoolId: string | null } | null> {
  const trimmed = code?.trim();
  if (!(await anyTeachers())) return trimmed && trimmed.toUpperCase() === (await setupCode()) ? { owner: true, schoolId: null } : null;
  if (trimmed) {
    const school = await schoolByStaffCode(code!);
    return school ? { owner: false, schoolId: school.id } : null;
  }
  return { owner: false, schoolId: null }; // no code → a solo trial teacher
}

/** A solo trial teacher: trying Protégé without a school yet. (The owner also has schoolId null, but owner === true.) */
export const isTrial = (t: Pick<Teacher, "schoolId" | "owner">) => !t.schoolId && !t.owner;

/**
 * CODING-CENTRE sign-up (see CODING-CENTRE.md "BUILD 2"): a coding-centre owner makes their account WITHOUT any
 * school/teacher wording. REUSE the solo-trial teacher path (`signUp` with no code → schoolId null, owner false),
 * then mark the row kind='centre' so role-based landing sends them to the coding dashboard. The centre's NAME is
 * stored as a `schools` row (least duplication — reuses the existing name store) that the director owns, so the
 * dojo (class) still works exactly as a school's classes do. Only a brand-new email can be a director (the same
 * guard `signUp` already enforces); an existing account keeps its kind.
 */
export async function signUpDirector(input: { centreName: string; name: string; email: string; password: string }): Promise<SignUpResult> {
  const r = await signUp({ email: input.email, password: input.password, name: input.name });
  if (!r.ok) return r;
  const centre = await createSchool(input.centreName);
  await db.update(teachers).set({ kind: "centre", schoolId: centre.id }).where(eq(teachers.id, r.teacher.id)).run();
  return { ok: true, teacher: { ...r.teacher, kind: "centre", schoolId: centre.id }, recoveryCode: r.recoveryCode };
}

/** A trial teacher connects their school later by entering its staff code — then they're a full teacher at it. */
export async function connectSchool(teacherId: string, code: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const school = await schoolByStaffCode(code);
  if (!school) return { ok: false, error: await wrongCode() };
  await joinSchool(teacherId, school.id);
  return { ok: true };
}

async function wrongCode() {
  return (await anyTeachers())
    ? "That staff code doesn't work. Ask your principal, or a teacher at your school who uses Protégé, for your school's code."
    : "That setup code isn't right. It's in Protégé's logs (see the README, \"Your account\")."
}

export async function markOnboarded(teacherId: string) {
  await db.update(teachers).set({ onboardedAt: new Date() }).where(eq(teachers.id, teacherId)).run();
}
