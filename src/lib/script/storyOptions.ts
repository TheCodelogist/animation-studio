// Shared with src/lib/script/story.ts so the Create page doesn't bundle the server-side writer.
// Typical clean runs. Fact checks, repairs and repeated rounds can add calls.
export const SCRIPT_CALLS = { lite: 2, fast: 18, thorough: 26 } as const;

export const METHOD_DESCRIPTIONS: Record<string, string> = {
  standard: "When a fix seems obvious, show it failing before revealing what actually solves the problem.",
  coaster: "For a near miss, show the danger unfolding and reveal the hidden safety device that stops it.",
  mystery: "Start with a puzzling result and use visible clues to rule out a wrong guess and uncover the cause.",
  countdown:
    "When seconds matter, follow the ticking clock through a failed attempt and show how narrowly the deadline is met.",
  "what-if":
    "Explore an imaginary change by following its real scientific consequences, one surprising step at a time.",
  race: "For a competition with changing leaders, follow the lead changes and comebacks until the winner emerges.",
  versus: "Test two choices side by side on the same measure to reveal a surprising winner or hidden cost.",
  scale: "Make a huge or tiny number feel real by comparing it with familiar things before revealing the true figure.",
  myth: "When evidence challenges a popular belief, put it to the test and explain why it falls short.",
  transformation: "For a dramatic change over time, start with the result and rewind to find the turning point.",
  journey: "Explain a complex system by tracking one thing, like a drop of water, past obstacles to its destination.",
  parts: "For a device or body with a puzzling part, put the pieces together to show why that part matters.",
  steps: "Show how raw material becomes a finished product, pausing at the tricky step that makes it possible.",
  character: "Follow someone making an odd choice until a real test shows why it was smart.",
  twist: "Tell a true story in order when one final fact can change the meaning of everything that came before.",
  ladder: "To explore a limit, raise one quantity like speed or heat in steps until the rules change.",
  ranking: "For a ranked list, count down with one memorable fact per entry and save first place for last.",
  pov: "Put the viewer in a tense situation and show what happens when they follow their instincts.",
  origin: "Trace an odd everyday detail back through history to show why it still exists.",
  paradox: "When two facts seem to contradict each other, uncover the missing detail that makes both true.",
};
