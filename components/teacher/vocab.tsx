"use client";

import { createContext, useContext, type ReactNode } from "react";

/**
 * THE DASHBOARD VOCABULARY LAYER (coding-centre — see CLAUDE.md "CODING-CENTRE PROTÉGÉ" + CODING-CENTRE.md).
 *
 * The teacher dashboard (components/teacher/ClassDashboard.tsx and its sub-components) is reused verbatim for the
 * coding-centre DIRECTOR view. Only the USER-FACING WORDS differ: a student is a "ninja", a class is a "dojo", a
 * teacher is a "sensei". Everything else — the layout, the data, the live board, the per-student concept progress,
 * the "stuck" read, the class insights — is identical.
 *
 * The default is `schoolVocab`, the exact words the school dashboard uses today, so the SCHOOL UI is byte-for-byte
 * unchanged (nothing is threaded anywhere the default isn't the current literal string). The coding view passes
 * `codingVocab`. New components read it with `useVocab()`; the provider defaults to `schoolVocab` so a component
 * rendered without a provider (the school flow) behaves exactly as before.
 */
export interface Vocab {
  /** one learner: "student" (school) / "ninja" (coding) */
  student: string;
  /** many learners: "students" / "ninjas" */
  students: string;
  /** a group/room: "class" / "dojo" */
  class: string;
  /** many groups: "classes" / "dojos" */
  classes: string;
  /** the grown-up running it: "teacher" / "sensei" */
  teacher: string;
  /** "the teacher" / "the sensei" — the lowercase phrase used mid-sentence */
  theTeacher: string;
  /** the join code's label: "class code" / "dojo code" */
  code: string;
  /** Capitalised forms for headings/sentence starts */
  Student: string;
  Students: string;
  Class: string;
  Classes: string;
}

/** The school words — the literal strings the dashboard uses today. Default everywhere, so the school UI is unchanged. */
export const schoolVocab: Vocab = {
  student: "student",
  students: "students",
  class: "class",
  classes: "classes",
  teacher: "teacher",
  theTeacher: "the teacher",
  code: "class code",
  Student: "Student",
  Students: "Students",
  Class: "Class",
  Classes: "Classes",
};

/** The coding-centre words — same UI, coding-centre wording. */
export const codingVocab: Vocab = {
  student: "ninja",
  students: "ninjas",
  class: "dojo",
  classes: "dojos",
  teacher: "sensei",
  theTeacher: "the sensei",
  code: "dojo code",
  Student: "Ninja",
  Students: "Ninjas",
  Class: "Dojo",
  Classes: "Dojos",
};

/** Pick the singular or plural word for a count ("1 ninja", "3 ninjas"). */
export const count = (n: number, one: string, many: string) => (n === 1 ? one : many);

const VocabContext = createContext<Vocab>(schoolVocab);

export function VocabProvider({ vocab, children }: { vocab: Vocab; children: ReactNode }) {
  return <VocabContext.Provider value={vocab}>{children}</VocabContext.Provider>;
}

/** The current vocabulary. Defaults to schoolVocab when no provider is present (the school flow). */
export const useVocab = () => useContext(VocabContext);
