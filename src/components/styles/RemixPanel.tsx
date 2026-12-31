"use client";

import { editedProfile, inheritance, type Remix } from "@/lib/styles/look";
import type { LookProfile, Swatch } from "@/lib/styles/lookProfile";
import { LookProfilePanel } from "@/components/styles/LookProfilePanel";
import { RemixSummary, type Video } from "@/components/styles/RemixPicker";

export function RemixPanel({
  look,
  video,
  profile,
  brand,
  status,
  onChange,
  onRefresh,
  onChangeVideo,
}: {
  look: Remix;
  video: Video;
  profile?: LookProfile;
  brand: Swatch[];
  status?: React.ReactNode;
  onChange: (look: Remix) => void;
  onRefresh: (look: Remix) => void;
  onChangeVideo: () => void;
}) {
  const flags = profile && inheritance(look, profile);
  const update = (patch: Partial<Remix>) => onChange({ ...look, profile, inherit: flags, ...patch });
  return (
    <section className="space-y-3" aria-label="Remix from one of my videos">
      <RemixSummary look={look} video={video} onRefresh={onRefresh} onChangeVideo={onChangeVideo} />
      {status ||
        (profile && flags && (
          <>
            <LookProfilePanel
              profile={editedProfile(look, profile)}
              brand={brand}
              selection={{
                flags,
                original: profile,
                edited: (key) => look.overrides?.[key] !== undefined,
                reset: (key) => {
                  const overrides = { ...look.overrides };
                  delete overrides[key];
                  update({ overrides });
                },
                toggle: (key) => update({ inherit: { ...flags, [key]: !flags[key] } }),
                all: (enabled) => update({ inherit: inheritance(look, profile, enabled) }),
              }}
              onChange={(next, key) =>
                update({
                  inherit: { ...flags, [key]: true },
                  overrides: { ...look.overrides, [key]: next[key] },
                })
              }
            />
            <label className="block space-y-1 text-sm font-medium">
              Additional instructions
              <textarea
                className="field resize-y font-normal"
                rows={2}
                maxLength={1500}
                placeholder="Keep the characters, but change their clothing."
                value={look.instructions ?? ""}
                onChange={(event) => update({ instructions: event.target.value })}
              />
            </label>
          </>
        ))}
      <p className="text-xs text-muted-foreground">Your new script determines the story and timing.</p>
    </section>
  );
}
