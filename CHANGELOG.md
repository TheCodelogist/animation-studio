# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), the versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- Settings links to the ElevenLabs API Keys page and lists the permissions needed for narration.
- The README and install guide show how to ask your agent to install Animation Studio.
- The agent name now matches the Google Antigravity CLI. Saved settings and videos still work.

### Fixed

- Left and right arrow keys move the playhead without scrolling the timeline.
- Scene edits survive extra files and changes to protected files. The app tells you which changes it skipped.
- Looking up public libraries such as three.js no longer cancels a scene edit.
- Chat keeps the edited scene and previous effects if new sound effects fail.
- A failed pace check no longer undoes a completed voice recording.

## [1.0.1] - 2027-01-01

### Fixed

- Included the English word list so “Write the script” works on a fresh download.

## [1.0.0] - 2027-01-01

The first version.

### Added

- Turns a topic or a finished script into a narrated three.js animation, with Claude Code, Codex or Gemini as the agent.
- 32 styles, each with one finished sample that renders without an agent.
- Editor with a timeline, camera angles, captions, music, sound effects, a chat and undo.
- Render in 1080p and 4K, and an export of the project files as a ZIP.
- Start files for Windows, macOS and Linux.
