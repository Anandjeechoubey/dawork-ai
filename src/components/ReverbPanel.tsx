"use client";

import { Waves } from "lucide-react";
import type { ReverbPreset } from "@/lib/audio-engine";

interface ReverbPanelProps {
  preset: ReverbPreset;
  onPresetChange: (preset: ReverbPreset) => void;
}

const PRESETS: { value: ReverbPreset; label: string; desc: string }[] = [
  { value: "none", label: "Dry", desc: "No reverb" },
  { value: "cathedral", label: "Cathedral", desc: "Large open space" },
  { value: "small-room", label: "Small Room", desc: "Tight intimate space" },
  { value: "hall", label: "Concert Hall", desc: "Medium reverb" },
  { value: "plate", label: "Plate", desc: "Classic plate reverb" },
  { value: "tunnel", label: "Tunnel", desc: "Elongated echo" },
];

export default function ReverbPanel({ preset, onPresetChange }: ReverbPanelProps) {
  return (
    <div className="bg-surface rounded-lg border border-border p-4">
      <div className="flex items-center gap-2 mb-4">
        <Waves className="w-4 h-4 text-accent" />
        <h3 className="text-sm font-semibold text-foreground">Convolution Reverb</h3>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.value}
            onClick={() => onPresetChange(p.value)}
            className={`px-3 py-2 rounded-lg text-left transition-all border ${
              preset === p.value
                ? "bg-accent/20 border-accent text-accent"
                : "bg-surface-2 border-transparent text-foreground hover:border-border"
            }`}
          >
            <div className="text-xs font-semibold">{p.label}</div>
            <div className="text-[10px] text-muted mt-0.5">{p.desc}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
