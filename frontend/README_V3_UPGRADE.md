# MC-Brush v3 Frontend Upgrade

Drop these files into your `mc-brush/frontend` folder (replacing the old `components/VoxelEditor.tsx` and `app/page.tsx`).

## What's New
- **Real Minecraft 1.20.1 pixel textures** (nearest-neighbor sharp, loaded from `InventivetalentDev/minecraft-assets` with crisp procedural fallbacks).
- **Real 3D block shapes & states:** stairs (`facing`, `half=top/bottom`), slabs (`top/bottom/double`), doors, trapdoors, glass panes, fences, walls, hanging/standing lanterns, torches, and carpets.
- **Lush grass ground plane** (`96×96` buildable area = `12×12` chunks) with daylight sky & shadows—no floating void or ugly chunk border clutter.
- **Wide smooth zoom:** `minDistance = 4` (right up to doors & lanterns) to `maxDistance = 150` (full village overview).
- **Role & Style brush dock:** matches v3 MaskGIT-3D (`Base`, `Floor`, `Roof`, `Balcony`, `Stairs`, `Ext` + 8 styles).
- **Instant Demo Cottage:** loads right away so you can preview textures, pitched stair roofs, panes, and lanterns even before connecting the live Kaggle server.

## Quick Termux Update Commands
```bash
cd ~/mc-brush/frontend
unzip -o /storage/emulated/0/Download/mc_brush_frontend_v3.zip -d .
cd ~/mc-brush
git add .
git commit -m "Upgrade frontend to v3: real textures, 3D shapes, grass ground, wide zoom, role brushes"
git push
```
Vercel will automatically redeploy `mc-brush.vercel.app` within ~1 minute!
