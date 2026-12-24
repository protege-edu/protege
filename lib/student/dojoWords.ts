/**
 * Read a shared student-facing string in DOJO words for a coding-centre ninja (case-preserving), so the student
 * home doesn't need a separate copy set per age style. The age-style copy is written once in school words
 * ("class", "teacher"); for a centre ninja we swap the cohort words to "dojo"/"sensei"/"ninja" at render time.
 *
 * Whole-word only (\b), and "classmates" is handled before "class" so it never half-swaps. Returns the string
 * unchanged when `centre` is false — the school flow is byte-identical. English only (the coding centre ships in
 * English today); if a centre ever runs in French, add the French cohort words here. See lib/student/home.ts `centre`.
 */
const SWAPS: [RegExp, string][] = [
  [/\bclassmates\b/g, "ninjas"],
  [/\bClassmates\b/g, "Ninjas"],
  [/\bclassmate\b/g, "ninja"],
  [/\bClassmate\b/g, "Ninja"],
  [/\bclasses\b/g, "dojos"],
  [/\bClasses\b/g, "Dojos"],
  [/\bclass\b/g, "dojo"],
  [/\bClass\b/g, "Dojo"],
  [/\bteachers\b/g, "senseis"],
  [/\bTeachers\b/g, "Senseis"],
  [/\bteacher\b/g, "sensei"],
  [/\bTeacher\b/g, "Sensei"],
];

export function dojoWords(s: string, centre: boolean): string {
  return centre ? SWAPS.reduce((out, [re, w]) => out.replace(re, w), s) : s;
}
