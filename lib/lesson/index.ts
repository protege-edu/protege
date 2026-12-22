import { seasons } from "./seasons";
import { loops } from "./loops";
import { variables } from "./variables";
import { events } from "./events";
import { conditionals } from "./conditionals";
import { functions } from "./functions";
import { operators } from "./operators";
import { comparisons } from "./comparisons";
import { jsVariables } from "./js-variables";
import { jsFunctions } from "./js-functions";
import { strings } from "./strings";
import { lists } from "./lists";
import { arrays } from "./arrays";
import { forEach } from "./for-each";
import { objects } from "./objects";
import { coordinates } from "./coordinates";
import { animation } from "./animation";
import { jrLoops } from "./jr-loops";
import type { ClientLesson, LessonBlueprint, RecapItem } from "./types";

/** Lessons that ship with Protégé (always approved). Teachers' own lessons live in the database.
 *  The coding lessons are the built-in CODING curriculum, in belt order (coding-centre — see CODING-CENTRE.md). */
const CODING = [loops, variables, events, conditionals, functions, operators, comparisons, jsVariables, jsFunctions, strings, lists, arrays, forEach, objects, coordinates, animation]; // CREATE belts (senior style)
const JR = [jrLoops]; // ages 5–7 (little style: no live AI, read-aloud, big mic, bright meadow)
export const BUILT_IN: Record<string, LessonBlueprint> = Object.fromEntries([seasons, ...CODING, ...JR].map((l) => [l.id, l]));

/** The built-in CODING lessons, in belt order (for the coding-centre demo + lesson picker). */
export const CODING_LESSONS = CODING.map((l) => ({ id: l.id, title: l.title }));
/** The JR coding lessons (ages 5–7). */
export const JR_LESSONS = JR.map((l) => ({ id: l.id, title: l.title }));

export const DEFAULT_LESSON_ID = seasons.id;

/** The end-of-lesson recap. Only sent to the browser once the student has finished. */
export function lessonRecap(lesson: LessonBlueprint): RecapItem[] {
  return lesson.concepts.map((c) => ({ id: c.id, name: c.name, text: c.recap }));
}

export function toClientLesson(lesson: LessonBlueprint): ClientLesson {
  return {
    id: lesson.id,
    ageStyle: lesson.ageStyle,
    language: lesson.language ?? "en",
    topic: lesson.topic,
    subject: lesson.subject,
    title: lesson.title,
    opener: lesson.opener,
    storyBeats: lesson.storyBeats,
    concepts: lesson.concepts.map(({ id, name, beliefs, chapter }) => ({ id, name, beliefs, ...(chapter ? { chapter } : {}) })),
  };
}
