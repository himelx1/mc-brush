# MC Brush Fullstack (Vercel TSX Frontend + CPU ONNX Server)

Yes — Vercel hosts your **Next.js / React / TSX + Three.js** UI over HTTPS, while a lightweight **CPU server** runs `mc_brush_v2.onnx` (~10–40 ms per click, zero GPU needed).

## 1. Run the CPU Server
Copy your downloaded `mc_brush_v2.onnx` and `vocab_v2.json` into `server/`, then run locally or deploy on Render / Railway / Hugging Face Spaces / Oracle Cloud Always Free:

```bash
cd server
pip install -r requirements.txt
ALLOWED_ORIGINS="https://your-app.vercel.app" uvicorn main:app --host 0.0.0.0 --port 8000
```

If hosting from your own PC/VPS, expose it over **HTTPS** (Vercel blocks plain `http://` calls due to mixed-content rules) using a free **Cloudflare Tunnel** (`cloudflared tunnel --url http://localhost:8000`).

## 2. Connect Your Vercel Frontend
1. Drop `frontend/lib/brushApi.ts` into your Next.js (TSX + Three.js) project.
2. In **Vercel → Project → Settings → Environment Variables**, add:
   - `NEXT_PUBLIC_API_URL` = `https://your-cpu-server-domain.com`
3. Deploy — your browser handles all 3D Three.js rendering, and each brush tap sends a tiny JSON payload (~1 KB) of touching 8×8 neighbor faces to `/predict`.
