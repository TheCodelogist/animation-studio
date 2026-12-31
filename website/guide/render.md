# Render and export

![The render window](/shots/render.jpg)

## Render the video

Press [**Render**](/screens/editor#render) and choose the quality:

|           | Vertical    | Wide        |                                                                 |
| --------- | ----------- | ----------- | --------------------------------------------------------------- |
| **1080p** | 1080 × 1920 | 1920 × 1080 | About 2½ minutes for a one-minute video                         |
| **4K**    | 2160 × 3840 | 3840 × 2160 | Three to four times as long, and a file about four times as big |

All videos have 30 frames per second. Rendering uses your graphics card and costs nothing. You can work on something else meanwhile.

If you close the app during a render, the next render continues from where it stopped. If you only changed the sound, the pictures are used again and the new file is ready in seconds.

::: tip
Render in 1080p until you are happy with the video. Then do it once in 4K. YouTube gives 4K uploads a better picture quality, even for people who watch in 1080p.
:::

## Download

**Download** gives you the 1080p file, the 4K file or the project files.

## Project files

**Project files (ZIP)** is for people who want to go on in another program:

| In the ZIP                                 |                                                              |
| ------------------------------------------ | ------------------------------------------------------------ |
| `layers/video_clean.mp4`                   | The video without captions and sound                         |
| `layers/voice.wav`, `music.wav`, `sfx.wav` | One file for each kind of sound, already at the right volume |
| `layers/captions.srt`                      | The subtitles                                                |
| Stills                                     | Full-size pictures for a thumbnail                           |
| `source/`                                  | The code of the scene                                        |
| `player/`                                  | A small page that plays the scene without the app            |

Put everything at zero on a 30 fps timeline in Premiere Pro, DaVinci Resolve or CapCut, and it fits together. `README.md` in the ZIP explains the rest.

## Free disk space

[**File cleanup**](/screens/library#file-cleanup) lists the finished videos and what they take up. You can delete the MP4 and keep the project, because you can always render it again. **Delete the whole animation…** removes everything.
