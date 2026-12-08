import type { AgeStyleId, Language } from "@/lib/age-styles/types";

/**
 * A lesson blueprint is everything Gloam needs to "not get" a lesson.
 * In Phase 1 we hand-write one. In Phase 2 the AI generates one from a
 * teacher's pasted notes, in exactly this shape, and the whole class reuses it.
 */

/** 0 = clueless, 1 = something's clicking, 2 = almost, 3 = got it */
export type Level = 0 | 1 | 2 | 3;

export interface Concept {
  id: string;
  /** Short name shown on the candle, written how a student would say it */
  name: string;
  /** The actual idea. Used ONLY to judge the student. Gloam must never say it first. */
  truth: string;
  /** The wrong idea Gloam starts with */
  misconception: string;
  /**
   * NAMED misconceptions for the teacher's diagnostic (the thing that makes Protégé more than a score): 2–4 of the
   * common, specific wrong beliefs for THIS concept, each with a short teacher-facing `label` ("weather vs climate")
   * and the `belief` itself in a student's voice. The judge tags WHICH one a wrong answer matched, so the dashboard
   * can say "14 kids confuse X with Y — in their own words" instead of "14 scored low". Teacher-approved in the
   * blueprint. Optional + backward-compatible: older lessons just have the single `misconception` and the shallow read.
   */
  misconceptions?: { id: string; label: string; belief: string }[];
  /** What Gloam believes at each level, in Gloam's own voice (shown on candles) */
  beliefs: [string, string, string, string];
  /** Questions Gloam can ask to nudge the student toward this idea */
  questions: string[];
  /**
   * The adaptive ladder (R7), both optional and backward-compatible:
   * - `scaffold`: the smallest, most concrete honest question — one tiny piece, no jargon — asked when a kid
   *   keeps missing this idea (the read's SCAFFOLD tilt). It must never give the answer away (findGiveaway checks it).
   * - `spar`: a deeper "why" or edge case that demands real reasoning, asked when a kid is clearly flying
   *   (the read's SPAR tilt). Also giveaway-clean, so it can be asked at any level.
   * Absent on older lessons: Gloam just falls back to its ordinary questions.
   */
  scaffold?: string;
  spar?: string;
  /**
   * The Long Night chapter this idea is: a story-framed title + a one-line tease, so a lesson plays as a serial
   * ("A Crooked World" / "gloam is certain the world stands up straight") instead of "chapter 2 of 5". Shown on
   * the chapter splash as the student reaches each shrine. Optional — older lessons just show the number + beat.
   */
  chapter?: { title: string; tease: string };
  /**
   * Words that would give the idea away. If Gloam says one of these before
   * the student has, it's "giving away the answer" and we retry.
   */
  giveaways: string[];
  /**
   * Word stems a real explanation of this idea would almost certainly use.
   * The judge can only give credit if the student's message contains one,
   * so "yes" or "idk" can never accidentally count as teaching.
   */
  evidence: string[];
  /**
   * The correct idea in plain, friendly words for the end-of-lesson recap.
   * Written by a person (later: approved by the teacher), never generated live,
   * so every student leaves with the right idea.
   */
  recap: string;
  /**
   * Gloam's notebook (a challenge): two true lines and one confidently wrong one, in Gloam's voice.
   * The student spots the wrong one and fixes it. Optional: older lessons don't have it.
   */
  notebook?: { right: [string, string]; wrong: string };
  /** "What if?" (a challenge): a twist on the idea, judged against its own true and wrong answers */
  whatIf?: { scenario: string; truth: string; misconception: string };
}

/** "Put it in order" (a challenge): steps or causes in the right order, and why one leads to the next */
export interface Sequence {
  conceptId: string;
  /** In the right order (3 to 5). The student gets them shuffled. */
  cards: string[];
  /** Why the order is what it is (judged, like an idea's truth) */
  why: string;
}

export interface RecapItem {
  id: string;
  name: string;
  text: string;
}

/** What the browser gets: no answers, so nobody can peek in dev tools */
export type ClientConcept = Pick<Concept, "id" | "name" | "beliefs" | "chapter">;
export interface ClientLesson {
  id: string;
  ageStyle: AgeStyleId;
  /** the language students explain in and Gloam speaks (English if missing) */
  language?: Language;
  topic: string;
  subject: string;
  title: string;
  opener: string;
  concepts: ClientConcept[];
  storyBeats: string[];
}

export interface LessonBlueprint {
  id: string;
  /** The age style this blueprint's Gloam lines are written for (the class's grade picks it) */
  ageStyle: AgeStyleId;
  /** The language of the lesson: students explain in it, Gloam speaks it (detected from the notes; English if missing) */
  language?: Language;
  /** The class's grade, 0 = kindergarten */
  grade: number;
  /** Short name Gloam uses in lines: "seasons" */
  topic: string;
  /** Everyday words that mean a message is about this lesson, even if it explains nothing ("sun", "winter") */
  topicWords: string[];
  title: string;
  subject: string;
  /** Gloam's very first line */
  opener: string;
  concepts: Concept[];
  /** Short story beats, revealed as more of the lantern lights up */
  storyBeats: string[];
  /** Gloam's line when every candle is lit */
  finale: string;
  /** Things the teacher should double-check before approving (from the AI's own fact check) */
  reviewNotes?: { conceptId?: string; note: string }[];
  /** "Put it in order", for lessons about a process or a chain of causes (optional) */
  sequence?: Sequence;
}
