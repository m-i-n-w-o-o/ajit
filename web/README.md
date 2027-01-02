# AJIT v3.2 — Web MVP

Vite + TypeScript + Three.js prototype for the first 3D slice. The existing root-level
2.5D deployment files are left untouched; this project lives under `web/`.

## Local preview

```powershell
cd web
npm install
npm run dev
```

Open the printed local URL on desktop. For an iPhone on the same Wi-Fi, use the computer's
LAN address and the Vite port. The GitHub Pages preview is planned at
`/ajit/preview/v3-phase1/` and should only be published from an approved PR/workflow.

## Current slice

- Procedural original 3D miniature world with a 260 m boundary, central protected plaza,
  open resource shop and bank, mountain edge, and 50 modular family plots.
- Original chibi player rendered as a hierarchical 3D model, with procedural idle, walk,
  run, jump, mining, backpack, and seven emote poses.
- Desktop keyboard/mouse and mobile virtual joystick, camera drag, and pinch zoom.
- Local prototype resource loop and single-brick plot building. Social/backend actions are
  deliberately disabled until Supabase configuration and server functions are reviewed.

The local resource loop is a visual/gameplay prototype, not an authoritative multiplayer economy.
