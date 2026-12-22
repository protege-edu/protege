"use client";

import { Suspense } from "react";
import { ClassDashboard } from "@/components/teacher/ClassDashboard";
import { codingVocab } from "@/components/teacher/vocab";

/**
 * THE RICH DOJO DASHBOARD (coding-centre — see CLAUDE.md "CODING-CENTRE PROTÉGÉ" + CODING-CENTRE.md).
 *
 * This is a LITERAL clone of the school teacher dashboard: it renders the SAME ClassDashboard component, with the
 * SAME live data (dashboard(), classMisconceptions(), the roster, the per-ninja candle progress, the stuck read,
 * the class insights), reached through the SAME /api/teacher/classes/[id] endpoint (a director is a teacher; a
 * dojo is their class). ONLY the user-facing WORDS change, via `codingVocab` (student→ninja, class→dojo,
 * teacher→sensei). Nothing about the layout, the visuals, or the data differs from the school dashboard.
 *
 * Navigation is pointed at the coding routes (basePath /coding/dojo, home /coding/dojo), so a director never
 * lands on /teacher. The lesson picker is fed the built-in CODING lessons (a director has no custom lessons), and
 * the "New lessons from your notes" link is hidden (a director doesn't draft).
 *
 * SCHOOL-ONLY controls are hidden for a director — they're meaningless for a coding centre: the GRADE selector
 * (a dojo is fixed senior), the LANGUAGE selector (dojos are English for now), the "let students use Google" SSO
 * toggle (school sign-in), and the school-year RETENTION / auto-delete date (board-specific framing). Each is a
 * flag on DashboardConfig that DEFAULTS to the school value, so the school dashboard is byte-for-byte unchanged.
 * What a director KEEPS: the full per-ninja progress view, the roster, candles, the stuck/insights read, Pause the
 * dojo, Delete this dojo, the dojo code, the challenges/boss toggle, and the built-in CODING lesson picker.
 */
export function DojoDashboard({ lessons }: { lessons: { id: string; title: string }[] }) {
  return (
    <Suspense>
      <ClassDashboard
        vocab={codingVocab}
        basePath="/coding/dojo"
        homeHref="/coding/dojo"
        homeLabel="All dojos"
        lessonLibrary={lessons}
        lessonsReadOnly
        showNewLessons={false}
        showGrade={false}
        showLanguage={false}
        showGoogle={false}
        showRetention={false}
      />
    </Suspense>
  );
}
