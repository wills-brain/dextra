# Dextra website

The public product site for Dextra, written for the people who use it (students and residents). Plain HTML and CSS, no build step. Hosted on Vercel as a static site.

The simulator (Unity) and the trainee web app (scores, replay, attending) live in the `nychackathon` repo and are not part of this site.

## Run locally

```bash
python3 -m http.server 8080   # then open http://localhost:8080
```

## Deploy on Vercel

Import this repo in Vercel. Framework preset: **Other**. Leave the build command and output directory empty; Vercel serves the files from the repo root.

## Files

| File | What |
|---|---|
| `index.html` | Home: headline, the gallbladder case, three features, disclaimer. |
| `simulation.html` | The steps a learner goes through inside the simulator, and what they need. Copy under each heading is a first pass. |
| `media/` | `operate.mp4` and `anatomy.mp4` (silent 8 s loops, `.jpg` posters), rendered offline from the case meshes, not recorded in the headset. `peg-transfer.jpg` is a crop of a simulator screenshot. |
| `motion.js` | Pauses the clips while reduced motion is on. |
| `styles.css` | All styling. Colours, fonts, widths and easing are variables at the top. |

## Rules the copy follows

- Written for users, not buyers. No figures, pricing or insurer material.
- Training only, de-identified scans, "Not for clinical use" on every page and burned into every clip.
- No wording that implies certification, a board assessment or clinical clearance. Records are "simulated".
- No real scores or invented metrics.
- Anatomy is from the TotalSegmentator CT dataset (CC BY 4.0), credited in the footer of both pages.
