"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { CHUNK, ChunkData, blockColorSpec, chunkKey } from "@/lib/brushApi";

const GRID_SIZE = 5;
const MAX_HEIGHT = 4;
const HALF = (GRID_SIZE * CHUNK) / 2;

export interface TapTarget {
  cx: number;
  cy: number;
  cz: number;
  erase: boolean;
}

interface Props {
  chunks: Map<string, ChunkData>;
  toolMode: "build" | "erase";
  busy: boolean;
  onTap: (target: TapTarget) => void;
}

export default function BrushViewport({ chunks, toolMode, busy, onTap }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const voxelGroupRef = useRef<THREE.Group | null>(null);
  const hitGroupRef = useRef<THREE.Group | null>(null);
  const chunksRef = useRef(chunks);
  const toolRef = useRef(toolMode);
  const busyRef = useRef(busy);
  const onTapRef = useRef(onTap);

  chunksRef.current = chunks;
  toolRef.current = toolMode;
  busyRef.current = busy;
  onTapRef.current = onTap;

  // Rebuild instanced blocks whenever chunks map changes
  useEffect(() => {
    const vg = voxelGroupRef.current;
    const hg = hitGroupRef.current;
    if (!vg || !hg) return;

    while (vg.children.length) {
      const obj = vg.children.pop() as THREE.InstancedMesh;
      if (obj.material) (obj.material as THREE.Material).dispose();
    }
    while (hg.children.length) {
      const obj = hg.children.pop() as THREE.Mesh;
      if (obj.material) (obj.material as THREE.Material).dispose();
    }

    const buckets = new Map<string, [number, number, number][]>();
    const hitGeo = new THREE.BoxGeometry(CHUNK, CHUNK, CHUNK);

    chunks.forEach((c) => {
      const ox = c.cx * CHUNK - HALF;
      const oy = c.cy * CHUNK;
      const oz = c.cz * CHUNK - HALF;

      const hit = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.set(ox + CHUNK / 2, oy + CHUNK / 2, oz + CHUNK / 2);
      hit.userData = { isChunk: true, cx: c.cx, cy: c.cy, cz: c.cz };
      hg.add(hit);

      c.blocks.forEach((id, coord) => {
        const [lx, ly, lz] = coord.split(",").map(Number);
        if (!buckets.has(id)) buckets.set(id, []);
        buckets.get(id)!.push([ox + lx + 0.5, oy + ly + 0.5, oz + lz + 0.5]);
      });
    });

    const unitGeo = new THREE.BoxGeometry(0.985, 0.985, 0.985);
    const dummy = new THREE.Object3D();

    buckets.forEach((positions, id) => {
      const spec = blockColorSpec(id);
      const mat = new THREE.MeshStandardMaterial({
        color: spec.color,
        roughness: spec.alpha ? 0.15 : 0.85,
        metalness: 0.04,
        transparent: Boolean(spec.alpha),
        opacity: spec.alpha ?? 1,
        emissive: spec.emissive ?? 0x000000,
        emissiveIntensity: spec.emissive ? 0.55 : 0,
      });
      const inst = new THREE.InstancedMesh(unitGeo, mat, positions.length);
      inst.castShadow = !spec.alpha;
      inst.receiveShadow = true;
      positions.forEach(([x, y, z], i) => {
        dummy.position.set(x, y, z);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      vg.add(inst);
    });
  }, [chunks]);

  // Mount Three.js scene once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);
    scene.fog = new THREE.Fog(0x0b1220, 65, 145);

    const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.5, 300);
    const target = new THREE.Vector3(0, 4, 0);
    let radius = 38;
    let theta = Math.PI * 0.25;
    let phi = Math.PI * 0.31;

    const updateCam = () => {
      phi = Math.max(0.22, Math.min(Math.PI * 0.48, phi));
      radius = Math.max(12, Math.min(85, radius));
      camera.position.set(
        target.x + radius * Math.sin(phi) * Math.sin(theta),
        target.y + radius * Math.cos(phi),
        target.z + radius * Math.sin(phi) * Math.cos(theta)
      );
      camera.lookAt(target);
    };
    updateCam();

    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.9));
    const sun = new THREE.DirectionalLight(0xfff4e0, 0.95);
    sun.position.set(28, 46, 22);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    const ground = new THREE.Mesh(
      new THREE.BoxGeometry(GRID_SIZE * CHUNK + 2, 0.6, GRID_SIZE * CHUNK + 2),
      new THREE.MeshStandardMaterial({ color: 0x1b3b2c, roughness: 0.95 })
    );
    ground.position.set(0, -0.32, 0);
    ground.receiveShadow = true;
    scene.add(ground);

    const tileGeo = new THREE.PlaneGeometry(CHUNK - 0.14, CHUNK - 0.14);
    const pickTiles: THREE.Mesh[] = [];
    for (let cz = 0; cz < GRID_SIZE; cz++) {
      for (let cx = 0; cx < GRID_SIZE; cx++) {
        const tile = new THREE.Mesh(
          tileGeo,
          new THREE.MeshBasicMaterial({
            color: (cx + cz) % 2 === 0 ? 0x26543d : 0x214a35,
            side: THREE.DoubleSide,
          })
        );
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(cx * CHUNK + CHUNK / 2 - HALF, 0.01, cz * CHUNK + CHUNK / 2 - HALF);
        tile.userData = { isGround: true, cx, cz };
        scene.add(tile);
        pickTiles.push(tile);
      }
    }

    const vg = new THREE.Group();
    const hg = new THREE.Group();
    voxelGroupRef.current = vg;
    hitGroupRef.current = hg;
    scene.add(vg);
    scene.add(hg);

    const hoverLine = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(CHUNK + 0.08, CHUNK + 0.08, CHUNK + 0.08)),
      new THREE.LineBasicMaterial({ color: 0x34d399 })
    );
    hoverLine.visible = false;
    scene.add(hoverLine);

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    const computeTarget = (clientX: number, clientY: number): TapTarget | null => {
      const rect = canvas.getBoundingClientRect();
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects([...hg.children, ...pickTiles], false);
      if (!hits.length) return null;
      const h = hits[0];
      const ud = h.object.userData;
      if (toolRef.current === "erase") {
        return ud.isChunk ? { cx: ud.cx, cy: ud.cy, cz: ud.cz, erase: true } : null;
      }
      if (ud.isChunk && h.face) {
        const nx = ud.cx + Math.round(h.face.normal.x);
        const ny = ud.cy + Math.round(h.face.normal.y);
        const nz = ud.cz + Math.round(h.face.normal.z);
        if (nx < 0 || nx >= GRID_SIZE || nz < 0 || nz >= GRID_SIZE || ny < 0 || ny >= MAX_HEIGHT) return null;
        if (chunksRef.current.has(chunkKey(nx, ny, nz))) return null;
        return { cx: nx, cy: ny, cz: nz, erase: false };
      }
      if (ud.isGround) {
        if (chunksRef.current.has(chunkKey(ud.cx, 0, ud.cz))) return null;
        return { cx: ud.cx, cy: 0, cz: ud.cz, erase: false };
      }
      return null;
    };

    let dragging = false;
    let moved = 0;
    let lx = 0, ly = 0;
    let lastPinch = 0;

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      dragging = true;
      moved = 0;
      lx = e.clientX;
      ly = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (dragging) {
        const dx = e.clientX - lx;
        const dy = e.clientY - ly;
        moved += Math.hypot(dx, dy);
        if (moved > 6) {
          theta -= dx * 0.008;
          phi -= dy * 0.007;
          updateCam();
        }
        lx = e.clientX;
        ly = e.clientY;
      } else if (e.pointerType === "mouse") {
        const cell = computeTarget(e.clientX, e.clientY);
        if (cell) {
          hoverLine.visible = true;
          (hoverLine.material as THREE.LineBasicMaterial).color.setHex(cell.erase ? 0xfb7185 : 0x34d399);
          hoverLine.position.set(cell.cx * CHUNK + CHUNK / 2 - HALF, cell.cy * CHUNK + CHUNK / 2, cell.cz * CHUNK + CHUNK / 2 - HALF);
        } else {
          hoverLine.visible = false;
        }
      }
    };
    const onUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (moved < 8 && !busyRef.current) {
        const cell = computeTarget(e.clientX, e.clientY);
        if (cell) onTapRef.current(cell);
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      radius += e.deltaY * 0.03;
      updateCam();
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const d = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        if (lastPinch > 0) {
          radius += (lastPinch - d) * 0.08;
          updateCam();
        }
        lastPinch = d;
      }
    };
    const onTouchEnd = () => { lastPinch = 0; };

    const onResize = () => {
      renderer.setSize(window.innerWidth, window.innerHeight);
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
    };
    onResize();

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("touchmove", onTouchMove, { passive: true });
    canvas.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("resize", onResize);

    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("touchmove", onTouchMove);
      canvas.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
    };
  }, []);

  return <canvas ref={canvasRef} className="fixed inset-0 w-full h-full block cursor-crosshair" />;
}
