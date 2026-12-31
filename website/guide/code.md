# Working on the code

The app is a [Next.js](https://nextjs.org) project in TypeScript. It has no separate server and no cloud part.

## Set up

```bash
git clone https://github.com/TheCodelogist/animation-studio.git
cd animation-studio
npm install
npx playwright install chromium
npm run dev
```

## Checks

| Command                                               | What it does                                                |
| ----------------------------------------------------- | ----------------------------------------------------------- |
| `npm run lint`, `npm run typecheck`, `npm run format` | ESLint, TypeScript in strict mode, Prettier                 |
| `npm test`                                            | Runs the tests. They use fake agents, so they cost nothing. |
| `npm run check:render`                                | Renders a short video with sound                            |

GitHub runs the first two rows for every pull request. The render check is started by hand and runs on Windows, Linux and macOS.

## Where things are

| Folder                        |                                                                                                          |
| ----------------------------- | -------------------------------------------------------------------------------------------------------- |
| `src/app/`, `src/components/` | The pages, the API routes and the interface                                                              |
| `src/lib/`                    | The logic: `core` (database, settings, jobs), `agents`, `projects`, `script`, `sound`, `scene`, `styles` |
| `kit/`                        | The building blocks of every [scene](./scene)                                                            |
| `styles/`                     | The 30 styles                                                                                            |
| `story/`                      | How a script is written, and the Python checks it has to pass                                            |
| `samples/`                    | The finished animations you can open in [**Samples**](/screens/library)                                  |
| `website/`                    | This website                                                                                             |

## What happens when you press Generate

1. `src/app/api/projects/[id]/[action]` receives the request and starts a job. A video runs one job at a time.
2. `src/lib/sound` makes the voice and stores the time of each word.
3. `src/lib/agents` starts the command-line program of your agent with a prompt. The prompt contains the script, the timing, the style with its example code and the rules of the kit.
4. The agent writes the scene. `src/lib/scene` opens it in a browser with [Playwright](https://playwright.dev), collects errors and takes pictures, and the agent corrects what is wrong.
5. The app compares the folder with its state before the job, reverts files the agent had no business with, and saves the scene as a new version.

Rendering is the same browser again. The app sets the time to each frame, takes the picture and passes it on to ffmpeg.

## Add a style

A style is an entry in `styles/styles.json` with a name, a group and a prompt. The strongest part is the `example`: a folder with a finished scene. The agent learns far more from good code than from a description.

1. Make a video that looks the way the style should look.
2. Copy its `scene/` into `styles/<your-style>/example/`.
3. Add the entry and describe materials, light, movement and colours in the prompt.
4. Make two videos about different subjects with it. If both look right, the style works.

## Send a change

Small pull requests with one purpose are the easiest to review. For something bigger, please open an issue first. [CONTRIBUTING.md](https://github.com/TheCodelogist/animation-studio/blob/main/.github/CONTRIBUTING.md) explains the steps and the contributor agreement.
