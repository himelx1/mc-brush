"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { parseBlockString } from "@/lib/blockParser";
import { getBlockGeometry } from "@/lib/blockGeometry";
import { createGrassGroundTexture, getBlockMaterial } from "@/lib/textures";

export interface VoxelBlock {
  x: number;
  y: number;
  z: number;
  id: string; // e.g. "minecraft:oak_stairs[facing=north,half=bottom]"
}

export interface VoxelEditorProps {
  blocks: VoxelBlock[];
  brushMode: "build" | "erase";
  onChunkClick: (chunkX: number, chunkY: number, chunkZ: number) => void;
}

const CHUNK = 8;
const WORLD_SIZE = 96; // 12x12 chunks of open buildable grass land

export default function VoxelEditor({
  blocks,
  brushMode,
  onChunkClick,
}: VoxelEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const blockGroupRef = useRef<THREE.Group | null>(null);
  const hoverBoxRef = useRef<THREE.Mesh | null>(null);
  const onClickRef = useRef(onChunkClick);
  const brushModeRef = useRef(brushMode);

  useEffect(() => {
    onClickRef.current = onChunkClick;
  }, [onChunkClick]);

  useEffect(() => {
    brushModeRef.current = brushMode;
    if (hoverBoxRef.current) {
      const m = hoverBoxRef.current.material as THREE.MeshBasicMaterial;
      m.color.set(brushMode === "erase" ? "#ff4d4f" : "#34d399");
    }
  }, [brushMode]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    // Scene with daylight Minecraft sky feel
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#9fd3f7");
    scene.fog = new THREE.FogExp2("#b8def7", 0.0042);

    const camera = new THREE.PerspectiveCamera(
      50,
      el.clientWidth / el.clientHeight,
      0.1,
      500
    );
    camera.position.set(22, 18, 24);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    el.appendChild(renderer.domElement);

    // Wide smooth zoom in & out!
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.target.set(4, 3, 4);
    controls.minDistance = 4;    // Zoom right up to doors & lanterns
    controls.maxDistance = 150;  // Zoom way out for huge villages
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.update();

    // Lighting: warm sun + cool sky hemisphere bounce
    const hemi = new THREE.HemisphereLight("#dff2ff", "#5c7a3a", 0.95);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight("#fff7e2", 1.35);
    sun.position.set(36, 52, 28);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 160;
    const d = 48;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0008;
    scene.add(sun);

    // Lush grassy ground plane (no ugly floating void or cluttered chunk borders)
    const groundTex = createGrassGroundTexture(WORLD_SIZE);
    const groundGeo = new THREE.PlaneGeometry(WORLD_SIZE * 1.5, WORLD_SIZE * 1.5);
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      color: new THREE.Color("#73b845"),
      roughness: 0.96,
      metalness: 0.0,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.5;
    ground.receiveShadow = true;
    ground.name = "grass_ground";
    scene.add(ground);

    // Container for placed blocks
    const blockGroup = new THREE.Group();
    scene.add(blockGroup);
    blockGroupRef.current = blockGroup;

    // Sleek 8x8x8 ghost brush box (appears only on hover)
    const hoverGeo = new THREE.BoxGeometry(CHUNK, CHUNK, CHUNK);
    const hoverMat = new THREE.MeshBasicMaterial({
      color: "#34d399",
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    const hoverBox = new THREE.Mesh(hoverGeo, hoverMat);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(hoverGeo),
      new THREE.LineBasicMaterial({ color: "#ecfdf5", transparent: true, opacity: 0.75 })
    );
    hoverBox.add(edges);
    hoverBox.visible = false;
    scene.add(hoverBox);
    hoverBoxRef.current = hoverBox;

    // Pointer raycasting for click-to-build chunks
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };
    let targetChunk: [number, number, number] | null = null;

    const computeChunkFromEvent = (ev: PointerEvent): [number, number, number] | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects([ground, ...blockGroup.children], false);
      if (hits.length === 0) return null;

      const hit = hits[0];
      const n = hit.face ? hit.face.normal.clone() : new THREE.Vector3(0, 1, 0);
      const offset = brushModeRef.current === "erase" && hit.object !== ground ? -0.4 : 0.4;
      const p = hit.point.clone().addScaledVector(n, offset);

      const cx = Math.floor(p.x / CHUNK);
      const cy = Math.max(0, Math.floor((p.y + 0.5) / CHUNK));
      const cz = Math.floor(p.z / CHUNK);
      return [cx, cy, cz];
    };

    const onPointerMove = (ev: PointerEvent) => {
      const c = computeChunkFromEvent(ev);
      targetChunk = c;
      if (!c) {
        hoverBox.visible = false;
        return;
      }
      hoverBox.visible = true;
      hoverBox.position.set(
        c[0] * CHUNK + CHUNK / 2 - 0.5,
        c[1] * CHUNK + CHUNK / 2 - 0.5,
        c[2] * CHUNK + CHUNK / 2 - 0.5
      );
    };

    const onPointerDown = (ev: PointerEvent) => {
      downPos = { x: ev.clientX, y: ev.clientY };
    };

    const onPointerUp = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - downPos.x, ev.clientY - downPos.y);
      if (dist > 6) return; // Dragged to orbit/pan, not a click
      const c = computeChunkFromEvent(ev) ?? targetChunk;
      if (c) onClickRef.current(c[0], c[1], c[2]);
    };

    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    const onResize = () => {
      if (!el) return;
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    };
    window.addEventListener("resize", onResize);

    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      controls.dispose();
      renderer.dispose();
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement);
    };
  }, []);

  // Sync voxel blocks into real 3D meshes with textures & shapes
  useEffect(() => {
    const group = blockGroupRef.current;
    if (!group) return;

    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }

    for (const blk of blocks) {
      if (!blk.id || blk.id === "minecraft:air" || blk.id === "air") continue;
      const parsed = parseBlockString(blk.id);
      const geo = getBlockGeometry(parsed);
      const mat = getBlockMaterial(parsed);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(blk.x, blk.y, blk.z);
      mesh.castShadow = !parsed.transparent;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }, [blocks]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full touch-none select-none cursor-crosshair"
    />
  );
}
