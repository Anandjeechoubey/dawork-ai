"use client";

export interface TrackPattern {
  name: string;
  color: string;
  steps: boolean[];
  volume: number;
  muted: boolean;
}

interface SequencerProps {
  tracks: TrackPattern[];
  currentStep: number;
  isPlaying: boolean;
  onToggleStep: (trackIndex: number, stepIndex: number) => void;
  onVolumeChange: (trackIndex: number, volume: number) => void;
  onMuteToggle: (trackIndex: number) => void;
}

export default function Sequencer({
  tracks,
  currentStep,
  isPlaying,
  onToggleStep,
  onVolumeChange,
  onMuteToggle,
}: SequencerProps) {
  return (
    <div className="flex flex-col gap-1">
      {tracks.map((track, trackIdx) => (
        <div key={track.name} className="flex items-center gap-2 px-4 py-1.5">
          <div className="flex items-center gap-2 w-32 shrink-0">
            <button
              onClick={() => onMuteToggle(trackIdx)}
              className={`w-2 h-2 rounded-full shrink-0 ${
                track.muted ? "bg-muted" : ""
              }`}
              style={{ backgroundColor: track.muted ? undefined : track.color }}
              title={track.muted ? "Unmute" : "Mute"}
            />
            <span
              className={`text-xs font-medium truncate ${
                track.muted ? "text-muted line-through" : "text-foreground"
              }`}
            >
              {track.name}
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(track.volume * 100)}
              onChange={(e) =>
                onVolumeChange(trackIdx, Number(e.target.value) / 100)
              }
              className="w-14"
              title={`Volume: ${Math.round(track.volume * 100)}%`}
            />
          </div>

          <div className="flex gap-0.5 flex-1">
            {track.steps.map((active, stepIdx) => (
              <button
                key={stepIdx}
                onClick={() => onToggleStep(trackIdx, stepIdx)}
                className={`h-8 flex-1 rounded-sm transition-all border ${
                  active
                    ? "border-transparent shadow-inner"
                    : stepIdx % 4 === 0
                    ? "bg-surface-2/80 border-border/50 hover:border-border"
                    : "bg-surface-2/40 border-transparent hover:bg-surface-2/70"
                } ${
                  isPlaying && stepIdx === currentStep
                    ? "ring-1 ring-accent/60"
                    : ""
                }`}
                style={
                  active
                    ? {
                        backgroundColor: track.color,
                        opacity: track.muted ? 0.3 : 0.85,
                      }
                    : undefined
                }
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
