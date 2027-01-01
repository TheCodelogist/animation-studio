# Settings and brand kit

[See every field in Settings and the brand kit.](/screens/settings)

## Your agent

![The agent settings](/shots/settings.jpg)

The **default agent** writes the scripts and builds the scenes. For each agent you can set:

- **Script model.** A script takes many small calls. A small, fast model is usually enough here and saves much of your plan.
- **Animation model.** This one writes the scene. Use the best model you have. It makes the biggest difference to the result.
- **Reasoning effort.** With **Auto**, the app decides for each step.
- **Automatic scene review rounds.** After building a scene, the agent looks at it and corrects it once or twice. Two rounds look better and use more of your plan.

**Run a tiny test** sends one small request, to see whether the agent answers.

## Keys

The [ElevenLabs key](/guide/sound#the-narrator) is stored in `settings.local.json` in the folder of the app. It never appears on the screen again, apart from the last four characters, and it isn't part of the git repository.

## Brand kit

Under **Settings → Brand kit** you can add:

- **Your name and logo.** A PNG with a transparent background works best. If you like, it appears on the last shot of every new video.
- **About you and your videos.** One or two sentences on what you do and who watches. The agent reads them before each script and scene.
- **Colours.** Give each colour a role, such as main shapes, background or text. New scenes use these colours, drawn the way the chosen style draws.

The brand kit applies to new scenes. Existing videos stay as they are.

## Where your things are

|                       |                                                                                    |
| --------------------- | ---------------------------------------------------------------------------------- |
| `projects/`           | One folder per video: script, voice, scene, versions and the MP4                   |
| `data/`               | The database, your logo and your saved styles, with a daily backup of the database |
| `settings.local.json` | Your keys                                                                          |

To move to another computer, install the app there and copy these three.
