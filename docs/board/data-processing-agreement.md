# Data Processing Agreement (template)

**This is a template, not signed legal advice.** It is written to match exactly how Protégé handles information (see the [Data inventory](data-inventory.md) and [AI transparency](ai-transparency.md)). Before it is signed, the **[Operator]** and the **[Board / School]** should each have it reviewed by their own legal or privacy counsel, and fill in every **[bracketed]** part. Where this agreement and a signed board contract disagree, the signed contract wins.

This agreement governs the processing of personal information when the Board uses Protégé. It is designed to meet Ontario's *Municipal Freedom of Information and Protection of Privacy Act* (MFIPPA) and the Board's own privacy standards, and is written so it can also satisfy stricter regimes (GDPR, UK Children's Code, COPPA, FERPA) where they apply.

## 1. The parties and their roles

- **The Board / School ("the Institution"):** [legal name, address, contact]. The Institution is the **controller** (under MFIPPA, the "institution" with custody and control of the records). It decides what lessons are taught and which students use Protégé.
- **The Operator ("the Processor"):** [legal name, address]; privacy / data-protection contact: **[privacy@protegedu.com](mailto:privacy@protegedu.com)**. The Operator runs the hosted Protégé service on the Institution's behalf and processes personal information only on the Institution's documented instructions.

The Operator is a **processor/service provider**: it does not own the student information, does not decide the purposes of processing, and may not use the information for its own purposes.

## 2. Subject matter, duration, nature and purpose

- **Subject matter & purpose:** providing Protégé — a web app where students learn by explaining lessons to an AI companion ("Gloam"), and teachers see per-concept understanding — so the Institution can deliver instruction and formative feedback.
- **Duration:** from the effective date until the agreement ends or the Institution's account is closed. Deletion obligations in §10 survive termination.
- **Nature of processing:** collection, storage, display, transmission to the sub-processors in §6, and deletion. No automated decisions produce legal or similarly significant effects about a student; Gloam's output is formative and teacher-reviewed.

## 3. Categories of data subjects and personal information

| Data subject | Personal information processed |
|---|---|
| Students | A self-chosen **nickname** (no legal name required); a secret picture key; the text a student writes to teach Gloam; per-concept understanding levels derived from it; in-app progress (levels, keepsakes). Optionally, a **keyed hash** of a Google account id (if the Institution enables "Continue with Google") — never the name, email, or photo. |
| Teachers / staff | Name as entered, school email, a password hash (or Google sign-in), the lessons they create and approve. |

**Not collected:** student legal names, emails, birthdays, home addresses, phone numbers, photos, biometric or health data, precise location. **No advertising identifiers, trackers, or third-party analytics** are used anywhere.

**Never sent to the AI:** a student's nickname or anything identifying. Only the de-identified text of a student's explanation is sent to the AI sub-processor (§6), so the AI never receives information that identifies a student.

## 4. The Institution's instructions

The Operator processes personal information only to provide the service and only on the Institution's documented instructions (this agreement and the service's settings). If the Operator believes an instruction breaks a privacy law, it will tell the Institution before acting. The Operator will not sell personal information, use it for advertising, or use it to build unrelated products.

## 5. Use for AI training — prohibited

Personal information processed through Protégé **is not used to train, fine-tune, or improve any AI model**, by the Operator or by any sub-processor. The AI sub-processor (§6) is engaged under commercial API terms that exclude customer inputs and outputs from model training.

## 6. Sub-processors

The Institution authorizes these sub-processors. Each is bound to data-protection terms at least as protective as this agreement. The Operator remains responsible for their acts and omissions, and will give the Institution **[30] days'** notice before adding or replacing a sub-processor, so the Institution may object.

| Sub-processor | Role | Data it handles | Location |
|---|---|---|---|
| **Turso** | Database | All stored Protégé data (nicknames, explanations, progress, teacher accounts) | **Canada (Montreal, aws-ca-central-1)** |
| **Vercel** | App & website hosting | Serves the app; processes requests in transit | **Canada (Montreal, yul1)** |
| **Anthropic** (Claude API) | The AI ("Gloam's brain") | Only de-identified lesson explanations — never a nickname or identifier | United States |

## 7. Data location and cross-border transfer

Stored personal information is kept in **Canada (Montreal)**. The only cross-border processing is the transfer of **de-identified** lesson text to the AI sub-processor in the United States to generate Gloam's reply; because that text carries no identifier, no student is identifiable from it. The Institution has assessed and accepted this arrangement [Institution to confirm in its PIA]. If the Institution requires all processing in Canada, the Operator will [state the option, e.g. a Canadian model endpoint, if available].

## 8. Security

The Operator maintains administrative, technical, and physical safeguards appropriate to the sensitivity of the data, including: encryption in transit (HTTPS) and at rest at the database provider; access on least-privilege; secrets kept server-side and never in the browser; per-student, per-class, and service-wide rate and usage limits; and an access log. Full detail is in the [Security summary](security.md). The Operator will not materially reduce these safeguards during the term.

## 9. Confidentiality, assistance, breach, and audit

- **Confidentiality:** personnel with access are bound by confidentiality obligations.
- **Data-subject rights:** the Operator will help the Institution respond to access, correction, and deletion requests, using Protégé's built-in tools to view, correct, or delete a student's information.
- **Breach:** on becoming aware of a breach of personal information, the Operator will notify the Institution **without undue delay and within [72] hours**, with the information the Institution needs to meet its own obligations. Steps are in [If something goes wrong](breach-response.md).
- **Audit:** the Operator will make available the information needed to show compliance and will allow reasonable audits on [notice period] notice. Because Protégé is open source (AGPL-3.0), the Institution may also verify these claims against the code.

## 10. Return and deletion

On the Institution's instruction, and on termination, the Operator will delete (or, if asked, return) the Institution's personal information within **[30] days**, except where law requires longer retention. Day-to-day, student information is deleted on the **Institution's retention schedule**, configurable in the service.

## 11. Liability, governing law, and order of precedence

Liability is as set out in the signed board contract. This agreement is governed by the laws of **Ontario, Canada**. If any conflict arises between this agreement and the signed contract, the signed contract prevails; between this agreement and the service's privacy documentation, this agreement prevails.

---

**Signatures.** [Operator — name, title, date] · [Institution — name, title, date]
