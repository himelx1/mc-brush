"""FastAPI CPU inference server for mc_brush_v2.onnx"""
import json
import os
from typing import List, Optional
import numpy as np
import onnxruntime as ort
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

MODEL_PATH = os.getenv("MODEL_PATH", "mc_brush_v2.onnx")
VOCAB_PATH = os.getenv("VOCAB_PATH", "vocab_v2.json")
ALLOWED_ORIGINS = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "*").split(",")]

with open(VOCAB_PATH, "r", encoding="utf-8") as f:
    VOCAB: List[str] = json.load(f)
BLOCK_TO_ID = {b: i for i, b in enumerate(VOCAB)}

session = ort.InferenceSession(MODEL_PATH, providers=["CPUExecutionProvider"])

app = FastAPI(title="MC Brush AI API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


class NeighborFaces(BaseModel):
    west: Optional[List[List[str]]] = None   # 8x8 [y][z] from neighbor's x=7
    east: Optional[List[List[str]]] = None   # 8x8 [y][z] from neighbor's x=0
    north: Optional[List[List[str]]] = None  # 8x8 [y][x] from neighbor's z=7
    south: Optional[List[List[str]]] = None  # 8x8 [y][x] from neighbor's z=0
    down: Optional[List[List[str]]] = None   # 8x8 [z][x] from neighbor's y=7
    up: Optional[List[List[str]]] = None     # 8x8 [z][x] from neighbor's y=0


class PredictRequest(BaseModel):
    neighbors: NeighborFaces
    solid_threshold: float = 0.48
    temperature: float = 0.9


def encode_face(face: Optional[List[List[str]]]):
    ids = np.zeros((8, 8), dtype=np.int64)
    if face is None:
        return ids, False
    for r in range(8):
        for c in range(8):
            ids[r, c] = BLOCK_TO_ID.get(face[r][c], 0)
    return ids, True


@app.get("/health")
def health():
    return {"status": "ok", "vocab_size": len(VOCAB)}


@app.post("/predict")
def predict(req: PredictRequest):
    shell_ids = np.zeros((1, 10, 10, 10), dtype=np.int64)
    shell_msk = np.zeros((1, 10, 10, 10), dtype=np.float32)

    mapping = [
        (req.neighbors.west,  (slice(1, 9), slice(1, 9), 0)),
        (req.neighbors.east,  (slice(1, 9), slice(1, 9), 9)),
        (req.neighbors.north, (slice(1, 9), 0, slice(1, 9))),
        (req.neighbors.south, (slice(1, 9), 9, slice(1, 9))),
        (req.neighbors.down,  (0, slice(1, 9), slice(1, 9))),
        (req.neighbors.up,    (9, slice(1, 9), slice(1, 9))),
    ]
    for face, sl in mapping:
        arr, ok = encode_face(face)
        if ok:
            shell_ids[0][sl] = arr
            shell_msk[0][sl] = 1.0

    logits = session.run(["logits"], {"shell_ids": shell_ids, "shell_mask": shell_msk})[0][0]
    logits = logits / max(0.1, req.temperature)
    logits -= logits.max(axis=0, keepdims=True)
    probs = np.exp(logits)
    probs /= probs.sum(axis=0, keepdims=True)

    p_solid = 1.0 - probs[0]
    best_solid = np.argmax(probs[1:], axis=0) + 1
    out = np.where(p_solid >= req.solid_threshold, best_solid, 0)

    blocks = []
    for y in range(8):
        for z in range(8):
            for x in range(8):
                bid = int(out[y, z, x])
                if bid > 0:
                    blocks.append({"x": x, "y": y, "z": z, "id": VOCAB[bid]})

    return {"blocks": blocks, "count": len(blocks)}
