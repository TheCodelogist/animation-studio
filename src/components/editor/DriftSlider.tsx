"use client";
import { useRef } from "react";

// strength of a hold's gentle drift (a slow sideways sway around the subject): 0 % = a perfectly still camera, 100 % = a clear sway
export function DriftSlider({
  value,
  onChange,
  onCommit,
}: {
  value: number;
  onChange: (v: number) => void;
  onCommit?: (before: number) => void;
}) {
  // one undo step per drag or key press
  const start = useRef<number | null>(null);
  const begin = () => {
    start.current ??= value;
  };
  const end = () => {
    if (start.current != null && start.current !== value) onCommit?.(start.current);
    start.current = null;
  };
  return (
    <label
      className="flex items-center gap-2 text-xs"
      title="Like a camera held by hand: it slides slowly side to side around what it looks at and gently zooms in and back out, so the shot never looks frozen. 0 % keeps it perfectly still."
    >
      <span className="font-medium">Gentle drift</span>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={value}
        className="w-28 accent-primary"
        aria-label="Gentle drift strength"
        onPointerDown={begin}
        onKeyDown={begin}
        onChange={(e) => onChange(+e.target.value)}
        onPointerUp={end}
        onKeyUp={end}
      />
      <span className="w-10 text-right font-mono tabular-nums text-muted-foreground">
        {value ? `${value}%` : "Off"}
      </span>
    </label>
  );
}
