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
| `styles.css` | All styling. Colours, type, spacing and radii are variables at the top. |

## Design

The look follows the Dextra design system (claude.ai artifact "Surgical Sim Design System"; tokens in its `project/tokens.json`). Change a value there first, then copy it into `styles.css`.

- Inter only. Neutral greys do the work: one white panel inset 8px on a `#F7F7F7` frame, 1px 8% borders, no shadows.
- One ink button per page. Teal (`brand`) is used only for links here, since the site shows no pass or met states.
- Light by default; dark follows the visitor's system setting with the system's dark values. Clips always sit on the dark `scene` colour.
- "Not for clinical use" appears at 13px or larger in each page header and in the footer.
- Two choices the system does not cover, because it was written for the app: the page headline is larger than the app's 22px ceiling (32 to 48px, in the style of the system's cover), and buttons and nav links grow to 44px on touch screens, as the system asks for a touch build.

## Rules the copy follows

- Written for users, not buyers. No figures, pricing or insurer material.
- Training only, de-identified scans, "Not for clinical use" on every page and burned into every clip.
- No wording that implies certification, a board assessment or clinical clearance. Records are "simulated".
- No real scores or invented metrics.
- Anatomy is from the TotalSegmentator CT dataset (CC BY 4.0), credited in the footer of both pages.
