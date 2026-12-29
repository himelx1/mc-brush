export type BlockShape =
  | "full"
  | "stair"
  | "slab"
  | "door"
  | "trapdoor"
  | "pane"
  | "fence"
  | "wall"
  | "lantern"
  | "torch"
  | "carpet"
  | "log";

export interface ParsedBlock {
  raw: string;
  name: string;
  props: Record<string, string>;
  shape: BlockShape;
  transparent: boolean;
  emissive?: boolean;
  textureTop: string;
  textureSide: string;
  fallbackColor: string;
}

const TEX_BASE =
  "https://raw.githubusercontent.com/InventivetalentDev/minecraft-assets/1.20.1/assets/minecraft/textures/block";

export function getTextureUrl(texName: string): string {
  return `${TEX_BASE}/${texName}.png`;
}

// Map common block base names to real Minecraft 1.20.1 texture PNG names
const TEX_OVERRIDE: Record<string, { top?: string; side?: string }> = {
  grass_block: { top: "grass_block_top", side: "grass_block_side" },
  dirt: { top: "dirt", side: "dirt" },
  podzol: { top: "podzol_top", side: "podzol_side" },
  spruce_log: { top: "spruce_log_top", side: "spruce_log" },
  oak_log: { top: "oak_log_top", side: "oak_log" },
  dark_oak_log: { top: "dark_oak_log_top", side: "dark_oak_log" },
  birch_log: { top: "birch_log_top", side: "birch_log" },
  acacia_log: { top: "acacia_log_top", side: "acacia_log" },
  jungle_log: { top: "jungle_log_top", side: "jungle_log" },
  stripped_spruce_log: { top: "stripped_spruce_log_top", side: "stripped_spruce_log" },
  stripped_oak_log: { top: "stripped_oak_log_top", side: "stripped_oak_log" },
  stripped_dark_oak_log: { top: "stripped_dark_oak_log_top", side: "stripped_dark_oak_log" },
  spruce_wood: { top: "spruce_log", side: "spruce_log" },
  oak_wood: { top: "oak_log", side: "oak_log" },
  dark_oak_wood: { top: "dark_oak_log", side: "dark_oak_log" },
  birch_wood: { top: "birch_log", side: "birch_log" },
  smooth_stone_slab: { top: "smooth_stone", side: "smooth_stone_slab_side" },
  quartz_block: { top: "quartz_block_top", side: "quartz_block_side" },
  smooth_quartz: { top: "quartz_block_bottom", side: "quartz_block_bottom" },
  sandstone: { top: "sandstone_top", side: "sandstone" },
  barrel: { top: "barrel_top", side: "barrel_side" },
  bookshelf: { top: "oak_planks", side: "bookshelf" },
  crafting_table: { top: "crafting_table_top", side: "crafting_table_front" },
  furnace: { top: "furnace_top", side: "furnace_front" },
};

const COLOR_MAP: Record<string, string> = {
  spruce: "#6e5030",
  dark_oak: "#422b18",
  oak: "#a2824e",
  birch: "#c5b583",
  acacia: "#a85a32",
  jungle: "#a07350",
  mangrove: "#753630",
  cherry: "#e2b2b0",
  stone_brick: "#7a7a7a",
  cobble: "#787878",
  deepslate: "#4b4b50",
  brick: "#965445",
  quartz: "#ebe6dc",
  white_concrete: "#cfd5d6",
  gray_concrete: "#3a3d42",
  light_gray_concrete: "#7d7d73",
  black_concrete: "#14161a",
  glass: "#b8e0f5",
  lantern: "#f5b041",
  glowstone: "#f5d76e",
  grass: "#5d9c3f",
  dirt: "#7c5a3c",
  wool: "#dcdcdc",
  terracotta: "#985e43",
  andesite: "#888888",
  diorite: "#bcbcbc",
  granite: "#966a58",
  iron: "#d4d4d4",
  prismarine: "#5d9b8f",
  copper: "#b56c4d",
};

function guessFallbackColor(name: string): string {
  for (const [k, hex] of Object.entries(COLOR_MAP)) {
    if (name.includes(k)) return hex;
  }
  return "#8a8f98";
}

function baseTextureFromName(name: string): string {
  // Handle shape suffixes that map back to plank/stone base textures
  if (name.endsWith("_stairs") || name.endsWith("_slab") || name.endsWith("_fence") || name.endsWith("_fence_gate") || name.endsWith("_wall")) {
    const stem = name
      .replace(/_(stairs|slab|fence_gate|fence|wall)$/, "");
    if (["oak", "spruce", "dark_oak", "birch", "acacia", "jungle", "mangrove", "cherry", "crimson", "warped", "bamboo"].includes(stem)) {
      return `${stem}_planks`;
    }
    if (stem === "stone_brick") return "stone_bricks";
    if (stem === "mossy_stone_brick") return "mossy_stone_bricks";
    if (stem === "brick") return "bricks";
    if (stem === "mud_brick") return "mud_bricks";
    if (stem === "nether_brick") return "nether_bricks";
    if (stem === "quartz") return "quartz_block_side";
    if (stem === "smooth_quartz") return "quartz_block_bottom";
    if (stem === "red_nether_brick") return "red_nether_bricks";
    if (stem === "polished_blackstone_brick") return "polished_blackstone_bricks";
    if (stem === "deepslate_brick") return "deepslate_bricks";
    if (stem === "deepslate_tile") return "deepslate_tiles";
    return stem;
  }
  if (name.endsWith("_door")) {
    return `${name}_bottom`;
  }
  if (name.endsWith("_pane")) {
    const stem = name.replace(/_pane$/, "");
    return stem === "glass" ? "glass" : stem;
  }
  if (name.endsWith("_carpet")) {
    return name.replace(/_carpet$/, "_wool");
  }
  return name;
}

export function parseBlockString(raw: string): ParsedBlock {
  // Strip namespace prefixes like "minecraft:" or "m:"
  let s = raw.trim();
  s = s.replace(/^(minecraft|m):/, "");

  // Parse optional block state brackets: name[facing=north,half=top]
  let name = s;
  const props: Record<string, string> = {};
  const bStart = s.indexOf("[");
  if (bStart !== -1 && s.endsWith("]")) {
    name = s.slice(0, bStart);
    const inside = s.slice(bStart + 1, -1);
    for (const kv of inside.split(",")) {
      const [k, v] = kv.split("=");
      if (k && v) props[k.trim()] = v.trim();
    }
  }

  let shape: BlockShape = "full";
  let transparent = false;
  let emissive = false;

  if (name.endsWith("_stairs")) shape = "stair";
  else if (name.endsWith("_slab")) shape = "slab";
  else if (name.endsWith("_door")) { shape = "door"; transparent = true; }
  else if (name.endsWith("_trapdoor")) { shape = "trapdoor"; transparent = true; }
  else if (name.endsWith("_pane") || name === "iron_bars") { shape = "pane"; transparent = true; }
  else if (name.endsWith("_fence") || name.endsWith("_fence_gate")) { shape = "fence"; transparent = true; }
  else if (name.endsWith("_wall")) { shape = "wall"; }
  else if (name.includes("lantern")) { shape = "lantern"; transparent = true; emissive = true; }
  else if (name.includes("torch")) { shape = "torch"; transparent = true; emissive = true; }
  else if (name.endsWith("_carpet")) { shape = "carpet"; }
  else if (name.endsWith("_log") || name.endsWith("_stem")) { shape = "log"; }

  if (name.includes("glass") || name.includes("leaves") || name === "water" || name === "ice") {
    transparent = true;
  }
  if (name === "glowstone" || name === "sea_lantern" || name === "shroomlight") {
    emissive = true;
  }

  const ov = TEX_OVERRIDE[name];
  const baseTex = baseTextureFromName(name);

  return {
    raw,
    name,
    props,
    shape,
    transparent,
    emissive,
    textureTop: ov?.top ?? baseTex,
    textureSide: ov?.side ?? baseTex,
    fallbackColor: guessFallbackColor(name),
  };
}
