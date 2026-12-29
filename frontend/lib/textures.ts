import * as THREE from "three";
import { ParsedBlock, getTextureUrl } from "./blockParser";

const loader = new THREE.TextureLoader();
loader.setCrossOrigin("anonymous");

const textureCache = new Map<string, THREE.Texture>();
const materialCache = new Map<string, THREE.Material | THREE.Material[]>();

function makeFallbackTexture(hex: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 16, 16);

  // Subtle pixel grain so blocks never look like flat plastic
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

export function loadBlockTexture(texName: string, fallbackHex: string): THREE.Texture {
  const cached = textureCache.get(texName);
  if (cached) return cached;

  const fallback = makeFallbackTexture(fallbackHex);
  textureCache.set(texName, fallback);

  loader.load(
    getTextureUrl(texName),
    (loaded) => {
      loaded.magFilter = THREE.NearestFilter;
      loaded.minFilter = THREE.NearestFilter;
      loaded.generateMipmaps = false;
      loaded.colorSpace = THREE.SRGBColorSpace;
      // Replace image source in-place so already-mounted meshes update instantly
      (fallback as THREE.CanvasTexture).image = loaded.image as HTMLCanvasElement;
      fallback.needsUpdate = true;
    },
    undefined,
    () => {
      // Keep crisp fallback grain texture on load error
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

  const makeMat = (texName: string, tint?: string) =>
    new THREE.MeshStandardMaterial({
      map: loadBlockTexture(texName, b.fallbackColor),
      color: tint ? new THREE.Color(tint) : new THREE.Color("#ffffff"),
      roughness: isGlass ? 0.15 : 0.88,
      metalness: b.name.includes("iron") || b.name.includes("lantern") ? 0.35 : 0.0,
      transparent: b.transparent,
      opacity: isGlass ? 0.62 : 1.0,
      alphaTest: b.transparent && !isGlass ? 0.25 : 0,
      emissive: b.emissive ? new THREE.Color("#ffae33") : new THREE.Color("#000000"),
      emissiveIntensity: b.emissive ? 1.1 : 0,
      side: b.transparent ? THREE.DoubleSide : THREE.FrontSide,
    });

  let mat: THREE.Material | THREE.Material[];
  if (b.textureTop !== b.textureSide && (b.shape === "full" || b.shape === "log")) {
    const sideMat = makeMat(b.textureSide);
    const topMat = makeMat(b.textureTop, isGrass ? "#7cc043" : undefined);
    const botMat = isGrass ? makeMat("dirt") : topMat;
    // BoxGeometry face order: +x, -x, +y, -y, +z, -z
    mat = [sideMat, sideMat, topMat, botMat, sideMat, sideMat];
  } else {
    mat = makeMat(b.textureSide);
  }

  materialCache.set(key, mat);
  return mat;
}

export function createGrassGroundTexture(repeatTiles: number): THREE.Texture {
  const tex = loadBlockTexture("grass_block_top", "#5d9c3f").clone();
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatTiles, repeatTiles);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  // Keep synced once real PNG finishes downloading
  loader.load(getTextureUrl("grass_block_top"), (loaded) => {
    tex.image = loaded.image;
    tex.needsUpdate = true;
  });

  return tex;
}
