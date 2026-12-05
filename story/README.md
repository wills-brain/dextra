# Dextra story page

A short scroll-driven page: the training problem in 3D, "What if…", then Dex, the teddy mascot, presenting a case and helping inside the simulation. The scroll mechanics follow cubytechnologies.com (sticky full-screen scenes driven by scroll, slides drifting with a dotted progress line, a blur-to-focus question). The look follows the Dextra design system (same tokens as `../styles.css`).

## Run

```bash
cd story
npm install
npm run dev        # http://localhost:5174
npm run build      # static output in story/dist
```

On Vercel, add a second project from this repo with **Root Directory** `story` (framework preset Vite). The main site at the repo root is unchanged.

## How it is built

| Part | Library | File |
|---|---|---|
| Smooth scroll | `lenis` | `src/main.jsx` |
| Section progress, drift, blur, fades | `motion` (`useScroll`, `useTransform`) | `src/sections/*.jsx`, `useSection.js` |
| One fixed 3D canvas for every scene | `@react-three/fiber`, `@react-three/drei` | `src/three/Stage.jsx` |
| Camera flight per section, background, fog | custom | `src/three/Director.jsx`, `world.js` |
| Clay ambient occlusion | `@react-three/postprocessing` (N8AO) | `Stage.jsx` |
| Scanned operating room, "Your 3D OR" lettering, trainee cohort | glTF scan + three primitives | `OperatingRoom.jsx`, `OrSign.jsx`, `Cohort.jsx` |
| Real CT slice to 3D anatomy, laparoscopic view | case_001 CT and meshes | `Anatomy.jsx`, `LapTools.jsx` |
| Dex mascot (flat animated SVG) and speech boxes | `motion` | `TeddyLayer.jsx`, `MeetDex.jsx`, `InSim.jsx` |

Scroll state lives in one mutable store (`src/scroll.js`); the 3D reads it every frame, so scrolling never re-renders React. Copy and every figure with its source are in `src/content.js`; each problem slide shows its short citations at the bottom, linked to the source.

`dev-*.html` pages preview single scenes (`npm run dev`, then open `/dev-or.html`, `/dev-anatomy.html`, `/dev-page.html`). They are not built.

## Credits and licences

The page itself shows no credits (they are given aloud when presenting). If the page is published, put these back on screen.

- Operating room: "Charité University Hospital - Operating Room" by Digital Surgery, [Sketchfab](https://sketchfab.com/3d-models/charite-university-hospital-operating-room-fa63aa330e1048a7ab7e63a54845c6c3), CC BY-NC 4.0 (non-commercial: replace before any commercial use). File: `public/models/environment.glb`.
- Anatomy and the CT slice (`public/media/ct_case001.png`, subject s0306): [TotalSegmentator CT dataset](https://doi.org/10.5281/zenodo.10047292), Wasserthal et al., University Hospital Basel, CC BY 4.0. Duct and artery meshes modelled by hand for teaching.
- The patient in Dex's case vignette is fictional; the CT is a real de-identified scan. Training only, not for clinical use.
