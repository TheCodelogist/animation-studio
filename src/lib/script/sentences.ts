// The narration's sentences, the same split for the voice (src/lib/sound/voice.ts) and the editor's "only some sentences" choice.
// A sentence ends at . ! ? followed by a space or the end; a point between digits (0.5, 3.25) does not end one.
export const sentencesOf = (text: string) =>
  text
    .replace(/\s+/g, " ")
    .match(/(?:[^.!?]|[.!?](?!\s|$|["')\]]))+[.!?]+["')\]]*|(?:[^.!?]|[.!?](?!\s|$))+$/g)
    ?.map((x) => x.trim())
    .filter(Boolean) ?? [text];
