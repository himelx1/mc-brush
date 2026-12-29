export const CHUNK = 8;

export type FaceGrid = string[][]; // 8x8 Minecraft block IDs

export interface NeighborFaces {
  west?: FaceGrid;   // [y][z] from neighbor's x=7
  east?: FaceGrid;   // [y][z] from neighbor's x=0
  north?: FaceGrid;  // [y][x] from neighbor's z=7
  south?: FaceGrid;  // [y][x] from neighbor's z=0
  down?: FaceGrid;   // [z][x] from neighbor's y=7
  up?: FaceGrid;     // [z][x] from neighbor's y=0
}

export interface PredictedBlock {
  x: number;
  y: number;
  z: number;
  id: string;
}

export interface ChunkData {
  cx: number;
  cy: number;
  cz: number;
  blocks: Map<string, string>; // "x,y,z" -> "minecraft:..."
}

export const chunkKey = (cx: number, cy: number, cz: number) => `${cx},${cy},${cz}`;
export const blockKey = (x: number, y: number, z: number) => `${x},${y},${z}`;

function emptyFace(): FaceGrid {
  return Array.from({ length: CHUNK }, () => Array(CHUNK).fill("minecraft:air"));
}

export function extractNeighborFaces(
  chunks: Map<string, ChunkData>,
  cx: number,
  cy: number,
  cz: number
): NeighborFaces {
  const out: NeighborFaces = {};
  const west = chunks.get(chunkKey(cx - 1, cy, cz));
  const east = chunks.get(chunkKey(cx + 1, cy, cz));
  const north = chunks.get(chunkKey(cx, cy, cz - 1));
  const south = chunks.get(chunkKey(cx, cy, cz + 1));
  const down = chunks.get(chunkKey(cx, cy - 1, cz));
  const up = chunks.get(chunkKey(cx, cy + 1, cz));

  if (west) {
    const f = emptyFace();
    for (let y = 0; y < CHUNK; y++)
      for (let z = 0; z < CHUNK; z++)
        f[y][z] = west.blocks.get(blockKey(7, y, z)) || "minecraft:air";
    out.west = f;
  }
  if (east) {
    const f = emptyFace();
    for (let y = 0; y < CHUNK; y++)
      for (let z = 0; z < CHUNK; z++)
        f[y][z] = east.blocks.get(blockKey(0, y, z)) || "minecraft:air";
    out.east = f;
  }
  if (north) {
    const f = emptyFace();
    for (let y = 0; y < CHUNK; y++)
      for (let x = 0; x < CHUNK; x++)
        f[y][x] = north.blocks.get(blockKey(x, y, 7)) || "minecraft:air";
    out.north = f;
  }
  if (south) {
    const f = emptyFace();
    for (let y = 0; y < CHUNK; y++)
      for (let x = 0; x < CHUNK; x++)
        f[y][x] = south.blocks.get(blockKey(x, y, 0)) || "minecraft:air";
    out.south = f;
  }
  if (down) {
    const f = emptyFace();
    for (let z = 0; z < CHUNK; z++)
      for (let x = 0; x < CHUNK; x++)
        f[z][x] = down.blocks.get(blockKey(x, 7, z)) || "minecraft:air";
    out.down = f;
  }
  if (up) {
    const f = emptyFace();
    for (let z = 0; z < CHUNK; z++)
      for (let x = 0; x < CHUNK; x++)
        f[z][x] = up.blocks.get(blockKey(x, 0, z)) || "minecraft:air";
    out.up = f;
  }
  return out;
}

export async function checkHealth(serverUrl: string): Promise<{ ok: boolean; vocabSize?: number; error?: string }> {
  const base = serverUrl.trim().replace(/\/$/, "");
  if (!base) return { ok: false, error: "Empty URL" };
  try {
    const res = await fetch(`${base}/health`, { method: "GET" });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const data = await res.json();
    return { ok: true, vocabSize: data.vocab_size };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function predictChunk(
  serverUrl: string,
  neighbors: NeighborFaces,
  solidThreshold: number,
  temperature: number
): Promise<PredictedBlock[]> {
  const base = serverUrl.trim().replace(/\/$/, "");
  if (!base) {
    throw new Error("Paste your Kaggle trycloudflare.com Server URL first.");
  }
  const res = await fetch(`${base}/predict`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      neighbors,
      solid_threshold: solidThreshold,
      temperature,
    }),
  });
  if (!res.ok) {
    throw new Error(`Server error ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  return (data.blocks || []) as PredictedBlock[];
}

export function buildSeedStarterChunk(cx: number, cy: number, cz: number): ChunkData {
  const blocks = new Map<string, string>();
  const set = (x: number, y: number, z: number, id: string) => blocks.set(blockKey(x, y, z), id);
  // Dark oak + spruce starter house chunk (great prompt for v2 AI!)
  for (let z = 0; z < 8; z++) {
    for (let x = 0; x < 8; x++) {
      const edge = x === 0 || x === 7 || z === 0 || z === 7;
      set(x, 0, z, edge ? "minecraft:stone_bricks" : "minecraft:spruce_planks");
    }
  }
  for (let y = 1; y <= 4; y++) {
    for (let i = 0; i < 8; i++) {
      const corner = i === 0 || i === 7;
      set(0, y, i, corner ? "minecraft:dark_oak_log" : "minecraft:spruce_planks");
      set(7, y, i, corner ? "minecraft:dark_oak_log" : "minecraft:spruce_planks");
      set(i, y, 0, corner ? "minecraft:dark_oak_log" : "minecraft:spruce_planks");
      set(i, y, 7, corner ? "minecraft:dark_oak_log" : "minecraft:spruce_planks");
    }
  }
  for (const k of [2, 5]) {
    set(0, 2, k, "minecraft:glass_pane"); set(0, 3, k, "minecraft:glass_pane");
    set(7, 2, k, "minecraft:glass_pane"); set(7, 3, k, "minecraft:glass_pane");
    set(k, 2, 0, "minecraft:glass_pane"); set(k, 3, 0, "minecraft:glass_pane");
  }
  set(3, 1, 7, "minecraft:spruce_door"); set(3, 2, 7, "minecraft:spruce_door");
  set(4, 1, 7, "minecraft:spruce_door"); set(4, 2, 7, "minecraft:spruce_door");
  set(2, 2, 7, "minecraft:lantern"); set(5, 2, 7, "minecraft:lantern");
  for (let s = 0; s < 3; s++) {
    for (let x = 0; x < 8; x++) {
      set(x, 5 + s, s, "minecraft:spruce_stairs");
      set(x, 5 + s, 7 - s, "minecraft:spruce_stairs");
    }
  }
  for (let x = 0; x < 8; x++) {
    set(x, 7, 3, "minecraft:dark_oak_slab");
    set(x, 7, 4, "minecraft:dark_oak_slab");
  }
  return { cx, cy, cz, blocks };
}

export function blockColorSpec(id: string): { color: number; alpha?: number; emissive?: number } {
  const n = id.toLowerCase();
  if (n.includes("glass") || n.includes("ice")) return { color: 0x7dd3fc, alpha: 0.5 };
  if (n.includes("lantern") || n.includes("glowstone") || n.includes("torch")) return { color: 0xfbbf24, emissive: 0xb45309 };
  if (n.includes("water")) return { color: 0x3b82f6, alpha: 0.58 };
  if (n.includes("dark_oak") || n.includes("spruce_log") || n.includes("brown")) return { color: 0x452a16 };
  if (n.includes("spruce")) return { color: 0x6f4b2a };
  if (n.includes("oak") || n.includes("birch") || n.includes("jungle") || n.includes("planks") || n.includes("wood")) return { color: 0xb8925a };
  if (n.includes("red") || n.includes("brick") || n.includes("terracotta")) return { color: 0xae4334 };
  if (n.includes("white") || n.includes("quartz") || n.includes("diorite")) return { color: 0xe5e7eb };
  if (n.includes("black") || n.includes("deepslate") || n.includes("obsidian")) return { color: 0x262930 };
  if (n.includes("gray") || n.includes("grey")) return { color: 0x4b5563 };
  if (n.includes("sand")) return { color: 0xdcc98f };
  if (n.includes("grass") || n.includes("moss") || n.includes("leaves")) return { color: 0x418a3e };
  return { color: 0x858b94 };
}

export function exportMCFunction(chunks: Map<string, ChunkData>): string[] {
  const lines: string[] = [];
  chunks.forEach((c) => {
    const ox = c.cx * CHUNK;
    const oy = c.cy * CHUNK;
    const oz = c.cz * CHUNK;
    c.blocks.forEach((id, coord) => {
      const [lx, ly, lz] = coord.split(",").map(Number);
      lines.push(`setblock ~${ox + lx} ~${oy + ly} ~${oz + lz} ${id}`);
    });
  });
  return lines;
}
