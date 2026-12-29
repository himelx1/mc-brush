export type FaceGrid = string[][]; // 8x8 Minecraft block IDs

export interface NeighborFaces {
  west?: FaceGrid;
  east?: FaceGrid;
  north?: FaceGrid;
  south?: FaceGrid;
  down?: FaceGrid;
  up?: FaceGrid;
}

export interface PredictedBlock {
  x: number;
  y: number;
  z: number;
  id: string;
}

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");

export async function predictChunk(
  neighbors: NeighborFaces,
  solidThreshold = 0.48,
  temperature = 0.9
): Promise<PredictedBlock[]> {
  if (!API_BASE) {
    throw new Error("Set NEXT_PUBLIC_API_URL in Vercel Environment Variables.");
  }
  const res = await fetch(`${API_BASE}/predict`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      neighbors,
      solid_threshold: solidThreshold,
      temperature,
    }),
  });
  if (!res.ok) {
    throw new Error(`API error ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  return data.blocks as PredictedBlock[];
}
