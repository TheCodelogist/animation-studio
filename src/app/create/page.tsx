"use client";
// Create Animation: your idea (or your script) + format + length -> the agent writes the script
// -> you review it and choose how to make the scenes with an optional animation brief -> Generate.
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Shell } from "@/components/ui/Shell";
import { createLook } from "@/lib/styles/look";
import { Composer } from "@/components/create/Composer";
import { Flow } from "@/components/create/Flow";

export default function Page() {
  return (
    <Suspense>
      <Create />
    </Suspense>
  );
}

function Create() {
  const params = useSearchParams();
  const project = params.get("project");
  if (project)
    return (
      <Shell title="Create Animation" subtitle="Review your script and look before building the animation.">
        <div className="mx-auto max-w-5xl px-3 py-4 sm:px-6 sm:py-8">
          <Flow key={project} id={project} />
        </div>
      </Shell>
    );
  return <Composer look={createLook(params)} />;
}
