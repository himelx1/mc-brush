import * as THREE from "three";
import { ParsedBlock, getTextureUrl } from "./blockParser";

const loader = new THREE.TextureLoader();
loader.setCrossOrigin("anonymous");

const textureCache = new Map<string, THREE.Texture>();
const materialCache = new Map<string, THREE.Material | THREE.Material[]>();

let lanternGlassTex: THREE.CanvasTexture | null = null;
let lanternIronTex: THREE.CanvasTexture | null = null;

function makeFallbackTexture(hex: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 16, 16);

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const shade = ((x * 73 + y * 139) % 19) - 9;
      ctx.fillStyle = shade > 0 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.07)";
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Custom crisp pixel-art lantern face (iron frame + warm glowing amber glass pane)
export function getLanternGlassTexture(): THREE.CanvasTexture {
  if (lanternGlassTex) return lanternGlassTex;
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext("2d")!;

  // Dark iron outer frame
  ctx.fillStyle = "#2b2f36";
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = "#3c434d";
  ctx.fillRect(1, 1, 14, 1);
  ctx.fillRect(1, 14, 14, 1);

  // Warm lantern amber glass glow inside frame
  ctx.fillStyle = "#d97706";
  ctx.fillRect(2, 2, 12, 12);
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(3, 3, 10, 10);
  ctx.fillStyle = "#fcd34d";
  ctx.fillRect(5, 5, 6, 7);
  ctx.fillStyle = "#fef3c7";
  ctx.fillRect(6, 7, 4, 4);

  // Vertical iron mullion bars
  ctx.fillStyle = "#272b31";
  ctx.fillRect(2, 2, 1, 12);
  ctx.fillRect(13, 2, 1, 12);
  ctx.fillRect(2, 2, 12, 1);
  ctx.fillRect(2, 13, 12, 1);

  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  lanternGlassTex = tex;
  return tex;
}

export function getLanternIronTexture(): THREE.CanvasTexture {
  if (lanternIronTex) return lanternIronTex;
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#2a2e35";
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = "#474f5c";
  ctx.fillRect(2, 2, 12, 12);
  ctx.fillStyle = "#1f2329";
  ctx.fillRect(5, 5, 6, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  lanternIronTex = tex;
  return tex;
}

export function loadBlockTexture(
  texName: string,
  fallbackHex: string,
  onReady?: () => void
): THREE.Texture {
  const cached = textureCache.get(texName);
  if (cached) {
    onReady?.();
    return cached;
  }

  const fallback = makeFallbackTexture(fallbackHex);
  textureCache.set(texName, fallback);

  loader.load(
    getTextureUrl(texName),
    (loaded) => {
      loaded.magFilter = THREE.NearestFilter;
      loaded.minFilter = THREE.NearestFilter;
      loaded.generateMipmaps = false;
      loaded.colorSpace = THREE.SRGBColorSpace;
      (fallback as THREE.CanvasTexture).image = loaded.image as HTMLCanvasElement;
      fallback.needsUpdate = true;
      onReady?.();
    },
    undefined,
    () => {
      onReady?.();
    }
  );

  return fallback;
}

export function getBlockMaterial(b: ParsedBlock): THREE.Material | THREE.Material[] {
  const key = `${b.name}|${b.textureTop}|${b.textureSide}|${b.transparent}|${b.emissive}`;
  const cached = materialCache.get(key);
  if (cached) return cached;

  const isGlass = b.name.includes("glass");
  const isGrass = b.name === "grass_block";
  const isLantern = b.shape === "lantern";

  if (isLantern) {
    const glowTex = getLanternGlassTexture();
    const ironTex = getLanternIronTexture();
    const sideMat = new THREE.MeshStandardMaterial({
      map: glowTex,
      roughness: 0.45,
      metalness: 0.25,
      emissive: new THREE.Color("#f59e0b"),
      emissiveMap: glowTex,
      emissiveIntensity: 0.85,
    });
    const capMat = new THREE.MeshStandardMaterial({
      map: ironTex,
      roughness: 0.65,
      metalness: 0.6,
    });
    const mat = [sideMat, sideMat, capMat, capMat, sideMat, sideMat];
    materialCache.set(key, mat);
    return mat;
  }

  const makeMat = (texName: string, tint?: string) =>
    new THREE.MeshStandardMaterial({
      map: loadBlockTexture(texName, b.fallbackColor),
      color: tint ? new THREE.Color(tint) : new THREE.Color("#ffffff"),
      roughness: isGlass ? 0.15 : 0.88,
      metalness: b.name.includes("iron") ? 0.4 : 0.0,
      transparent: b.transparent,
      opacity: isGlass ? 0.62 : 1.0,
      alphaTest: b.transparent && !isGlass ? 0.25 : 0,
      emissive: b.emissive ? new THREE.Color("#ffae33") : new THREE.Color("#000000"),
      emissiveIntensity: b.emissive ? 0.65 : 0,
      side: b.transparent ? THREE.DoubleSide : THREE.FrontSide,
    });

  let mat: THREE.Material | THREE.Material[];
  if (b.textureTop !== b.textureSide && (b.shape === "full" || b.shape === "log")) {
    const sideMat = makeMat(b.textureSide);
    const topMat = makeMat(b.textureTop, isGrass ? "#7cc043" : undefined);
    const botMat = isGrass ? makeMat("dirt") : topMat;
    mat = [sideMat, sideMat, topMat, botMat, sideMat, sideMat];
  } else {
    mat = makeMat(b.textureSide);
  }

  materialCache.set(key, mat);
  return mat;
}

export function createGrassGroundTexture(
  repeatTiles: number,
  onReady?: () => void
): THREE.Texture {
  const tex = loadBlockTexture("grass_block_top", "#5d9c3f", onReady).clone();
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatTiles, repeatTiles);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  loader.load(
    getTextureUrl("grass_block_top"),
    (loaded) => {
      tex.image = loaded.image;
      tex.needsUpdate = true;
      onReady?.();
    },
    undefined,
    () => onReady?.()
  );

  return tex;
}
