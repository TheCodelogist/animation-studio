# Voice, music and effects

## The narrator

Sign in to ElevenLabs, open [Developers → API Keys](https://elevenlabs.io/app/developers/api-keys) and create a key. New keys are restricted by default.

- For narration, turn on **Text to Speech**, **Voices: Read** and **Models: Read**.
- To time the words in your own recording, turn on **Forced Alignment**.
- To generate effects or music with ElevenLabs, turn on **Sound Effects** or **Music** as needed.

Paste the key in [**Settings**](/screens/settings) and [choose a voice](/screens/create#narrator). You can use your own cloned voice too, if your ElevenLabs account has one.

Without a key, the app estimates how long each word takes. You get captions, music and effects, but nobody speaks. You can add a key later and make the voice then.

### Record the voice again

If you make the voice again for a finished scene, the app asks what should happen:

|                                         |                                                                                                             |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Natural pace** (recommended)          | The voice is read at its own speed, and the scene is stretched or squeezed to follow it. Takes seconds.     |
| **Fit the voice to the scene**          | Each sentence is made up to 20% faster or slower, so that it fits its old place. The scene doesn't change. |
| **Only some sentences**                 | You tick the sentences and can give each one a tone, such as "serious" or "warm".                           |
| **Rebuild the scene for the new voice** | The agent writes the scene again. This takes a while and uses your plan.                                    |

Keep the same sentence count for the first two options. With no previous recording, even a single tick records the whole script. Only Eleven v3 and v4 use tone notes. [Check the voice options and costs](../screens/editor#voice-and-timing) before you start.

## Sound effects

[Compare the three sound sources in the editor.](/screens/editor#sound-effects)

The scene tells the app when something happens: a pencil touches paper, a door closes. The effects are placed on those moments. You choose where the sounds come from:

| Source                              | Cost    |                                                                    |
| ----------------------------------- | ------- | ------------------------------------------------------------------ |
| **Offline sound library** (default) | Free    | Made by code on your computer. Sounds it cannot make are left out. |
| **Openverse**                       | Free    | Real recordings from an open archive                               |
| **ElevenLabs**                      | Credits | Generated from a description                                       |

On the timeline you can drag an effect to move it, drag its ends to cut it, or remove it with ×.

## Background music

[See the music controls and cost estimates.](/screens/editor#background-music)

Choose an offline loop by its mood, let the app look for a track on Openverse, have ElevenLabs compose one for the length of your video, or upload your own file (MP3, WAV or M4A up to 60 MB). **Lower the music while the narrator speaks** is a good idea in almost every case.

::: warning Credits for music
Some Openverse tracks must be credited. The editor then shows the line you should copy into the description of your video. If you upload a file, make sure you may use it.
:::

## Volume

Click the volume of a lane to change all its clips, or a single clip to change only that one. 100% is the usual loudness for that kind of sound, because the app measures every file. So you rarely need to touch it.
