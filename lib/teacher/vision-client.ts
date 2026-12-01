import type { RawImage, Section } from "./read";

/**
 * Turns the pictures found in a teacher's file (or snapped photos) into lesson text, in the browser:
 * downscales each image (so it's quick and cheap to read), sends them to /api/teacher/vision, and merges each
 * description back into the section it belongs to — or, for a plain photo with no text around it, makes a section
 * of its own. Fail-safe: if reading images isn't possible, the text the file already had is returned untouched.
 */

const MAX_PER_REQUEST = 24;

export async function describeIntoSections(sections: Section[], images: RawImage[], context: string, onProgress?: (done: number, total: number) => void): Promise<Section[]> {
  if (!images.length || typeof document === "undefined") return sections;

  // downscale + JPEG-encode each image, keeping which section it belongs to
  const jobs: { mediaType: string; data: string; sectionId?: string }[] = [];
  for (const img of images) {
    const prepped = await prep(img);
    if (prepped) jobs.push({ ...prepped, sectionId: img.sectionId });
  }
  if (!jobs.length) return sections;

  // ask the server to read them, in batches
  const descriptions: string[] = [];
  for (let i = 0; i < jobs.length; i += MAX_PER_REQUEST) {
    const batch = jobs.slice(i, i + MAX_PER_REQUEST);
    onProgress?.(i, jobs.length);
    try {
      const res = await fetch("/api/teacher/vision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ images: batch.map((b) => ({ mediaType: b.mediaType, data: b.data })), context: context.slice(0, 200) }),
      });
      const out = res.ok ? ((await res.json()).descriptions as string[]) : null;
      for (let k = 0; k < batch.length; k++) descriptions.push(out?.[k] ?? "");
    } catch {
      for (let k = 0; k < batch.length; k++) descriptions.push("");
    }
  }
  onProgress?.(jobs.length, jobs.length);

  // merge each non-empty read into its section; loose ones (a plain photo, or Word images) become their own sections
  const merged: Section[] = sections.map((s) => ({ ...s }));
  const byId = new Map(merged.map((s) => [s.id, s]));
  const loose: string[] = [];
  descriptions.forEach((desc, i) => {
    const d = desc.trim();
    if (!d) return;
    const target = jobs[i].sectionId ? byId.get(jobs[i].sectionId!) : undefined;
    if (target) target.text = `${target.text}\n\n[From a figure on this slide: ${d}]`.trim();
    else loose.push(d);
  });
  if (loose.length) {
    if (merged.length) {
      merged.push({ id: "figures", title: "Diagrams and photos", text: loose.map((d) => `[Figure: ${d}]`).join("\n\n") });
    } else {
      // image-only upload (snapped photos): each read is its own section
      loose.forEach((d, i) => merged.push({ id: `img${i + 1}`, title: firstLine(d) || `Photo ${i + 1}`, text: d }));
    }
  }
  return merged;
}

/** downscale to a ~1400px JPEG and base64-encode. Returns null if the image can't be decoded (e.g. HEIC on some browsers). */
async function prep(img: RawImage): Promise<{ mediaType: string; data: string } | null> {
  try {
    const bmp = await createImageBitmap(new Blob([img.data as BlobPart], { type: img.mediaType }));
    const scale = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * scale));
    const h = Math.max(1, Math.round(bmp.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close?.();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.82));
    if (!blob) return null;
    return { mediaType: "image/jpeg", data: toBase64(new Uint8Array(await blob.arrayBuffer())) };
  } catch {
    return null;
  }
}

function toBase64(bytes: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(bin);
}

function firstLine(s: string): string {
  const line = s.split("\n").map((l) => l.trim()).find(Boolean) ?? "";
  return line.length > 80 ? `${line.slice(0, 78).replace(/\s+\S*$/, "")}…` : line;
}
