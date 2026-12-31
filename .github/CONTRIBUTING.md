# Contributing

Thank you for helping. Small, focused pull requests are the easiest to accept. For a larger change, open an issue first.

1. Read the [contributor agreement](CLA.md). The rights to your contribution go to the project owner. You agree by ticking
   the box in the pull request.
2. Set the project up as in the [README](../README.md), then use `npm run dev`.
3. Before you send it: `npm run format`, `npm run lint`, `npm run typecheck` and `npm test`. For a change to the render also `npm run check:render`.
   Add a line to [CHANGELOG.md](../CHANGELOG.md) when a user would notice the change.
4. Add only things that may be passed on, also commercially, and list them in [THIRD_PARTY.md](../THIRD_PARTY.md). No brand
   names, logos or characters of others, no sounds, no videos, no API keys.

Code, comments and texts are in English.

| Folder | |
|---|---|
| `src/app/`, `src/components/` | the pages, the API and their parts |
| `src/lib/` | the work behind them: `core` (database, settings, jobs), `agents`, `projects`, `script`, `sound`, `scene`, `styles` |
| `kit/` | what every scene is built with: stage, camera, light, captions, people |
| `styles/` | the 30 styles; `example/` holds working code that the agent reads |
| `story/` | the script process and its Python checks |
| `samples/` | the finished animations; the app copies each one into `projects/` once |

`kit/`, `styles/` and `story/` are not formatted on purpose: the agents read them while they build a video, and longer files
use more of the user's plan.

Found a security problem? Do not open an issue: see [SECURITY.md](SECURITY.md).
