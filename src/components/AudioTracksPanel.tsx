"use client";

import { useRef, useState } from "react";
import { Upload, Music, Sparkles } from "lucide-react";
import type { ImportedTrack } from "@/lib/audio-engine";
import AudioTrackItem from "./AudioTrackItem";
import AIGenerateDialog from "./AIGenerateDialog";

interface AudioTracksPanelProps {
  tracks: ImportedTrack[];
  isPlaying: boolean;
  onAddTrack: (file: File) => void;
  onVolumeChange: (id: string, volume: number) => void;
  onMuteToggle: (id: string) => void;
  onTrimChange: (id: string, trimStart: number, trimEnd: number) => void;
  onRemove: (id: string) => void;
}

const TRACK_COLORS = [
  "#06b6d4", "#f97316", "#a855f7", "#14b8a6",
  "#e11d48", "#84cc16", "#6366f1", "#f43f5e",
];

export default function AudioTracksPanel({
  tracks,
  isPlaying,
  onAddTrack,
  onVolumeChange,
  onMuteToggle,
  onTrimChange,
  onRemove,
}: AudioTracksPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isAIDialogOpen, setIsAIDialogOpen] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    for (let i = 0; i < files.length; i++) {
      onAddTrack(files[i]);
    }
    // Reset so the same file can be re-imported
    e.target.value = "";
  };

  const handleAIGenerate = (audioFile: File) => {
    onAddTrack(audioFile);
  };

  return (
    <div className="bg-surface rounded-lg border border-border p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Music className="w-4 h-4 text-accent" />
          <h3 className="text-sm font-semibold text-foreground">
            Audio Tracks
            {tracks.length > 0 && (
              <span className="text-xs text-muted ml-1 font-normal">
                ({tracks.length})
              </span>
            )}
          </h3>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          multiple
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsAIDialogOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent/20 hover:bg-accent/30 border border-accent/40 transition-colors text-xs text-accent font-medium"
          >
            <Sparkles className="w-3 h-3" />
            Generate with AI
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent hover:bg-accent-hover transition-colors text-xs text-white font-medium"
          >
            <Upload className="w-3 h-3" />
            Import Audio
          </button>
        </div>
      </div>

      {tracks.length === 0 ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="flex flex-col items-center justify-center py-8 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-accent/40 transition-colors"
        >
          <Upload className="w-6 h-6 text-muted mb-2" />
          <p className="text-xs text-muted">
            Click to import audio files or drag & drop
          </p>
          <p className="text-[10px] text-muted/60 mt-1">
            Supports MP3, WAV, OGG, FLAC, AAC
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2 max-h-[300px] overflow-auto">
          {tracks.map((track) => (
            <AudioTrackItem
              key={track.id}
              track={track}
              isPlaying={isPlaying}
              onVolumeChange={onVolumeChange}
              onMuteToggle={onMuteToggle}
              onTrimChange={onTrimChange}
              onRemove={onRemove}
            />
          ))}
        </div>
      )}

      <AIGenerateDialog
        isOpen={isAIDialogOpen}
        onClose={() => setIsAIDialogOpen(false)}
        onGenerate={handleAIGenerate}
      />
    </div>
  );
}

export { TRACK_COLORS };
