"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import VoxelEditor, { VoxelBlock } from "@/components/VoxelEditor";
import {
  CloseIcon,
  DownloadIcon,
  EraseIcon,
  LogoIcon,
  MenuIcon,
  PlusIcon,
  RoleBalconyIcon,
  RoleBaseIcon,
  RoleExtIcon,
  RoleFloorIcon,
  RoleRoofIcon,
  RoleStairsIcon,
  SparkleIcon,
  TrashIcon,
  UndoIcon,
} from "@/components/Icons";

interface WorldProject {
  id: string;
  name: string;
  updatedAt: number;
  blocks: VoxelBlock[];
}

const STORAGE_KEY = "mc_brush_projects_v3";
const ACTIVE_KEY = "mc_brush_active_project_v3";
const SERVER_KEY = "mc_brush_server";

const ROLES = [
  { id: 0, label: "Base", Icon: RoleBaseIcon },
  { id: 1, label: "Floor", Icon: RoleFloorIcon },
  { id: 2, label: "Roof", Icon: RoleRoofIcon },
  { id: 3, label: "Balcony", Icon: RoleBalconyIcon },
  { id: 4, label: "Stairs", Icon: RoleStairsIcon },
  { id: 5, label: "Ext", Icon: RoleExtIcon },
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

function buildDemoHouse(): VoxelBlock[] {
  const b: VoxelBlock[] = [];
  const put = (x: number, y: number, z: number, id: string) => b.push({ x, y, z, id });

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
      if (x >= 1 && x <= 6 && z >= 1 && z <= 6) {
        put(x, 4, z, "minecraft:spruce_planks");
      }
    }
  }

  for (let x = 2; x <= 4; x++) {
    put(x, 3, 8, "minecraft:spruce_slab[type=bottom]");
  }
  put(2, 2, 8, "minecraft:lantern[hanging=true]");
  put(4, 2, 8, "minecraft:lantern[hanging=true]");
  put(3, 0, 8, "minecraft:stone_brick_stairs[facing=north,half=bottom]");

  for (let x = 1; x <= 6; x++) {
    put(x, 5, 7, "minecraft:spruce_fence");
  }

  for (let z = 0; z < 8; z++) {
    for (let step = 0; step < 4; step++) {
      const y = 5 + step;
      put(step, y, z, "minecraft:spruce_stairs[facing=east,half=bottom]");
      put(7 - step, y, z, "minecraft:spruce_stairs[facing=west,half=bottom]");
    }
  }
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

function makeProject(name: string, blocks: VoxelBlock[] = []): WorldProject {
  return {
    id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name,
    updatedAt: Date.now(),
    blocks,
  };
}

export default function HomePage() {
  const [projects, setProjects] = useState<WorldProject[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [history, setHistory] = useState<VoxelBlock[][]>([]);
  const [serverUrl, setServerUrl] = useState("");
  const [roleId, setRoleId] = useState(0);
  const [styleId, setStyleId] = useState(0);
  const [brushMode, setBrushMode] = useState<"build" | "erase">("build");
  const [status, setStatus] = useState("Ready");
  const [loading, setLoading] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [bootProgress, setBootProgress] = useState(18);
  const [bootDone, setBootDone] = useState(false);
  const [newName, setNewName] = useState("");

  // Load saved projects & server URL
  useEffect(() => {
    const savedUrl = localStorage.getItem(SERVER_KEY);
    if (savedUrl) setServerUrl(savedUrl);

    let list: WorldProject[] = [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) list = JSON.parse(raw);
    } catch {
      list = [];
    }

    if (!list.length) {
      list = [makeProject("Starter Cottage", buildDemoHouse())];
    }

    const lastActive = localStorage.getItem(ACTIVE_KEY);
    const initial = list.find((p) => p.id === lastActive)?.id ?? list[0].id;
    setProjects(list);
    setActiveId(initial);
    setBootProgress(58);
  }, []);

  // Persist projects whenever updated
  useEffect(() => {
    if (!projects.length) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
      if (activeId) localStorage.setItem(ACTIVE_KEY, activeId);
    } catch {
      // Ignore quota errors on huge worlds
    }
  }, [projects, activeId]);

  const handleSceneReady = useCallback(() => {
    setBootProgress(100);
    setTimeout(() => setBootDone(true), 240);
  }, []);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeId) ?? projects[0],
    [projects, activeId]
  );

  const blocks = activeProject?.blocks ?? [];

  const updateActiveBlocks = useCallback(
    (next: VoxelBlock[], pushUndo = true) => {
      if (!activeProject) return;
      if (pushUndo) setHistory((h) => [...h.slice(-24), activeProject.blocks]);
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id
            ? { ...p, blocks: next, updatedAt: Date.now() }
            : p
        )
      );
    },
    [activeProject]
  );

  const saveServer = (val: string) => {
    setServerUrl(val);
    localStorage.setItem(SERVER_KEY, val.trim());
  };

  const createNewProject = (customName?: string) => {
    const label = (customName ?? newName).trim() || `World ${projects.length + 1}`;
    const np = makeProject(label, []);
    setProjects((prev) => [np, ...prev]);
    setActiveId(np.id);
    setHistory([]);
    setNewName("");
    setMenuOpen(false);
    setStatus(`Created empty world "${label}"`);
  };

  const switchProject = (id: string) => {
    setActiveId(id);
    setHistory([]);
    setMenuOpen(false);
    const target = projects.find((p) => p.id === id);
    if (target) setStatus(`Switched to ${target.name}`);
  };

  const renameProject = (id: string, name: string) => {
    setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, name } : p)));
  };

  const deleteProject = (id: string) => {
    if (projects.length <= 1) {
      updateActiveBlocks([]);
      setStatus("World cleared");
      return;
    }
    const remaining = projects.filter((p) => p.id !== id);
    setProjects(remaining);
    if (activeId === id) {
      setActiveId(remaining[0].id);
      setHistory([]);
    }
  };

  const handleChunkClick = useCallback(
    async (cx: number, cy: number, cz: number) => {
      if (loading || !activeProject) return;

      if (brushMode === "erase") {
        const next = blocks.filter(
          (b) =>
            Math.floor(b.x / 8) !== cx ||
            Math.floor(b.y / 8) !== cy ||
            Math.floor(b.z / 8) !== cz
        );
        updateActiveBlocks(next);
        setStatus(`Cleared chunk (${cx},${cy},${cz})`);
        return;
      }

      if (!serverUrl.trim()) {
        setMenuOpen(true);
        setStatus("Add server URL in menu to generate");
        return;
      }

      setLoading(true);
      setStatus(`Building ${ROLES[roleId].label}...`);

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
        const map = new Map<string, VoxelBlock>();
        for (const p of blocks) map.set(`${p.x},${p.y},${p.z}`, p);
        for (const a of added) map.set(`${a.x},${a.y},${a.z}`, a);
        updateActiveBlocks(Array.from(map.values()));
        setStatus(`+${added.length} blocks`);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed";
        setStatus(`Error: ${msg}`);
      } finally {
        setLoading(false);
      }
    },
    [activeProject, blocks, brushMode, loading, roleId, serverUrl, styleId, updateActiveBlocks]
  );

  const exportMcFunction = () => {
    const lines = blocks.map((b) => `setblock ~${b.x} ~${b.y} ~${b.z} ${b.id}`);
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const slug = (activeProject?.name ?? "mc_brush").toLowerCase().replace(/[^a-z0-9]+/g, "_");
    a.download = `${slug}.mcfunction`;
    a.click();
  };

  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden bg-sky-200">
      {/* Animated Loading Overlay */}
      {!bootDone && (
        <div
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950 transition-opacity duration-300 ${
            bootProgress >= 100 ? "opacity-0 pointer-events-none" : "opacity-100"
          }`}
        >
          <LogoIcon className="w-14 h-14 mb-4 drop-shadow-lg" />
          <h1 className="font-display text-xl font-semibold tracking-tight text-white">
            MC-Brush
          </h1>
          <p className="text-xs text-slate-400 mt-1 mb-5">
            Loading textures &amp; 3D world...
          </p>
          <div className="w-52 h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-300 transition-all duration-300"
              style={{ width: `${bootProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Fullscreen 3D Viewport */}
      <VoxelEditor
        blocks={blocks}
        brushMode={brushMode}
        onChunkClick={handleChunkClick}
        onSceneReady={handleSceneReady}
      />

      {/* Compact Single-Row Top Bar */}
      <header className="absolute top-3 left-3 right-3 z-20 flex items-center gap-2 pointer-events-none">
        <button
          onClick={() => setMenuOpen(true)}
          aria-label="Open menu"
          className="pointer-events-auto flex items-center gap-2 rounded-xl bg-slate-950/80 backdrop-blur-md px-2.5 py-2 text-slate-100 border border-white/10 shadow-lg active:scale-95 transition"
        >
          <MenuIcon className="w-5 h-5 text-emerald-400" />
          <span className="font-display text-xs font-semibold max-w-[115px] truncate hidden xs:inline sm:inline">
            {activeProject?.name ?? "MC-Brush"}
          </span>
        </button>

        <div className="pointer-events-auto flex items-center gap-1 rounded-xl bg-slate-950/75 backdrop-blur-md px-1.5 py-1.5 border border-white/10 shadow-lg">
          <button
            onClick={() => {
              if (!history.length) return;
              const prev = history[history.length - 1];
              setHistory((h) => h.slice(0, -1));
              updateActiveBlocks(prev, false);
              setStatus("Undid last step");
            }}
            title="Undo"
            className="p-1.5 rounded-lg text-slate-200 hover:bg-slate-800 active:scale-95 transition"
          >
            <UndoIcon className="w-4 h-4" />
          </button>
          <button
            onClick={() => createNewProject()}
            title="New Empty World"
            className="p-1.5 rounded-lg text-emerald-400 hover:bg-slate-800 active:scale-95 transition"
          >
            <PlusIcon className="w-4 h-4" />
          </button>
          <button
            onClick={exportMcFunction}
            title="Export .mcfunction"
            className="p-1.5 rounded-lg text-sky-400 hover:bg-slate-800 active:scale-95 transition"
          >
            <DownloadIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="ml-auto flex items-center gap-2 rounded-xl bg-slate-950/75 backdrop-blur-md px-2.5 py-1.5 border border-white/10 shadow-lg">
          <span
            className={`w-2 h-2 rounded-full ${
              loading
                ? "bg-amber-400 animate-pulse"
                : serverUrl.trim()
                ? "bg-emerald-400"
                : "bg-slate-500"
            }`}
          />
          <span className="text-[11px] font-medium text-slate-200 whitespace-nowrap">
            {loading ? status : `${blocks.length} blk`}
          </span>
        </div>
      </header>

      {/* Slide-out Project & Settings Menu */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 flex">
          <div
            className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="relative z-10 w-[82vw] max-w-[320px] h-full bg-slate-950/95 border-r border-white/10 shadow-2xl flex flex-col p-4">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <LogoIcon className="w-9 h-9" />
                <div>
                  <h2 className="font-display text-base font-bold text-white leading-tight">
                    MC-Brush
                  </h2>
                  <p className="text-[10px] uppercase tracking-wider text-emerald-400 font-medium">
                    AI Architect v3
                  </p>
                </div>
              </div>
              <button
                onClick={() => setMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <CloseIcon />
              </button>
            </div>

            {/* New Project Input */}
            <div className="mb-4">
              <label className="block text-[11px] font-medium text-slate-400 uppercase tracking-wider mb-1.5">
                New World Project
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && createNewProject()}
                  placeholder="Village, Mansion..."
                  className="flex-1 min-w-0 rounded-xl bg-slate-900 border border-white/10 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-400"
                />
                <button
                  onClick={() => createNewProject()}
                  className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-3 py-2 font-display text-xs font-semibold flex items-center gap-1 active:scale-95 transition"
                >
                  <PlusIcon className="w-3.5 h-3.5" />
                  New
                </button>
              </div>
            </div>

            {/* All Projects List */}
            <div className="flex-1 overflow-y-auto no-scrollbar mb-4">
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider mb-2">
                Projects ({projects.length})
              </p>
              <div className="space-y-1.5">
                {projects.map((p) => {
                  const active = p.id === activeProject?.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => switchProject(p.id)}
                      className={`group rounded-xl p-2.5 border transition cursor-pointer flex items-center gap-2 ${
                        active
                          ? "bg-emerald-500/15 border-emerald-400/50"
                          : "bg-slate-900/70 border-white/5 hover:border-white/15"
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <input
                          type="text"
                          value={p.name}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => renameProject(p.id, e.target.value)}
                          className="w-full bg-transparent font-display text-xs font-semibold text-white outline-none truncate"
                        />
                        <p className="text-[10px] text-slate-400">
                          {p.blocks.length} blocks
                        </p>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteProject(p.id);
                        }}
                        title="Delete project"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                      >
                        <TrashIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Server URL */}
            <div className="pt-3 border-t border-white/10 space-y-2.5">
              <div>
                <label className="block text-[11px] font-medium text-slate-400 uppercase tracking-wider mb-1">
                  Kaggle Server URL
                </label>
                <input
                  type="text"
                  value={serverUrl}
                  onChange={(e) => saveServer(e.target.value)}
                  placeholder="https://...trycloudflare.com"
                  className="w-full rounded-xl bg-slate-900 border border-white/10 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    updateActiveBlocks(buildDemoHouse());
                    setMenuOpen(false);
                    setStatus("Loaded demo cottage");
                  }}
                  className="rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 py-2 text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <SparkleIcon className="w-3.5 h-3.5" />
                  Demo
                </button>
                <button
                  onClick={() => {
                    updateActiveBlocks([]);
                    setMenuOpen(false);
                    setStatus("Cleared world");
                  }}
                  className="rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 py-2 text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <TrashIcon className="w-3.5 h-3.5" />
                  Clear
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Compact Mobile-Friendly Bottom Dock */}
      <footer className="absolute bottom-3 left-2 right-2 z-20 flex flex-col items-center gap-1.5 pointer-events-none">
        {/* Horizontally scrollable Role Brush Strip */}
        <div className="pointer-events-auto max-w-full overflow-x-auto no-scrollbar flex items-center gap-1 rounded-2xl bg-slate-950/85 backdrop-blur-md px-2 py-1.5 border border-white/10 shadow-xl">
          {ROLES.map(({ id, label, Icon }) => {
            const active = brushMode === "build" && roleId === id;
            return (
              <button
                key={id}
                onClick={() => {
                  setBrushMode("build");
                  setRoleId(id);
                }}
                className={`shrink-0 flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 font-display text-[11px] font-medium transition active:scale-95 ${
                  active
                    ? "bg-emerald-500 text-slate-950 shadow-sm"
                    : "text-slate-200 hover:bg-slate-800"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            );
          })}
          <button
            onClick={() => setBrushMode(brushMode === "erase" ? "build" : "erase")}
            className={`shrink-0 flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 font-display text-[11px] font-medium transition active:scale-95 ${
              brushMode === "erase"
                ? "bg-rose-500 text-white shadow-sm"
                : "text-rose-300 hover:bg-slate-800"
            }`}
          >
            <EraseIcon className="w-3.5 h-3.5" />
            Erase
          </button>
        </div>

        {/* Horizontally scrollable Style Strip (Brick & Auto never clipped!) */}
        <div className="pointer-events-auto max-w-full overflow-x-auto no-scrollbar flex items-center gap-1 rounded-xl bg-slate-950/80 backdrop-blur-md px-2 py-1 border border-white/10 shadow-lg">
          <span className="shrink-0 text-[9px] font-semibold uppercase tracking-widest text-slate-400 px-1">
            Style
          </span>
          {STYLES.map((st) => (
            <button
              key={st.id}
              onClick={() => setStyleId(st.id)}
              className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium transition active:scale-95 ${
                styleId === st.id
                  ? "bg-amber-400 text-slate-950 font-semibold"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </footer>
    </main>
  );
}
