// Constellation puzzle generation. The puzzle: trace every star in ONE unbroken line, moving only along the
// faint links between neighbouring stars (a Hamiltonian path). We guarantee a solution exists by GENERATING a
// real self-avoiding walk across a grid first — the stars are exactly the cells it visited, so the walk itself
// is a valid answer — then we let the player hunt for any path through the links (the extra grid links between
// visited cells are the decoys that make it a puzzle). Pure + seeded, so a level is reproducible.

export interface Star {
  x: number; // 0..1 within the used bounding box
  y: number;
}

export interface Puzzle {
  stars: Star[];
  links: [number, number][]; // undirected allowed moves between star indices
  adj: number[][]; // adjacency list for quick lookup
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** Grow difficulty with the level: bigger grid, so a longer constellation.
 * Gentle on-ramp — levels 1–3 stay small (3×3), then it climbs one row every two levels,
 * so the jump in size is smooth and never sudden. Always solvable (the walk defines the answer). */
function gridFor(level: number): number {
  if (level <= 3) return 3;
  return Math.min(7, 3 + Math.floor((level - 2) / 2));
}

/** How full the constellation should be at this level. Early levels accept a shorter, breezier shape;
 * later levels ask you to cover more of the grid. Clamped so it is always solvable. */
function minFillFor(level: number, gridArea: number): number {
  const frac = level <= 2 ? 0.42 : level <= 4 ? 0.5 : 0.6;
  return Math.max(4, Math.floor(gridArea * frac));
}

/** One self-avoiding walk across the grid, biased (Warnsdorff) to keep going so it covers a lot of cells. */
function walk(cols: number, rows: number, rng: () => number): Array<[number, number]> {
  const seen = new Set<number>();
  const key = (c: number, r: number) => r * cols + c;
  const inb = (c: number, r: number) => c >= 0 && c < cols && r >= 0 && r < rows;
  let c = Math.floor(rng() * cols);
  let r = Math.floor(rng() * rows);
  const path: Array<[number, number]> = [[c, r]];
  seen.add(key(c, r));
  for (;;) {
    const open = DIRS.map(([dc, dr]) => [c + dc, r + dr] as [number, number]).filter(([nc, nr]) => inb(nc, nr) && !seen.has(key(nc, nr)));
    if (open.length === 0) break;
    // Warnsdorff: prefer the neighbour with the FEWEST onward options (keeps the walk from stranding cells)
    let best: [number, number][] = [];
    let bestN = 99;
    for (const [nc, nr] of open) {
      const onward = DIRS.filter(([dc, dr]) => inb(nc + dc, nr + dr) && !seen.has(key(nc + dc, nr + dr))).length;
      if (onward < bestN) {
        bestN = onward;
        best = [[nc, nr]];
      } else if (onward === bestN) {
        best.push([nc, nr]);
      }
    }
    const [nc, nr] = best[Math.floor(rng() * best.length)];
    c = nc;
    r = nr;
    seen.add(key(c, r));
    path.push([c, r]);
  }
  return path;
}

export function genPuzzle(level: number, seed: number): Puzzle {
  const g = gridFor(level);
  const rng = mulberry32(seed);
  const minFill = minFillFor(level, g * g);
  let cells: Array<[number, number]> = [];
  // a few tries to get a decently long constellation (not a stubby one)
  for (let attempt = 0; attempt < 24; attempt++) {
    const p = walk(g, g, rng);
    if (p.length >= minFill) {
      cells = p;
      break;
    }
    if (p.length > cells.length) cells = p;
  }

  // index the visited cells, build grid-adjacency links among them (path links + decoys)
  const cellKey = (c: number, r: number) => `${c},${r}`;
  const indexOf = new Map<string, number>();
  cells.forEach(([c, r], i) => indexOf.set(cellKey(c, r), i));

  const links: [number, number][] = [];
  const adj: number[][] = cells.map(() => []);
  for (let i = 0; i < cells.length; i++) {
    const [c, r] = cells[i];
    for (const [dc, dr] of DIRS) {
      if (dc < 0 || dr < 0) continue; // add each undirected edge once
      const j = indexOf.get(cellKey(c + dc, r + dr));
      if (j !== undefined) {
        links.push([i, j]);
        adj[i].push(j);
        adj[j].push(i);
      }
    }
  }

  // normalize positions into 0..1 over the used bounding box
  let minC = Infinity, minR = Infinity, maxC = -Infinity, maxR = -Infinity;
  for (const [c, r] of cells) {
    minC = Math.min(minC, c);
    minR = Math.min(minR, r);
    maxC = Math.max(maxC, c);
    maxR = Math.max(maxR, r);
  }
  const spanC = Math.max(1, maxC - minC);
  const spanR = Math.max(1, maxR - minR);
  const jitter = mulberry32(seed ^ 0x9e3779b9);
  const stars: Star[] = cells.map(([c, r]) => ({
    x: (c - minC) / spanC + (jitter() - 0.5) * 0.06,
    y: (r - minR) / spanR + (jitter() - 0.5) * 0.06,
  }));

  return { stars, links, adj };
}
