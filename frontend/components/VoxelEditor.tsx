"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { parseBlockString } from "@/lib/blockParser";
import { getBlockGeometry } from "@/lib/blockGeometry";
import {
  createGrassGroundTexture,
  getBlockMaterial,
  getLanternGlassTexture,
  getLanternIronTexture,
} from "@/lib/textures";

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
const WORLD_SIZE = 720;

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

// Multi-part authentic Minecraft lantern (glowing amber body + dark iron cap + hanging chain)
function createLanternMesh(hanging: boolean): THREE.Group {
  const g = new THREE.Group();
  const glowTex = getLanternGlassTexture();
  const ironTex = getLanternIronTexture();

  const bodyMat = new THREE.MeshStandardMaterial({
    map: glowTex,
    roughness: 0.4,
    metalness: 0.2,
    emissive: new THREE.Color("#f59e0b"),
    emissiveMap: glowTex,
    emissiveIntensity: 0.85,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    map: ironTex,
    roughness: 0.65,
    metalness: 0.6,
  });

  const yBase = hanging ? 0.05 : -0.22;

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.38), bodyMat);
  body.position.y = yBase;
  g.add(body);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.26), ironMat);
  cap.position.y = yBase + 0.27;
  g.add(cap);

  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), ironMat);
  rim.position.y = yBase - 0.22;
  g.add(rim);

  if (hanging) {
    const chain = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.08), ironMat);
    chain.position.y = 0.42;
    g.add(chain);
  }

  return g;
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

    // Silky-smooth mobile & desktop camera controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.085;
    controls.rotateSpeed = 0.62;       // Gentle, consistent drag speed
    controls.zoomSpeed = 0.78;         // Smooth pinch & wheel zoom
    controls.panSpeed = 0.75;
    controls.screenSpacePanning = true;
    controls.target.set(4, 3, 4);
    controls.minDistance = 4;
    controls.maxDistance = 175;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controls.update();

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

    // Performance-friendly pointer handling: NO raycasting during drag or pinch-zoom!
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const activePointers = new Set<number>();
    let downPos = { x: 0, y: 0 };
    let moved = false;
    let pinched = false;

    const computeChunkFromEvent = (ev: PointerEvent): [number, number, number] | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects([ground, ...blockGroup.children], true);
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

    const onPointerDown = (ev: PointerEvent) => {
      activePointers.add(ev.pointerId);
      if (activePointers.size > 1) {
        pinched = true;
        hoverBox.visible = false;
        return;
      }
      downPos = { x: ev.clientX, y: ev.clientY };
      (onPointerDown as unknown as { t?: number }).t = performance.now();
      moved = false;
      pinched = false;
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (activePointers.size > 0) {
        if (Math.hypot(ev.clientX - downPos.x, ev.clientY - downPos.y) > 24) {
          moved = true;
          hoverBox.visible = false;
        }
        return; // Skip heavy raycasting while orbiting/pinching!
      }
      // Desktop hover only
      if (ev.pointerType !== "mouse") return;
      const c = computeChunkFromEvent(ev);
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

    const onPointerUp = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - downPos.x, ev.clientY - downPos.y);
      const dt = performance.now() - ((onPointerDown as unknown as { t?: number }).t ?? 0);
      activePointers.delete(ev.pointerId);
      if (ev.isPrimary) activePointers.clear();
      if (pinched) {
        if (activePointers.size === 0) pinched = false;
        return;
      }
      if (!moved && dist <= 24 && dt < 550) {
        const c = computeChunkFromEvent(ev);
        if (c) onClickRef.current(c[0], c[1], c[2]);
      }
    };

    const onPointerCancel = (ev: PointerEvent) => {
      activePointers.delete(ev.pointerId);
      if (activePointers.size === 0) pinched = false;
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointercancel", onPointerCancel);

    const onResize = () => {
      if (!el) return;
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    };
    window.addEventListener("resize", onResize);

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
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointercancel", onPointerCancel);
      controls.dispose();
      renderer.dispose();
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement);
    };
  }, [onSceneReady]);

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

      if (parsed.shape === "lantern") {
        const lMesh = createLanternMesh(parsed.props.hanging === "true");
        lMesh.position.set(blk.x, blk.y, blk.z);
        group.add(lMesh);
      } else {
        const geo = getBlockGeometry(parsed);
        const mat = getBlockMaterial(parsed);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(blk.x, blk.y, blk.z);
        mesh.castShadow = !parsed.transparent;
        mesh.receiveShadow = true;
        group.add(mesh);
      }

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
