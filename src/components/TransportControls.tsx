"use client";

import { Play, Square, Volume2 } from "lucide-react";

interface TransportControlsProps {
  isPlaying: boolean;
  tempo: number;
  masterVolume: number;
  onPlay: () => void;
  onStop: () => void;
  onTempoChange: (tempo: number) => void;
  onMasterVolumeChange: (v: number) => void;
  currentStep: number;
  totalSteps: number;
}

export default function TransportControls({
  isPlaying,
  tempo,
  masterVolume,
  onPlay,
  onStop,
  onTempoChange,
  onMasterVolumeChange,
  currentStep,
  totalSteps,
}: TransportControlsProps) {
  return (
    <div className="flex items-center gap-6 px-6 py-3 bg-surface border-b border-border">
      <div className="flex items-center gap-2">
        <button
          onClick={isPlaying ? onStop : onPlay}
          className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
            isPlaying
              ? "bg-danger hover:bg-danger/80"
              : "bg-success hover:bg-success/80"
          }`}
        >
          {isPlaying ? (
            <Square className="w-4 h-4 text-white" />
          ) : (
            <Play className="w-4 h-4 text-white ml-0.5" />
          )}
        </button>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-xs text-muted w-10">BPM</span>
        <input
          type="range"
          min={60}
          max={200}
          value={tempo}
          onChange={(e) => onTempoChange(Number(e.target.value))}
          className="w-28"
        />
        <span className="text-sm font-mono text-foreground w-8">{tempo}</span>
      </div>

      <div className="flex items-center gap-2">
        <Volume2 className="w-4 h-4 text-muted" />
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(masterVolume * 100)}
          onChange={(e) => onMasterVolumeChange(Number(e.target.value) / 100)}
          className="w-24"
        />
        <span className="text-sm font-mono text-foreground w-8">
          {Math.round(masterVolume * 100)}%
        </span>
      </div>

      <div className="flex items-center gap-1 ml-auto">
        {Array.from({ length: totalSteps }).map((_, i) => (
          <div
            key={i}
            className={`w-2 h-2 rounded-full transition-all ${
              i === currentStep && isPlaying
                ? "bg-accent scale-125"
                : i % 4 === 0
                ? "bg-surface-2 border border-border"
                : "bg-surface-2"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
