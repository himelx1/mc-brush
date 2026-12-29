import * as THREE from "three";
import { ParsedBlock } from "./blockParser";

// Helper to merge simple BoxGeometries into one geometry without extra deps
function mergeBoxes(boxes: Array<{ sx: number; sy: number; sz: number; px: number; py: number; pz: number }>): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vertexOffset = 0;

  for (const b of boxes) {
    const g = new THREE.BoxGeometry(b.sx, b.sy, b.sz);
    g.translate(b.px, b.py, b.pz);
    const pos = g.getAttribute("position");
    const nrm = g.getAttribute("normal");
    const uv = g.getAttribute("uv");
    const idx = g.getIndex();

    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normals.push(nrm.getX(i), nrm.getY(i), nrm.getZ(i));
      uvs.push(uv.getX(i), uv.getY(i));
    }
    if (idx) {
      for (let i = 0; i < idx.count; i++) {
        indices.push(idx.getX(i) + vertexOffset);
      }
    }
    vertexOffset += pos.count;
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  out.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  out.setIndex(indices);
  return out;
}

const geoCache = new Map<string, THREE.BufferGeometry>();

function facingYaw(facing?: string): number {
  switch (facing) {
    case "south": return Math.PI;
    case "east":  return -Math.PI / 2;
    case "west":  return Math.PI / 2;
    case "north":
    default:      return 0;
  }
}

export function getBlockGeometry(b: ParsedBlock): THREE.BufferGeometry {
  const half = b.props.half ?? "bottom";
  const type = b.props.type ?? "bottom";
  const facing = b.props.facing ?? "north";
  const open = b.props.open === "true";
  const hanging = b.props.hanging === "true";

  const key = `${b.shape}|${half}|${type}|${facing}|${open}|${hanging}`;
  const cached = geoCache.get(key);
  if (cached) return cached;

  let geo: THREE.BufferGeometry;

  switch (b.shape) {
    case "stair": {
      // Real L-shape stair: base slab + half-width back step
      const isTop = half === "top";
      const baseY = isTop ? 0.25 : -0.25;
      const stepY = isTop ? -0.25 : 0.25;
      geo = mergeBoxes([
        { sx: 1, sy: 0.5, sz: 1, px: 0, py: baseY, pz: 0 },
        { sx: 1, sy: 0.5, sz: 0.5, px: 0, py: stepY, pz: -0.25 },
      ]);
      geo.rotateY(facingYaw(facing));
      break;
    }

    case "slab": {
      if (type === "double") {
        geo = new THREE.BoxGeometry(1, 1, 1);
      } else {
        const yOff = type === "top" || half === "top" ? 0.25 : -0.25;
        geo = new THREE.BoxGeometry(1, 0.5, 1);
        geo.translate(0, yOff, 0);
      }
      break;
    }

    case "door": {
      geo = new THREE.BoxGeometry(1, 1, 0.18);
      geo.translate(0, 0, open ? -0.41 : 0.41);
      geo.rotateY(facingYaw(facing));
      break;
    }

    case "trapdoor": {
      if (open) {
        geo = new THREE.BoxGeometry(1, 1, 0.16);
        geo.translate(0, 0, -0.42);
        geo.rotateY(facingYaw(facing));
      } else {
        geo = new THREE.BoxGeometry(1, 0.16, 1);
        geo.translate(0, half === "top" ? 0.42 : -0.42, 0);
      }
      break;
    }

    case "pane": {
      geo = new THREE.BoxGeometry(1, 1, 0.125);
      geo.rotateY(facingYaw(facing));
      break;
    }

    case "fence": {
      geo = mergeBoxes([
        { sx: 0.26, sy: 1, sz: 0.26, px: 0, py: 0, pz: 0 },
        { sx: 1, sy: 0.18, sz: 0.12, px: 0, py: 0.22, pz: 0 },
        { sx: 1, sy: 0.18, sz: 0.12, px: 0, py: -0.18, pz: 0 },
      ]);
      break;
    }

    case "wall": {
      geo = mergeBoxes([
        { sx: 0.5, sy: 1, sz: 0.5, px: 0, py: 0, pz: 0 },
        { sx: 1, sy: 0.85, sz: 0.36, px: 0, py: -0.075, pz: 0 },
      ]);
      break;
    }

    case "lantern": {
      const y = hanging ? 0.1 : -0.2;
      geo = mergeBoxes([
        { sx: 0.38, sy: 0.44, sz: 0.38, px: 0, py: y, pz: 0 },
        { sx: 0.24, sy: 0.12, sz: 0.24, px: 0, py: y + 0.28, pz: 0 },
        ...(hanging ? [{ sx: 0.1, sy: 0.28, sz: 0.1, px: 0, py: 0.38, pz: 0 }] : []),
      ]);
      break;
    }

    case "torch": {
      geo = new THREE.BoxGeometry(0.14, 0.62, 0.14);
      geo.translate(0, -0.19, 0);
      break;
    }

    case "carpet": {
      geo = new THREE.BoxGeometry(1, 0.0625, 1);
      geo.translate(0, -0.46875, 0);
      break;
    }

    case "full":
    case "log":
    default:
      geo = new THREE.BoxGeometry(1, 1, 1);
      break;
  }

  geoCache.set(key, geo);
  return geo;
}
