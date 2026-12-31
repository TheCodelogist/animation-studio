# Third-party parts

What this app contains or downloads that somebody else made. Everything here may be used and passed on, also commercially.
`test/licences.test.ts` fails when a package with another kind of licence, or a picture of unknown origin, gets in.

## In this repository

| Part | Where | Licence |
|---|---|---|
| 3D objects, 360 degree photographs, scanned surfaces (Poly Haven) | `kit/models/`, `kit/panorama/`, `kit/photo/` | CC0 1.0 |
| 3D people and motion clips (Microsoft Rocketbox) | `kit/people/` | MIT, `kit/people/LICENSE.md` |
| 13 font families | `kit/fonts.js` | SIL OFL 1.1 and Apache 2.0, `kit/fonts/LICENSE.md` |
| Code of the themed style examples (explainer-video) | `styles/newgen-*/reference/` | MIT, `styles/THIRD_PARTY.md` |
| Text of the contributor agreement (Harmony Agreements 1.0, adapted) | `.github/CLA.md` | CC BY 3.0 |
| English word list (SCOWL) | `story/data/` | free for any use with its notice, `LICENSE-english_10k.txt` |

## Downloaded on your computer when the app is installed

| Part | Licence |
|---|---|
| npm packages (`package-lock.json`): Next.js, React, three.js, Playwright, Lucide and what they need | MIT, ISC, Apache 2.0, BSD, 0BSD; `caniuse-lite` CC BY 4.0 (build only) |
| `sharp` / `libvips`, an optional part of Next.js | Apache 2.0 / LGPL 3.0 |
| [ffmpeg](https://github.com/shaka-project/static-ffmpeg-binaries) with x264, downloaded by `scripts/get-ffmpeg.mjs` | GPL 3.0 or later. The app starts it as a separate program and does not contain it. Whoever hands out a ready-made package **with** `node_modules` also hands out ffmpeg and must follow the GPL for it (licence text and source code) |
| Chromium (Playwright), or your own Google Chrome | BSD and others / Google's terms |

## Services and voices

- The voices built into macOS and Windows are not used: Apple does not allow them in videos that are shared. Narration needs your own ElevenLabs key (a paid plan for commercial videos).
- Music and effects found through Openverse are CC0, public domain or CC BY. CC BY needs a credit: the app writes it into the video's file and shows the line to put in the description.
