"use client";

import React, { useCallback, useEffect, useState } from "react";
import VoxelEditor, { VoxelBlock } from "@/components/VoxelEditor";

const ROLES = [
  { id: 0, label: "Base", icon: "🏠" },
  { id: 1, label: "Floor", icon: "🧱" },
  { id: 2, label: "Roof", icon: "🔺" },
  { id: 3, label: "Balcony", icon: "🌿" },
  { id: 4, label: "Stairs", icon: "🪜" },
  { id: 5, label: "Ext", icon: "➕" },
];

const STYLES = [
  { id: 0, label: "Spruce" },
  { id: 1, label: "Oak" },
  { id: 2, label: "Dark Oak" },
  { id: 3, label: "Stone" },
  { id: 4, label: "Modern" },
  { id: 5, label: "Birch" },
  { id: 6, label: "Brick" },
  { id: 7, label: "Auto" },
];

// Built-in showcase cottage so users see real textures, pitched stair roof, doors, panes & lanterns immediately
function buildDemoHouse(): VoxelBlock[] {
  const b: VoxelBlock[] = [];
  const put = (x: number, y: number, z: number, id: string) => b.push({ x, y, z, id });

  // Stone brick foundation + spruce walls
  for (let x = 0; x < 8; x++) {
    for (let z = 0; z < 8; z++) {
      put(x, 0, z, "minecraft:stone_bricks");
      const edgeX = x === 0 || x === 7;
      const edgeZ = z === 0 || z === 7;
      if (edgeX || edgeZ) {
        const corner = edgeX && edgeZ;
        for (let y = 1; y <= 4; y++) {
          if (corner) {
            put(x, y, z, "minecraft:spruce_log");
          } else if (z === 7 && x === 3 && (y === 1 || y === 2)) {
            put(x, y, z, "minecraft:spruce_door[facing=south]");
          } else if (y === 2 && ((edgeX && (z === 2 || z === 5)) || (edgeZ && (x === 2 || x === 5)))) {
            put(x, y, z, edgeX ? "minecraft:glass_pane[facing=east]" : "minecraft:glass_pane[facing=north]");
          } else if (y === 1) {
            put(x, y, z, "minecraft:cobblestone");
          } else {
            put(x, y, z, "minecraft:oak_planks");
          }
        }
      }
      // Floor ceiling
      if (x >= 1 && x <= 6 && z >= 1 && z <= 6) {
        put(x, 4, z, "minecraft:spruce_planks");
      }
    }
  }

  // Porch overhang slabs & lanterns
  for (let x = 2; x <= 4; x++) {
    put(x, 3, 8, "minecraft:spruce_slab[type=bottom]");
  }
  put(2, 2, 8, "minecraft:lantern[hanging=true]");
  put(4, 2, 8, "minecraft:lantern[hanging=true]");
  put(3, 0, 8, "minecraft:stone_brick_stairs[facing=north,half=bottom]");

  // Balcony fences
  for (let x = 1; x <= 6; x++) {
    put(x, 5, 7, "minecraft:spruce_fence");
  }

  // Real pitched stair roof
  for (let z = 0; z < 8; z++) {
    for (let step = 0; step < 4; step++) {
      const y = 5 + step;
      put(step, y, z, "minecraft:spruce_stairs[facing=east,half=bottom]");
      put(7 - step, y, z, "minecraft:spruce_stairs[facing=west,half=bottom]");
    }
  }
  // Gable ends
  for (let y = 5; y <= 7; y++) {
    for (let x = y - 4; x <= 11 - y; x++) {
      if (y === 6 && (x === 3 || x === 4)) {
        put(x, y, 0, "minecraft:glass_pane[facing=north]");
        put(x, y, 7, "minecraft:glass_pane[facing=south]");
      } else {
        put(x, y, 0, "minecraft:oak_planks");
        put(x, y, 7, "minecraft:oak_planks");
      }
    }
  }

  return b;
}

export default function HomePage() {
  const [blocks, setBlocks] = useState<VoxelBlock[]>([]);
  const [history, setHistory] = useState<VoxelBlock[][]>([]);
  const [serverUrl, setServerUrl] = useState("");
  const [roleId, setRoleId] = useState(0);
  const [styleId, setStyleId] = useState(0);
  const [brushMode, setBrushMode] = useState<"build" | "erase">("build");
  const [status, setStatus] = useState("Ready — click grass to build");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("mc_brush_server");
    if (saved) setServerUrl(saved);
    setBlocks(buildDemoHouse());
  }, []);

  const saveServer = (val: string) => {
    setServerUrl(val);
    localStorage.setItem("mc_brush_server", val.trim());
  };

  const handleChunkClick = useCallback(
    async (cx: number, cy: number, cz: number) => {
      if (loading) return;

      if (brushMode === "erase") {
        setHistory((h) => [...h, blocks]);
        const next = blocks.filter(
          (b) =>
            Math.floor(b.x / 8) !== cx ||
            Math.floor(b.y / 8) !== cy ||
            Math.floor(b.z / 8) !== cz
        );
        setBlocks(next);
        setStatus(`Cleared chunk (${cx}, ${cy}, ${cz})`);
        return;
      }

      if (!serverUrl.trim()) {
        setStatus("Add your Kaggle tunnel URL above (or use Demo House)");
        return;
      }

      setLoading(true);
      setStatus(`Generating ${ROLES[roleId].label} at (${cx}, ${cy}, ${cz})...`);

      try {
        const cleanUrl = serverUrl.trim().replace(/\/+$/, "");
        const res = await fetch(`${cleanUrl}/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chunk_x: cx,
            chunk_y: cy,
            chunk_z: cz,
            role_id: roleId,
            style_id: styleId,
            existing_blocks: blocks,
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const added: VoxelBlock[] = data.blocks ?? [];
        setHistory((h) => [...h, blocks]);
        setBlocks((prev) => {
          const map = new Map<string, VoxelBlock>();
          for (const p of prev) map.set(`${p.x},${p.y},${p.z}`, p);
          for (const a of added) map.set(`${a.x},${a.y},${a.z}`, a);
          return Array.from(map.values());
        });
        setStatus(`Placed ${added.length} blocks (${ROLES[roleId].label})`);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to fetch";
        setStatus(`Error: ${msg}`);
      } finally {
        setLoading(false);
      }
    },
    [blocks, brushMode, loading, roleId, serverUrl, styleId]
  );

  const exportMcFunction = () => {
    const lines = blocks.map((b) => `setblock ~${b.x} ~${b.y} ~${b.z} ${b.id}`);
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "mc_brush_v3.mcfunction";
    a.click();
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-sky-200 font-sans">
      <VoxelEditor
        blocks={blocks}
        brushMode={brushMode}
        onChunkClick={handleChunkClick}
      />

      {/* Top Server & Action Bar */}
      <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center gap-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl bg-slate-900/80 backdrop-blur px-3 py-2 text-white shadow-lg border border-white/10">
          <span className="font-bold tracking-tight text-emerald-400">MC-Brush v3</span>
          <input
            type="text"
            value={serverUrl}
            onChange={(e) => saveServer(e.target.value)}
            placeholder="https://...trycloudflare.com"
            className="w-44 sm:w-64 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-emerald-400"
          />
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl bg-slate-900/80 backdrop-blur px-2 py-1.5 text-xs text-white shadow-lg border border-white/10">
          <button
            onClick={() => {
              if (history.length === 0) return;
              const prev = history[history.length - 1];
              setHistory((h) => h.slice(0, -1));
              setBlocks(prev);
            }}
            className="rounded-lg bg-slate-700 hover:bg-slate-600 px-2.5 py-1"
          >
            Undo
          </button>
          <button
            onClick={() => {
              setHistory((h) => [...h, blocks]);
              setBlocks(buildDemoHouse());
              setStatus("Loaded showcase cottage");
            }}
            className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1 font-medium"
          >
            Demo
          </button>
          <button
            onClick={() => {
              setHistory((h) => [...h, blocks]);
              setBlocks([]);
              setStatus("World cleared");
            }}
            className="rounded-lg bg-rose-600/90 hover:bg-rose-500 px-2.5 py-1"
          >
            Clear
          </button>
          <button
            onClick={exportMcFunction}
            className="rounded-lg bg-sky-600 hover:bg-sky-500 px-2.5 py-1"
          >
            Export
          </button>
        </div>

        <div className="ml-auto rounded-xl bg-slate-900/75 backdrop-blur px-3 py-1.5 text-xs text-emerald-200 border border-white/10">
          {loading ? "⏳ " : ""}{status} · {blocks.length} blocks
        </div>
      </div>

      {/* Bottom Mobile-Friendly Role & Style Brush Dock */}
      <div className="absolute bottom-3 left-3 right-3 flex flex-col items-center gap-2 pointer-events-none">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-2xl bg-slate-900/85 backdrop-blur px-3 py-2 shadow-xl border border-white/10">
          {ROLES.map((r) => (
            <button
              key={r.id}
              onClick={() => {
                setBrushMode("build");
                setRoleId(r.id);
              }}
              className={`rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                brushMode === "build" && roleId === r.id
                  ? "bg-emerald-500 text-slate-950 shadow"
                  : "bg-slate-800 text-slate-200 hover:bg-slate-700"
              }`}
            >
              {r.icon} {r.label}
            </button>
          ))}
          <button
            onClick={() => setBrushMode(brushMode === "erase" ? "build" : "erase")}
            className={`rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
              brushMode === "erase"
                ? "bg-rose-500 text-white shadow"
                : "bg-slate-800 text-rose-300 hover:bg-slate-700"
            }`}
          >
            🧹 Erase
          </button>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1 rounded-xl bg-slate-900/75 backdrop-blur px-2.5 py-1.5 border border-white/10">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 mr-1">Style</span>
          {STYLES.map((st) => (
            <button
              key={st.id}
              onClick={() => setStyleId(st.id)}
              className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                styleId === st.id
                  ? "bg-amber-400 text-slate-950"
                  : "bg-slate-800/90 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
