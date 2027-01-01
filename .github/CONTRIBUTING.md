# Contributing

Thank you for helping. Small pull requests with one purpose are the easiest to review. If you are planning something bigger, please [report the bug](https://github.com/TheCodelogist/animation-studio/issues/new?template=bug_report.yml) or [request the feature](https://github.com/TheCodelogist/animation-studio/issues/new?template=feature_request.yml) first so we can talk about it.

1. Read the [contributor agreement](https://github.com/TheCodelogist/animation-studio/blob/main/.github/CLA.md). It assigns the rights to your contribution to the project owner, and you agree to it by ticking the box in the pull request.
2. Set up the project as described in the [README](https://github.com/TheCodelogist/animation-studio/blob/main/README.md) and start it with `npm run dev`.
3. Before you open the pull request, run `npm run format`, `npm run lint`, `npm run typecheck` and `npm test`. If you changed the rendering, run `npm run check:render` as well.
4. If users will notice your change, add a line to [CHANGELOG.md](https://github.com/TheCodelogist/animation-studio/blob/main/CHANGELOG.md).

Only add material that others may use and share, including commercially, and list it in [THIRD_PARTY.md](https://github.com/TheCodelogist/animation-studio/blob/main/THIRD_PARTY.md). Please don't add brand names, logos, characters that belong to someone else, recordings, videos or API keys.

Code, comments and texts are in English.

## Where things are

| Folder                        | What is in it                                                                                            |
| ----------------------------- | -------------------------------------------------------------------------------------------------------- |
| `src/app/`, `src/components/` | The pages, the API routes and the interface                                                              |
| `src/lib/`                    | The logic: `core` (database, settings, jobs), `agents`, `projects`, `script`, `sound`, `scene`, `styles` |
| `kit/`                        | The building blocks of every scene: stage, camera, light, captions, people                               |
| `styles/`                     | The 32 styles. The code in `example/` is what the agent learns a style from.                             |
| `story/`                      | How a script is written, and the Python checks it has to pass                                            |
| `samples/`                    | The finished animations. The app copies each one into `projects/` once.                                  |
| `website/`                    | The website and its guide. Start it with `npm install` and `npm run dev` in that folder.                 |

Prettier skips `kit/`, `styles/` and `story/` on purpose. The agents read these files while they work, and longer files would use up more of the user's plan.

If you found a security problem, please don't open an issue. [SECURITY.md](https://github.com/TheCodelogist/animation-studio/blob/main/.github/SECURITY.md) explains how to report it.
