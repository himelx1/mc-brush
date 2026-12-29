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
  id: string;
}

export interface VoxelEditorProps {
  blocks: VoxelBlock[];
  brushMode: "build" | "erase";
  onChunkClick: (chunkX: number, chunkY: number, chunkZ: number) => void;
  onSceneReady?: () => void;
}

const CHUNK = 8;
const WORLD_SIZE = 720; // Massive seamless horizon so you never see land edges

function createSkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(460, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color("#5ca9e6") },
      midColor: { value: new THREE.Color("#a8d8f8") },
      horizonColor: { value: new THREE.Color("#d9f0fc") },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = mix(horizonColor, midColor, smoothstep(-0.02, 0.28, h));
        col = mix(col, topColor, smoothstep(0.28, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

export default function VoxelEditor({
  blocks,
  brushMode,
  onChunkClick,
  onSceneReady,
}: VoxelEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const blockGroupRef = useRef<THREE.Group | null>(null);
  const lightGroupRef = useRef<THREE.Group | null>(null);
  const hoverBoxRef = useRef<THREE.Mesh | null>(null);
  const onClickRef = useRef(onChunkClick);
  const brushModeRef = useRef(brushMode);
  const readyFiredRef = useRef(false);

  useEffect(() => {
    onClickRef.current = onChunkClick;
  }, [onChunkClick]);

  useEffect(() => {
    brushModeRef.current = brushMode;
    if (hoverBoxRef.current) {
      const m = hoverBoxRef.current.material as THREE.MeshBasicMaterial;
      m.color.set(brushMode === "erase" ? "#f43f5e" : "#10b981");
    }
  }, [brushMode]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#cbe8fa");
    // Horizon fog matches sky dome so grass blends smoothly into infinity with zero visible edge
    scene.fog = new THREE.Fog("#d2ecfb", 85, 340);

    scene.add(createSkyDome());

    const camera = new THREE.PerspectiveCamera(
      50,
      el.clientWidth / el.clientHeight,
      0.1,
      600
    );
    camera.position.set(20, 15, 22);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    el.appendChild(renderer.domElement);

    // Wide smooth zoom in/out with generous camera distance
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.target.set(4, 3, 4);
    controls.minDistance = 3.5;
    controls.maxDistance = 190;
    controls.maxPolarAngle = Math.PI / 2 - 0.035;
    controls.update();

    // Daylight hemisphere + crisp sunlight shadows
    const hemi = new THREE.HemisphereLight("#e5f4ff", "#4d6b30", 0.92);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight("#fff6df", 1.38);
    sun.position.set(38, 54, 30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 175;
    const d = 56;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0007;
    scene.add(sun);

    // Endless lush grass plane fading cleanly into horizon fog
    const groundTex = createGrassGroundTexture(WORLD_SIZE, () => {
      if (!readyFiredRef.current) {
        readyFiredRef.current = true;
        onSceneReady?.();
      }
    });
    const groundGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE);
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      color: new THREE.Color("#74b644"),
      roughness: 0.96,
      metalness: 0.0,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.5;
    ground.receiveShadow = true;
    ground.name = "grass_ground";
    scene.add(ground);

    const blockGroup = new THREE.Group();
    scene.add(blockGroup);
    blockGroupRef.current = blockGroup;

    const lightGroup = new THREE.Group();
    scene.add(lightGroup);
    lightGroupRef.current = lightGroup;

    // Subtle 8x8x8 hover ghost brush
    const hoverGeo = new THREE.BoxGeometry(CHUNK, CHUNK, CHUNK);
    const hoverMat = new THREE.MeshBasicMaterial({
      color: "#10b981",
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    const hoverBox = new THREE.Mesh(hoverGeo, hoverMat);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(hoverGeo),
      new THREE.LineBasicMaterial({ color: "#ecfdf5", transparent: true, opacity: 0.65 })
    );
    hoverBox.add(edges);
    hoverBox.visible = false;
    scene.add(hoverBox);
    hoverBoxRef.current = hoverBox;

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

      return [
        Math.floor(p.x / CHUNK),
        Math.max(0, Math.floor((p.y + 0.5) / CHUNK)),
        Math.floor(p.z / CHUNK),
      ];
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
      if (dist > 6) return;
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

    // Fallback ready trigger so loading screen never stalls
    const fallbackTimer = window.setTimeout(() => {
      if (!readyFiredRef.current) {
        readyFiredRef.current = true;
        onSceneReady?.();
      }
    }, 900);

    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      clearTimeout(fallbackTimer);
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      controls.dispose();
      renderer.dispose();
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement);
    };
  }, [onSceneReady]);

  // Sync blocks and warm local point lights for lanterns/torches
  useEffect(() => {
    const group = blockGroupRef.current;
    const lights = lightGroupRef.current;
    if (!group || !lights) return;

    while (group.children.length > 0) group.remove(group.children[0]);
    while (lights.children.length > 0) lights.remove(lights.children[0]);

    let addedLights = 0;
    for (const blk of blocks) {
      if (!blk.id || blk.id === "minecraft:air" || blk.id === "air") continue;
      const parsed = parseBlockString(blk.id);
      const geo = getBlockGeometry(parsed);
      const mat = getBlockMaterial(parsed);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(blk.x, blk.y, blk.z);
      mesh.castShadow = !parsed.transparent && parsed.shape !== "lantern";
      mesh.receiveShadow = true;
      group.add(mesh);

      // Real warm local glow around lanterns & torches (capped at 10 for mobile smoothness)
      if ((parsed.shape === "lantern" || parsed.shape === "torch") && addedLights < 10) {
        const pt = new THREE.PointLight("#ffbe55", 5.5, 9, 1.8);
        pt.position.set(blk.x, blk.y, blk.z);
        lights.add(pt);
        addedLights++;
      }
    }
  }, [blocks]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full touch-none select-none cursor-crosshair"
    />
  );
}
