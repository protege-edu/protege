# Privacy at a glance

For students, families and teachers. The full details are in the [data inventory](board/data-inventory.html).

## The short version

- **Students use a nickname**, not their name, and sign in with secret pictures. No emails, birthdays, photos
  or addresses are collected.
- **Protégé is a website, and its information is kept online.** Classes, lessons, nicknames and what students
  taught Gloam are stored in Protégé's database (Turso, in Canada), and the app runs on Vercel, also in Canada.
  Nothing is kept on the school's computers.
- **Gloam's brain is Claude**, an AI made by Anthropic, which runs in the United States. In **grades 7 to 12**,
  when Gloam answers, what a student wrote — never their nickname or anything that says who they are — is sent to
  Claude. Students are told Gloam is an AI, in words for their age.
- **In kindergarten to grade 6, no AI ever teaches a child.** Those younger classes run on content the teacher —
  an adult — builds and approves ahead of time: Gloam's questions, answers and funny mistakes are all written
  before the lesson, and in class **the child's words are understood and answered by plain code, never by Claude.**
  The one exception is **safety**: every message is also checked by a safety-only AI scan — for danger, bullying or
  personal information — used *only* to protect the child and alert their teacher, **never to teach or to write
  Gloam's reply.** (Claude also helps the *teacher* draft the lesson before class, like any adult using a tool.)
- **What a student writes to Gloam** in grades 7 to 12 is seen by them and their teacher, and sent to Claude so
  Gloam can answer. It isn't sold, shared or used for ads.
- **Gloam's candles** are an estimate of how well an idea was explained, never a mark. Teachers can correct
  them.
- **Nothing tracks anyone.** There are no analytics, ads, trackers or third-party scripts.
- **Information is deleted** by the school board's rule (by default, a year after a class was last used).
- **You can ask** to see, correct or delete a student's information. Ask the teacher, who can download all of
  it in one file, fix it, or delete it.

## What goes to Claude

When a student in **grades 7 to 12** writes to Gloam, Protégé sends Claude the lesson, Gloam's instructions, and
what the student wrote along with the recent conversation. It **never** sends the student's nickname or anything
that says who they are. **For kindergarten to grade 6, Gloam's teaching never calls Claude** — the child's words
are judged and answered by plain code, because the teacher built and approved Gloam's whole part ahead of time.
The only time a younger child's message reaches Claude is a **safety scan**: just the message (never a name or id)
is checked for danger, bullying or personal info, to protect the child and alert their teacher — never to teach.
When a teacher adds a lesson (at any grade), Claude gets the text they chose from their notes, and any diagrams,
charts or photos in it, so Gloam can read what they show — that is the teacher, an adult, using the tool before class.

Anthropic doesn't use what Protégé sends to train its AI.

## Lesson files

When a teacher adds a PDF, PowerPoint or Word file, its text is read in their own browser and the file itself is
never uploaded. If the file has **diagrams, charts or pictures** — or a teacher takes a photo of a lesson, the
board or a textbook page — those pictures are sent to Claude so Gloam can read what they show and turn it into a
lesson. Only the pictures and the text the teacher chose are sent, nothing that identifies a student, and
Anthropic doesn't use any of it to train its AI.

## Voice typing

When a student presses the mic, their own device turns their voice into words. The recording is never saved
or sent anywhere, not to Protégé and not to a speech company. If a device can't do that by itself, the mic
doesn't show. The words appear in the student's box so they can fix them before sending.

## Read-aloud

Read-aloud uses the voices already on the student's device. What it reads is never sent anywhere to be spoken.

## Accessibility settings

Students can choose settings like bigger text, read-aloud or a dyslexia-friendly font. These can say something
personal, so a teacher never sees what a student chose for themselves. A teacher only sees the
accommodations they switched on.

## Google

Only if a teacher turns it on for a class, students can sign in with their school Google account. Protégé
then keeps only a scrambled account number: no name, email or photo.

## This website

This website is information, and the page where students type their class code (/j). That page finds
their class and doesn't keep anything they type. The website has no
cookies, sign-ins, analytics, ads or trackers, and loads nothing from other websites. It remembers one thing,
on your own device only: whether you switched Gloam's voice on.

It's part of Protégé, hosted by Vercel. Like any website host, Vercel sees the internet address of whoever
visits, so it can deliver the pages and block attacks.

## Questions

Ask your teacher or school. Schools can find everything their privacy officer needs in the
[school board pack](board/README.html).

For a privacy or data request — to see, correct, or delete a student's information, or to ask how data is
handled — email **[privacy@protegedu.com](mailto:privacy@protegedu.com)**.
