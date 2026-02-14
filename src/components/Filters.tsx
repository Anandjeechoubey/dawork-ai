"use client";

import { Activity } from "lucide-react";

interface FiltersProps {
  highpassFreq: number;
  lowpassFreq: number;
  highpassEnabled: boolean;
  lowpassEnabled: boolean;
  onHighpassChange: (freq: number) => void;
  onLowpassChange: (freq: number) => void;
  onHighpassToggle: () => void;
  onLowpassToggle: () => void;
}

function freqToLog(freq: number): number {
  return Math.log2(freq / 20) / Math.log2(20000 / 20) * 100;
}

function logToFreq(val: number): number {
  return 20 * Math.pow(20000 / 20, val / 100);
}

function formatFreq(freq: number): string {
  if (freq >= 1000) return `${(freq / 1000).toFixed(1)}kHz`;
  return `${Math.round(freq)}Hz`;
}

export default function Filters({
  highpassFreq,
  lowpassFreq,
  highpassEnabled,
  lowpassEnabled,
  onHighpassChange,
  onLowpassChange,
  onHighpassToggle,
  onLowpassToggle,
}: FiltersProps) {
  return (
    <div className="bg-surface rounded-lg border border-border p-4">
      <div className="flex items-center gap-2 mb-4">
        <Activity className="w-4 h-4 text-accent" />
        <h3 className="text-sm font-semibold text-foreground">Filters</h3>
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onHighpassToggle}
            className={`px-2 py-1 rounded text-[10px] font-bold tracking-wider transition-colors ${
              highpassEnabled
                ? "bg-accent text-white"
                : "bg-surface-2 text-muted"
            }`}
          >
            HP
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={freqToLog(highpassFreq)}
            onChange={(e) => onHighpassChange(logToFreq(Number(e.target.value)))}
            className="flex-1"
            disabled={!highpassEnabled}
          />
          <span className="text-xs font-mono text-muted w-16 text-right">
            {formatFreq(highpassFreq)}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onLowpassToggle}
            className={`px-2 py-1 rounded text-[10px] font-bold tracking-wider transition-colors ${
              lowpassEnabled
                ? "bg-accent text-white"
                : "bg-surface-2 text-muted"
            }`}
          >
            LP
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={freqToLog(lowpassFreq)}
            onChange={(e) => onLowpassChange(logToFreq(Number(e.target.value)))}
            className="flex-1"
            disabled={!lowpassEnabled}
          />
          <span className="text-xs font-mono text-muted w-16 text-right">
            {formatFreq(lowpassFreq)}
          </span>
        </div>
      </div>
    </div>
  );
}
