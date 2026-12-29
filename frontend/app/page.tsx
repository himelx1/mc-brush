"use client";

import { useEffect, useRef, useState } from "react";
import BrushViewport, { TapTarget } from "@/components/BrushViewport";
import {
  ChunkData,
  blockKey,
  buildSeedStarterChunk,
  checkHealth,
  chunkKey,
  exportMCFunction,
  extractNeighborFaces,
  predictChunk,
} from "@/lib/brushApi";

const DEFAULT_API = process.env.NEXT_PUBLIC_API_URL || "";

export default function HomePage() {
  const [chunks, setChunks] = useState<Map<string, ChunkData>>(() => new Map());
  const [history, setHistory] = useState<Map<string, ChunkData>[]>([]);
  const [toolMode, setToolMode] = useState<"build" | "erase">("build");
  const [serverUrl, setServerUrl] = useState(DEFAULT_API);
  const [status, setStatus] = useState<"idle" | "ok" | "err">("idle");
  const [statusMsg, setStatusMsg] = useState("Paste Kaggle URL");
  const [solidThresh, setSolidThresh] = useState(0.48);
  const [temperature, setTemperature] = useState(0.9);
  const [busy, setBusy] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  };

  // Load saved server URL from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("mc_brush_server_url");
      if (saved) {
        setServerUrl(saved);
        void testConnection(saved);
      } else if (DEFAULT_API) {
        void testConnection(DEFAULT_API);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const testConnection = async (urlToTest: string) => {
    const clean = urlToTest.trim().replace(/\/$/, "");
    if (!clean) {
      setStatus("idle");
      setStatusMsg("Paste Kaggle URL");
      return;
    }
    setStatusMsg("Checking...");
    const res = await checkHealth(clean);
    if (res.ok) {
      setStatus("ok");
      setStatusMsg(`Live (${res.vocabSize ?? "?"} blocks)`);
      try { localStorage.setItem("mc_brush_server_url", clean); } catch {}
      showToast("Connected to Kaggle AI server!");
    } else {
      setStatus("err");
      setStatusMsg(res.error || "Offline");
    }
  };

  const cloneMap = (m: Map<string, ChunkData>) => {
    const copy = new Map<string, ChunkData>();
    m.forEach((v, k) => copy.set(k, { cx: v.cx, cy: v.cy, cz: v.cz, blocks: new Map(v.blocks) }));
    return copy;
  };

  const handleTap = async (target: TapTarget) => {
    if (target.erase) {
      setHistory((h) => [...h.slice(-24), cloneMap(chunks)]);
      const next = cloneMap(chunks);
      next.delete(chunkKey(target.cx, target.cy, target.cz));
      setChunks(next);
      showToast("Removed chunk");
      return;
    }

    if (!serverUrl.trim()) {
      setShowSettings(true);
      showToast("Paste your Kaggle trycloudflare.com URL first");
      return;
    }

    setBusy(true);
    try {
      const neighbors = extractNeighborFaces(chunks, target.cx, target.cy, target.cz);
      const t0 = performance.now();
      const blocks = await predictChunk(serverUrl, neighbors, solidThresh, temperature);
      const ms = Math.round(performance.now() - t0);

      const newBlocks = new Map<string, string>();
      blocks.forEach((b) => newBlocks.set(blockKey(b.x, b.y, b.z), b.id));

      setHistory((h) => [...h.slice(-24), cloneMap(chunks)]);
      const next = cloneMap(chunks);
      next.set(chunkKey(target.cx, target.cy, target.cz), {
        cx: target.cx, cy: target.cy, cz: target.cz, blocks: newBlocks,
      });
      setChunks(next);

      const modeLabel = neighbors.down
        ? "Top floor"
        : (neighbors.west || neighbors.east || neighbors.north || neighbors.south)
          ? "Side wing"
          : "New base";
      showToast(`${modeLabel}: ${blocks.length} blocks (${ms} ms)`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Prediction failed");
      setStatus("err");
      setStatusMsg("Disconnected");
    } finally {
      setBusy(false);
    }
  };

  const handleSeedBase = () => {
    setHistory((h) => [...h.slice(-24), cloneMap(chunks)]);
    const next = cloneMap(chunks);
    next.set(chunkKey(1, 0, 2), buildSeedStarterChunk(1, 0, 2));
    setChunks(next);
    showToast("Seeded starter house — now tap beside or on top with AI!");
  };

  const handleExport = () => {
    const lines = exportMCFunction(chunks);
    if (!lines.length) {
      showToast("Nothing to export yet");
      return;
    }
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "mc_brush_ai_build.mcfunction";
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${lines.length} setblock commands`);
  };

  let totalBlocks = 0;
  chunks.forEach((c) => { totalBlocks += c.blocks.size; });

  return (
    <main className="relative w-full h-full overflow-hidden">
      <BrushViewport chunks={chunks} toolMode={toolMode} busy={busy} onTap={handleTap} />

      {/* Top Header */}
      <header className="fixed top-3 left-3 right-3 flex items-center justify-between gap-2 z-20 pointer-events-none">
        <div className="glass rounded-2xl px-3 py-2 flex items-center gap-2 pointer-events-auto shadow-lg">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 font-bold text-xs">
            8×8
          </div>
          <div className="leading-tight">
            <div className="text-xs font-semibold text-white">MC Brush AI</div>
            <button
              type="button"
              onClick={() => setShowSettings((s) => !s)}
              className="flex items-center gap-1.5 text-[11px] text-slate-300 hover:text-white"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  status === "ok" ? "bg-emerald-400" : status === "err" ? "bg-rose-400" : "bg-amber-400"
                }`}
              />
              <span>{statusMsg}</span>
            </button>
          </div>
        </div>

        <div className="glass rounded-2xl px-3 py-2 flex items-center gap-3 text-xs pointer-events-auto shadow-lg">
          <div className="text-center">
            <div className="text-[10px] uppercase text-slate-400">Chunks</div>
            <div className="font-semibold text-white tabular-nums">{chunks.size}</div>
          </div>
          <div className="w-px h-5 bg-slate-700" />
          <div className="text-center">
            <div className="text-[10px] uppercase text-slate-400">Blocks</div>
            <div className="font-semibold text-emerald-300 tabular-nums">{totalBlocks.toLocaleString()}</div>
          </div>
          <button
            type="button"
            onClick={() => setShowSettings((s) => !s)}
            className="ml-1 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium"
          >
            Server
          </button>
        </div>
      </header>

      {/* Server Settings Drawer */}
      {showSettings && (
        <div className="fixed top-20 left-3 right-3 sm:left-auto sm:w-96 glass rounded-2xl p-4 z-30 shadow-2xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">Kaggle AI Server Settings</span>
            <button type="button" onClick={() => setShowSettings(false)} className="text-slate-400 hover:text-white text-sm">✕</button>
          </div>
          <div className="flex gap-2">
            <input
              type="url"
              value={serverUrl}
              onChange={(e) => setServerUrl(e.target.value)}
              placeholder="https://xxxx.trycloudflare.com"
              className="flex-1 rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
            />
            <button
              type="button"
              onClick={() => void testConnection(serverUrl)}
              className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold"
            >
              Connect
            </button>
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Solid Threshold</span>
              <span className="tabular-nums">{solidThresh.toFixed(2)}</span>
            </div>
            <input
              type="range" min="0.25" max="0.75" step="0.01"
              value={solidThresh}
              onChange={(e) => setSolidThresh(parseFloat(e.target.value))}
              className="w-full accent-emerald-400"
            />
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Temperature</span>
              <span className="tabular-nums">{temperature.toFixed(2)}</span>
            </div>
            <input
              type="range" min="0.4" max="1.5" step="0.05"
              value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 glass rounded-full px-4 py-1.5 text-xs text-emerald-200 shadow-lg z-40 whitespace-nowrap">
          {toast}
        </div>
      )}

      {/* Busy Indicator */}
      {busy && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 glass rounded-full px-4 py-1.5 text-xs text-amber-200 shadow-lg z-30">
          Predicting chunk on Kaggle CPU...
        </div>
      )}

      {/* Bottom Dock */}
      <footer className="fixed bottom-3 left-3 right-3 flex justify-center z-20 pointer-events-none">
        <div className="glass rounded-2xl p-1.5 flex items-center gap-1.5 pointer-events-auto shadow-xl overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setToolMode("build")}
            className={`px-3 py-2 rounded-xl text-xs whitespace-nowrap transition ${
              toolMode === "build" ? "bg-emerald-500 text-slate-950 font-semibold" : "text-slate-300 hover:text-white"
            }`}
          >
            AI Brush
          </button>
          <button
            type="button"
            onClick={() => setToolMode("erase")}
            className={`px-3 py-2 rounded-xl text-xs whitespace-nowrap transition ${
              toolMode === "erase" ? "bg-rose-500 text-white font-semibold" : "text-slate-300 hover:text-white"
            }`}
          >
            Erase
          </button>
          <button
            type="button"
            onClick={handleSeedBase}
            className="px-2.5 py-2 rounded-xl text-xs font-medium text-amber-300 hover:bg-amber-500/15 whitespace-nowrap"
          >
            Seed Base
          </button>
          <button
            type="button"
            disabled={!history.length}
            onClick={() => {
              setChunks(history[history.length - 1]);
              setHistory((h) => h.slice(0, -1));
            }}
            className="px-2.5 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white disabled:opacity-35"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={() => {
              if (!chunks.size) return;
              setHistory((h) => [...h.slice(-24), cloneMap(chunks)]);
              setChunks(new Map());
            }}
            className="px-2.5 py-2 rounded-xl text-xs font-medium text-rose-300 hover:bg-rose-500/15"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="px-3 py-2 rounded-xl text-xs font-semibold bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 whitespace-nowrap"
          >
            Export .mcfunction
          </button>
        </div>
      </footer>
    </main>
  );
}
