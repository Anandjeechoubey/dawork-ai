"use client";

import { useEffect, useRef, useCallback, useState } from "react";
import WaveSurfer from "wavesurfer.js";
import { Volume2, VolumeX, Trash2, Scissors } from "lucide-react";
import type { ImportedTrack } from "@/lib/audio-engine";

interface AudioTrackItemProps {
  track: ImportedTrack;
  isPlaying: boolean;
  onVolumeChange: (id: string, volume: number) => void;
  onMuteToggle: (id: string) => void;
  onTrimChange: (id: string, trimStart: number, trimEnd: number) => void;
  onRemove: (id: string) => void;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = (seconds % 60).toFixed(1);
  return `${m}:${s.padStart(4, "0")}`;
}

export default function AudioTrackItem({
  track,
  isPlaying,
  onVolumeChange,
  onMuteToggle,
  onTrimChange,
  onRemove,
}: AudioTrackItemProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WaveSurfer | null>(null);
  const [ready, setReady] = useState(false);
  const [trimMode, setTrimMode] = useState(false);
  const [dragging, setDragging] = useState<"start" | "end" | null>(null);

  // Initialize wavesurfer
  useEffect(() => {
    if (!containerRef.current) return;

    const ws = WaveSurfer.create({
      container: containerRef.current,
      waveColor: track.color + "88",
      progressColor: track.color,
      cursorColor: "#60a5fa",
      cursorWidth: 1,
      height: 64,
      barWidth: 2,
      barGap: 1,
      barRadius: 2,
      normalize: true,
      interact: false,
      url: track.url,
      backend: "WebAudio",
    });

    ws.on("ready", () => {
      setReady(true);
    });

    wsRef.current = ws;

    return () => {
      ws.destroy();
      wsRef.current = null;
      setReady(false);
    };
    // Only re-init on id/url change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track.id, track.url]);

  // Sync play/pause with global transport
  useEffect(() => {
    const ws = wsRef.current;
    if (!ws || !ready) return;

    if (isPlaying && !track.muted) {
      // Seek to trim start and play the trimmed region
      const duration = ws.getDuration();
      if (duration > 0) {
        ws.setTime(track.trimStart);
        ws.setVolume(track.volume);
        ws.play();
      }
    } else {
      ws.pause();
      ws.setTime(track.trimStart);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, ready]);

  // Enforce trim end: stop when playback reaches trimEnd
  useEffect(() => {
    const ws = wsRef.current;
    if (!ws || !ready) return;

    const onTimeUpdate = (currentTime: number) => {
      if (currentTime >= track.trimEnd) {
        ws.pause();
        ws.setTime(track.trimStart);
      }
    };

    ws.on("timeupdate", onTimeUpdate);
    return () => {
      ws.un("timeupdate", onTimeUpdate);
    };
  }, [ready, track.trimStart, track.trimEnd]);

  // Update volume reactively
  useEffect(() => {
    const ws = wsRef.current;
    if (!ws || !ready) return;
    ws.setVolume(track.muted ? 0 : track.volume);
  }, [track.volume, track.muted, ready]);

  // Trim handle drag logic
  const handleTrimDrag = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!dragging || !containerRef.current || !ready) return;
      const ws = wsRef.current;
      if (!ws) return;
      const rect = containerRef.current.getBoundingClientRect();
      const duration = ws.getDuration();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const time = ratio * duration;

      if (dragging === "start") {
        const newStart = Math.min(time, track.trimEnd - 0.1);
        onTrimChange(track.id, Math.max(0, newStart), track.trimEnd);
      } else {
        const newEnd = Math.max(time, track.trimStart + 0.1);
        onTrimChange(track.id, track.trimStart, Math.min(duration, newEnd));
      }
    },
    [dragging, ready, track.id, track.trimStart, track.trimEnd, onTrimChange]
  );

  const handleMouseUp = useCallback(() => {
    setDragging(null);
  }, []);

  useEffect(() => {
    if (dragging) {
      const up = () => setDragging(null);
      window.addEventListener("mouseup", up);
      return () => window.removeEventListener("mouseup", up);
    }
  }, [dragging]);

  const duration = ready && wsRef.current ? wsRef.current.getDuration() : track.buffer.duration;
  const trimStartPct = duration > 0 ? (track.trimStart / duration) * 100 : 0;
  const trimEndPct = duration > 0 ? (track.trimEnd / duration) * 100 : 100;

  return (
    <div className="bg-surface rounded-lg border border-border p-3 group">
      {/* Track header */}
      <div className="flex items-center gap-2 mb-2">
        <div
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: track.color }}
        />
        <span className="text-xs font-medium text-foreground truncate flex-1">
          {track.name}
        </span>
        <span className="text-[10px] text-muted font-mono">
          {formatTime(track.trimStart)} – {formatTime(track.trimEnd)}
        </span>

        <button
          onClick={() => setTrimMode(!trimMode)}
          className={`p-1 rounded transition-colors ${
            trimMode ? "bg-accent text-white" : "bg-surface-2 text-muted hover:text-foreground"
          }`}
          title="Toggle trim mode"
        >
          <Scissors className="w-3 h-3" />
        </button>

        <button
          onClick={() => onMuteToggle(track.id)}
          className={`p-1 rounded transition-colors ${
            track.muted ? "bg-danger/20 text-danger" : "bg-surface-2 text-muted hover:text-foreground"
          }`}
          title={track.muted ? "Unmute" : "Mute"}
        >
          {track.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
        </button>

        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(track.volume * 100)}
          onChange={(e) => onVolumeChange(track.id, Number(e.target.value) / 100)}
          className="w-16"
          title={`Volume: ${Math.round(track.volume * 100)}%`}
        />

        <button
          onClick={() => onRemove(track.id)}
          className="p-1 rounded bg-surface-2 text-muted hover:text-danger hover:bg-danger/10 transition-colors"
          title="Remove track"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>

      {/* Waveform with trim overlay */}
      <div
        className="relative rounded overflow-hidden bg-background select-none"
        onMouseMove={dragging ? handleTrimDrag : undefined}
        onMouseUp={handleMouseUp}
      >
        {/* Dimmed areas outside trim region */}
        {trimMode && (
          <>
            <div
              className="absolute top-0 bottom-0 left-0 bg-black/50 z-10 pointer-events-none"
              style={{ width: `${trimStartPct}%` }}
            />
            <div
              className="absolute top-0 bottom-0 right-0 bg-black/50 z-10 pointer-events-none"
              style={{ width: `${100 - trimEndPct}%` }}
            />
            {/* Trim start handle */}
            <div
              className="absolute top-0 bottom-0 z-20 cursor-col-resize flex items-center"
              style={{ left: `${trimStartPct}%`, transform: "translateX(-50%)" }}
              onMouseDown={(e) => { e.preventDefault(); setDragging("start"); }}
            >
              <div className="w-1 h-full bg-accent rounded-full" />
              <div className="absolute -left-1.5 top-0 w-4 h-3 bg-accent rounded-b text-[7px] text-white flex items-center justify-center font-bold">
                S
              </div>
            </div>
            {/* Trim end handle */}
            <div
              className="absolute top-0 bottom-0 z-20 cursor-col-resize flex items-center"
              style={{ left: `${trimEndPct}%`, transform: "translateX(-50%)" }}
              onMouseDown={(e) => { e.preventDefault(); setDragging("end"); }}
            >
              <div className="w-1 h-full bg-accent rounded-full" />
              <div className="absolute -left-1.5 top-0 w-4 h-3 bg-accent rounded-b text-[7px] text-white flex items-center justify-center font-bold">
                E
              </div>
            </div>
          </>
        )}

        {/* Wavesurfer container */}
        <div ref={containerRef} className="w-full" />

        {!ready && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/80">
            <span className="text-xs text-muted animate-pulse">Loading waveform...</span>
          </div>
        )}
      </div>
    </div>
  );
}
