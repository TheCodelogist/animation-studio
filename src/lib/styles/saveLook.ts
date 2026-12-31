import { checkedJson } from "../browser/saveNotice";
import { writeDraft } from "../browser/sessionDraft";
import { readFiles } from "../browser/client";
import { lookFields, type Look } from "./look";
import type { Brief, RemixSuggestions } from "../projects/createFlow";
import { checkCount, type ReferenceImage } from "../projects/referenceImages";

export type LookDraft = {
  look: Look;
  styleName: string;
  brief: Brief;
  suggestedStyle: boolean;
  remixSuggestions?: RemixSuggestions;
  refs: ReferenceImage[] | null; // null leaves existing references untouched, [] removes all.
};

export async function saveLook(id: string, look: LookDraft) {
  const root = `/api/projects/${id}`;
  if (look.refs) checkCount(look.refs.length);
  await checkedJson(
    await fetch(`${root}/project`, {
      method: "PUT",
      body: JSON.stringify({
        ...lookFields(look.look),
        suggestedStyle: look.suggestedStyle,
        remixSuggestions: look.remixSuggestions,
        styleNotes: look.brief.style,
        setting: look.brief.setting,
        editNotes: look.brief.story,
      }),
    }),
    "Could not save the look.",
  );
  writeDraft(`look-mode:${id}`, null);
  if (look.refs) {
    const retain = look.refs.filter((image) => typeof image === "string");
    const refs = await readFiles(look.refs.filter((image) => typeof image !== "string"));
    await checkedJson(
      await fetch(`${root}/refs`, {
        method: "PUT",
        body: JSON.stringify({ retain, refs }),
      }),
      "Could not save the style references.",
    );
  }
}
