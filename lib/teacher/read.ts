import JSZip from "jszip";
import mammoth from "mammoth";
import { getDocumentProxy } from "unpdf";
import { dropRunningLines, pdfLinesToText } from "./pdf-text";
import { firstLine, splitPlainText } from "./plan";

/**
 * Reads a teacher's material into plain text, split into sections they can pick from.
 * It runs IN THE TEACHER'S BROWSER (components/teacher/NewLesson.tsx loads it when it's needed), with free
 * libraries: the file itself never leaves their computer, only the text they choose to make lessons from.
 * (So there's no upload size limit either.)
 *
 *   PDF          → one section per page        (unpdf)
 *   PowerPoint   → one section per slide       (it's a zip of slide XML; JSZip)
 *   Word (.docx) → one section per heading     (mammoth)
 *   pasted text  → split on headings / blank-line gaps
 */
export interface Section {
  id: string;
  title: string;
  text: string;
  /** how big a heading starts it (1 = a new topic; see lib/teacher/plan.ts), if the file says */
  level?: number;
}

/** A picture pulled out of the file (or a snapped photo): its bytes, its type, and which section it belongs to. */
export interface RawImage {
  mediaType: string;
  data: Uint8Array;
  /** the section this picture sits in (a slide, a page), so its description can be merged there */
  sectionId?: string;
}

export interface ReadResult {
  kind: "pdf" | "pptx" | "docx" | "text" | "image";
  sections: Section[];
  /** diagrams, charts and photos found in the file — read into text separately (lib/ai/vision via /api/teacher/vision) */
  images: RawImage[];
  chars: number;
}

interface Read {
  sections: Section[];
  images: RawImage[];
}

export { MAX_SOURCE_CHARS } from "./limits";

const IMAGE_TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif" };
function imageTypeOf(name: string): string | undefined {
  return IMAGE_TYPES[name.toLowerCase().split(".").pop() ?? ""];
}

export async function readMaterial(name: string, data: Uint8Array | string): Promise<ReadResult> {
  if (typeof data === "string") return finish("text", { sections: splitPlainText(data), images: [] });
  const lower = name.toLowerCase();
  if (lower.endsWith(".pdf")) return finish("pdf", await readPdf(data));
  if (lower.endsWith(".pptx")) return finish("pptx", await readPptx(data));
  if (lower.endsWith(".docx")) return finish("docx", await readDocx(data));
  if (lower.endsWith(".txt") || lower.endsWith(".md")) return finish("text", { sections: splitPlainText(new TextDecoder().decode(data)), images: [] });
  const img = imageTypeOf(lower);
  // a snapped photo or a picture file: nothing but the image, read into text by vision later
  if (img) return finish("image", { sections: [], images: [{ mediaType: img, data }] });
  throw new UnsupportedFile(name);
}

export class UnsupportedFile extends Error {
  constructor(name: string) {
    super(`"${name}" isn't a file type Protégé can read yet. Use a PDF, PowerPoint (.pptx), Word (.docx), an image, or paste the text.`);
  }
}

function finish(kind: ReadResult["kind"], raw: Read): ReadResult {
  const sections = raw.sections
    .map((s) => ({ ...s, text: tidy(s.text), title: shorten(tidy(s.title)) }))
    .filter((s) => s.text.length > 20);
  // no readable text AND no images means we genuinely couldn't read it
  if (sections.length === 0 && raw.images.length === 0) {
    throw new Error("We couldn't find anything in that file. If it's a scanned PDF (a picture of a page), try an image or paste the text.");
  }
  return { kind, sections, images: raw.images, chars: sections.reduce((n, s) => n + s.text.length, 0) };
}

async function readPdf(data: Uint8Array): Promise<Read> {
  const pdf = await getDocumentProxy(new Uint8Array(data));
  const pages: string[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const { items } = await (await pdf.getPage(n)).getTextContent();
    // (the other kind of item marks a content group and has no text)
    pages.push(pdfLinesToText(items.flatMap((it) => ("str" in it ? [it] : []))));
  }
  const text = dropRunningLines(pages);
  const sections = text.map((t, i) => ({ id: `p${i + 1}`, title: firstLine(t) || `Page ${i + 1}`, text: t }));
  // A page with little or no text almost certainly carries a diagram/figure — render just those pages to an image so
  // vision can read them. Text-heavy pages we already have. Best-effort: if rendering isn't available, text still works.
  const images: RawImage[] = [];
  const lean = text.map((t, i) => ({ i, chars: t.replace(/\s/g, "").length })).filter((p) => p.chars < 140).slice(0, 12);
  if (lean.length) {
    try {
      const rendered = await renderPdfPages(
        pdf,
        lean.map((p) => p.i + 1),
      );
      for (const r of rendered) images.push({ mediaType: "image/jpeg", data: r.data, sectionId: `p${r.page}` });
    } catch {
      /* rendering unavailable — keep the text we have */
    }
  }
  return { sections, images };
}

/** Render chosen PDF pages (1-based) to JPEG bytes with a canvas, capped in size. Browser only. */
async function renderPdfPages(pdf: Awaited<ReturnType<typeof getDocumentProxy>>, pageNumbers: number[]): Promise<{ page: number; data: Uint8Array }[]> {
  if (typeof document === "undefined") return [];
  const out: { page: number; data: Uint8Array }[] = [];
  for (const n of pageNumbers) {
    const page = await pdf.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(2, 1400 / Math.max(base.width, base.height)); // cap the long side near 1400px
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    await page.render({ canvasContext: ctx as unknown as CanvasRenderingContext2D, viewport, canvas } as unknown as Parameters<typeof page.render>[0]).promise;
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.82));
    if (blob) out.push({ page: n, data: new Uint8Array(await blob.arrayBuffer()) });
  }
  return out;
}

async function readPptx(data: Uint8Array): Promise<Read> {
  const zip = await JSZip.loadAsync(data);
  const slideFiles = Object.keys(zip.files)
    .filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))
    .sort((a, b) => num(a) - num(b));
  const sections: Section[] = [];
  const images: RawImage[] = [];
  for (const f of slideFiles) {
    const n = num(f);
    const xml = await zip.file(f)!.async("string");
    const lines = paragraphs(xml);
    // speaker notes often hold the real explanation
    const notesFile = zip.file(`ppt/notesSlides/notesSlide${n}.xml`);
    const notes = notesFile ? paragraphs(await notesFile.async("string")).filter((l) => !/^\d+$/.test(l)) : [];
    // a slide with just a title (and maybe a line under it) starts a new part of the deck
    const header = lines.length <= 2 && lines.join(" ").length < 90 && !notes.length;
    sections.push({ id: `s${n}`, title: lines[0] ?? `Slide ${n}`, text: [...lines, ...notes].join("\n"), level: header ? 1 : undefined });
    // the images this slide references (its rels point at ppt/media/*), so each diagram belongs to its slide
    const relsFile = zip.file(`ppt/slides/_rels/slide${n}.xml.rels`);
    if (relsFile) {
      const rels = await relsFile.async("string");
      for (const m of rels.matchAll(/Target="([^"]*media\/[^"]+)"/g)) {
        const img = await loadZipMedia(zip, m[1], `ppt/slides`);
        if (img) images.push({ ...img, sectionId: `s${n}` });
      }
    }
  }
  return { sections, images };
}

async function readDocx(data: Uint8Array): Promise<Read> {
  const buf = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
  const { value: html } = await mammoth.convertToHtml({ arrayBuffer: buf });
  const parts = html.split(/(?=<h[1-3][^>]*>)/);
  const sections = parts.map((part, i) => {
    const head = part.match(/^<h([1-3])[^>]*>([\s\S]*?)<\/h[1-3]>/);
    const text = decode(part.replace(/<\/(p|li|h[1-6])>/g, "\n").replace(/<[^>]+>/g, " "));
    return { id: `d${i + 1}`, title: head ? decode(head[2].replace(/<[^>]+>/g, "")) : firstLine(text) || `Part ${i + 1}`, text, level: head ? Number(head[1]) : undefined };
  });
  // Word keeps its pictures in word/media/*; mammoth drops them, so pull them straight from the zip (doc-level)
  const images: RawImage[] = [];
  try {
    const zip = await JSZip.loadAsync(data);
    for (const path of Object.keys(zip.files).filter((p) => /^word\/media\/[^/]+$/i.test(p) && imageTypeOf(p))) {
      const img = await loadZipMedia(zip, path);
      if (img) images.push(img);
    }
  } catch {
    /* no media, fine */
  }
  return { sections, images };
}

/** Read an image out of a zip (pptx/docx). `rel` may be relative (../media/x.png); `from` is the folder it's relative to. */
async function loadZipMedia(zip: JSZip, rel: string, from = ""): Promise<RawImage | null> {
  const path = rel.startsWith("..") || !from ? normalizeZipPath(rel, from) : `${from}/${rel}`;
  const type = imageTypeOf(path);
  const file = type ? zip.file(path) : null;
  if (!file || !type) return null;
  const bytes = await file.async("uint8array");
  if (bytes.byteLength < 64) return null; // tiny = spacer/icon, skip
  return { mediaType: type, data: bytes };
}

/** Resolve a zip-relative path like "../media/image1.png" from "ppt/slides" → "ppt/media/image1.png" */
function normalizeZipPath(rel: string, from: string): string {
  const parts = from.split("/").filter(Boolean);
  for (const seg of rel.split("/")) {
    if (seg === "..") parts.pop();
    else if (seg !== ".") parts.push(seg);
  }
  return parts.join("/");
}

/** Text in a slide's XML, one line per paragraph */
function paragraphs(xml: string): string[] {
  return xml
    .split(/<\/a:p>/)
    .map((p) => decode([...p.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map((m) => m[1]).join("")).trim())
    .filter(Boolean);
}

const num = (f: string) => Number(f.match(/(\d+)\.xml$/)?.[1] ?? 0);
/** A title of 80 characters at most, cut between words (a slide that starts with a long sentence) */
const shorten = (t: string) => (t.length <= 80 ? t : `${t.slice(0, 78).replace(/\s+\S*$/, "")}…`);
const tidy = (t: string) => t.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ");
