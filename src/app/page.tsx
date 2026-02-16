"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import Header from "@/components/Header";
import TransportControls from "@/components/TransportControls";
import Sequencer, { TrackPattern } from "@/components/Sequencer";
import Filters from "@/components/Filters";
import ReverbPanel from "@/components/ReverbPanel";
import Visualizer from "@/components/Visualizer";
import ExportPanel from "@/components/ImportExport";
import AudioTracksPanel from "@/components/AudioTracksPanel";
import { TRACK_COLORS } from "@/components/AudioTracksPanel";
import { AudioEngine, ReverbPreset, ImportedTrack } from "@/lib/audio-engine";

const STEPS = 16;

const NOTE_FREQS: Record<string, number> = {
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25,
};

const BASS_NOTES = [NOTE_FREQS.C3, NOTE_FREQS.E3, NOTE_FREQS.G3, NOTE_FREQS.C3,
                    NOTE_FREQS.F3, NOTE_FREQS.A3, NOTE_FREQS.C4, NOTE_FREQS.F3,
                    NOTE_FREQS.G3, NOTE_FREQS.B3, NOTE_FREQS.D4, NOTE_FREQS.G3,
                    NOTE_FREQS.C3, NOTE_FREQS.E3, NOTE_FREQS.G3, NOTE_FREQS.C4];

const LEAD_NOTES = [NOTE_FREQS.C5, NOTE_FREQS.E4, NOTE_FREQS.G4, NOTE_FREQS.A4,
                    NOTE_FREQS.C5, NOTE_FREQS.B4, NOTE_FREQS.G4, NOTE_FREQS.E4,
                    NOTE_FREQS.F4, NOTE_FREQS.A4, NOTE_FREQS.C5, NOTE_FREQS.D4,
                    NOTE_FREQS.E4, NOTE_FREQS.G4, NOTE_FREQS.A4, NOTE_FREQS.C5];

const PAD_NOTES = [NOTE_FREQS.C4, NOTE_FREQS.C4, NOTE_FREQS.E4, NOTE_FREQS.E4,
                   NOTE_FREQS.G4, NOTE_FREQS.G4, NOTE_FREQS.E4, NOTE_FREQS.E4,
                   NOTE_FREQS.F4, NOTE_FREQS.F4, NOTE_FREQS.A4, NOTE_FREQS.A4,
                   NOTE_FREQS.G4, NOTE_FREQS.G4, NOTE_FREQS.C4, NOTE_FREQS.C4];

function createDefaultTracks(): TrackPattern[] {
  return [
    {
      name: "Kick",
      color: "#ef4444",
      steps: [true, false, false, false, true, false, false, false, true, false, false, false, true, false, false, false],
      volume: 0.8,
      muted: false,
    },
    {
      name: "Snare",
      color: "#f59e0b",
      steps: [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, false],
      volume: 0.7,
      muted: false,
    },
    {
      name: "Hi-Hat",
      color: "#22c55e",
      steps: [true, false, true, false, true, false, true, false, true, false, true, false, true, false, true, false],
      volume: 0.5,
      muted: false,
    },
    {
      name: "Bass",
      color: "#3b82f6",
      steps: [true, false, false, true, false, false, true, false, true, false, false, true, false, false, true, false],
      volume: 0.6,
      muted: false,
    },
    {
      name: "Lead",
      color: "#8b5cf6",
      steps: [false, false, true, false, false, true, false, false, false, false, true, false, false, true, false, false],
      volume: 0.4,
      muted: false,
    },
    {
      name: "Pad",
      color: "#ec4899",
      steps: [true, false, false, false, false, false, false, false, true, false, false, false, false, false, false, false],
      volume: 0.3,
      muted: false,
    },
  ];
}

export default function Home() {
  const engineRef = useRef<AudioEngine | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioSourcesRef = useRef<Map<string, AudioBufferSourceNode>>(new Map());
  const nextTrackIdRef = useRef(0);

  const [isPlaying, setIsPlaying] = useState(false);
  const [tempo, setTempo] = useState(120);
  const [masterVolume, setMasterVolume] = useState(0.8);
  const [currentStep, setCurrentStep] = useState(-1);
  const [tracks, setTracks] = useState<TrackPattern[]>(createDefaultTracks);

  const [highpassFreq, setHighpassFreq] = useState(20);
  const [lowpassFreq, setLowpassFreq] = useState(20000);
  const [highpassEnabled, setHighpassEnabled] = useState(false);
  const [lowpassEnabled, setLowpassEnabled] = useState(false);

  const [reverbPreset, setReverbPreset] = useState<ReverbPreset>("none");
  const [importedTracks, setImportedTracks] = useState<ImportedTrack[]>([]);
  const [isExporting, setIsExporting] = useState(false);

  const getEngine = useCallback(() => {
    if (!engineRef.current) {
      engineRef.current = new AudioEngine();
    }
    return engineRef.current;
  }, []);

  const getFrequencyData = useCallback(() => {
    if (!engineRef.current) return new Uint8Array(1024);
    return engineRef.current.getFrequencyData();
  }, []);

  const getTimeDomainData = useCallback(() => {
    if (!engineRef.current) return new Uint8Array(1024);
    return engineRef.current.getTimeDomainData();
  }, []);

  // --- Imported audio tracks refs for use in callbacks ---
  const importedTracksRef = useRef(importedTracks);
  importedTracksRef.current = importedTracks;

  const startImportedTracks = useCallback(() => {
    const engine = getEngine();
    importedTracksRef.current.forEach((t) => {
      if (t.muted) return;
      const src = engine.playTrimmedBuffer(t.buffer, t.trimStart, t.trimEnd, t.volume);
      audioSourcesRef.current.set(t.id, src);
    });
  }, [getEngine]);

  const stopImportedTracks = useCallback(() => {
    audioSourcesRef.current.forEach((src) => {
      try { src.stop(); } catch { /* already stopped */ }
    });
    audioSourcesRef.current.clear();
  }, []);

  // --- Sequencer step playback ---
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;

  const playStep = useCallback(
    (step: number) => {
      const engine = getEngine();
      const currentTracks = tracksRef.current;

      currentTracks.forEach((track, idx) => {
        if (track.muted || !track.steps[step]) return;
        const vol = track.volume;

        switch (idx) {
          case 0: // Kick
            engine.playKick();
            break;
          case 1: // Snare
            engine.playSnare();
            break;
          case 2: // Hi-Hat
            engine.playHihat();
            break;
          case 3: // Bass
            engine.playNote(BASS_NOTES[step], "sawtooth", 0.2, vol * 0.5, 0.01, 0.08);
            break;
          case 4: // Lead
            engine.playNote(LEAD_NOTES[step], "square", 0.15, vol * 0.25, 0.005, 0.05);
            break;
          case 5: // Pad
            engine.playNote(PAD_NOTES[step], "sine", 0.4, vol * 0.2, 0.05, 0.15);
            break;
        }
      });
    },
    [getEngine]
  );

  // --- Transport handlers ---
  const handlePlay = useCallback(() => {
    const engine = getEngine();
    engine.resume();
    setIsPlaying(true);

    let step = 0;
    const msPerStep = (60 / tempo) * 1000 / 4;

    playStep(step);
    setCurrentStep(step);
    startImportedTracks();

    intervalRef.current = setInterval(() => {
      step = (step + 1) % STEPS;
      playStep(step);
      setCurrentStep(step);
    }, msPerStep);
  }, [getEngine, tempo, playStep, startImportedTracks]);

  const handleStop = useCallback(() => {
    setIsPlaying(false);
    setCurrentStep(-1);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    stopImportedTracks();
  }, [stopImportedTracks]);

  // Restart playback when tempo changes during play
  useEffect(() => {
    if (isPlaying) {
      handleStop();
      const t = setTimeout(() => handlePlay(), 50);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tempo]);

  const handleMasterVolumeChange = useCallback(
    (v: number) => {
      setMasterVolume(v);
      const engine = getEngine();
      engine.setMasterVolume(v);
    },
    [getEngine]
  );

  const handleToggleStep = useCallback(
    (trackIdx: number, stepIdx: number) => {
      setTracks((prev) => {
        const next = [...prev];
        next[trackIdx] = {
          ...next[trackIdx],
          steps: next[trackIdx].steps.map((s, i) => (i === stepIdx ? !s : s)),
        };
        return next;
      });
    },
    []
  );

  const handleVolumeChange = useCallback(
    (trackIdx: number, volume: number) => {
      setTracks((prev) => {
        const next = [...prev];
        next[trackIdx] = { ...next[trackIdx], volume };
        return next;
      });
    },
    []
  );

  const handleMuteToggle = useCallback(
    (trackIdx: number) => {
      setTracks((prev) => {
        const next = [...prev];
        next[trackIdx] = { ...next[trackIdx], muted: !next[trackIdx].muted };
        return next;
      });
    },
    []
  );

  // --- Filter handlers ---
  const handleHighpassChange = useCallback(
    (freq: number) => {
      setHighpassFreq(freq);
      if (highpassEnabled) getEngine().setHighpassFrequency(freq);
    },
    [getEngine, highpassEnabled]
  );

  const handleLowpassChange = useCallback(
    (freq: number) => {
      setLowpassFreq(freq);
      if (lowpassEnabled) getEngine().setLowpassFrequency(freq);
    },
    [getEngine, lowpassEnabled]
  );

  const handleHighpassToggle = useCallback(() => {
    setHighpassEnabled((prev) => {
      const engine = getEngine();
      if (prev) {
        engine.setHighpassFrequency(20);
      } else {
        engine.setHighpassFrequency(highpassFreq);
      }
      return !prev;
    });
  }, [getEngine, highpassFreq]);

  const handleLowpassToggle = useCallback(() => {
    setLowpassEnabled((prev) => {
      const engine = getEngine();
      if (prev) {
        engine.setLowpassFrequency(20000);
      } else {
        engine.setLowpassFrequency(lowpassFreq);
      }
      return !prev;
    });
  }, [getEngine, lowpassFreq]);

  const handleReverbChange = useCallback(
    (preset: ReverbPreset) => {
      setReverbPreset(preset);
      getEngine().setReverbPreset(preset);
    },
    [getEngine]
  );

  // --- Imported audio track handlers ---
  const handleAddImportedTrack = useCallback(
    async (file: File) => {
      const engine = getEngine();
      try {
        const buffer = await engine.decodeAudioFile(file);
        const url = URL.createObjectURL(file);
        const id = `audio-${nextTrackIdRef.current++}`;
        const colorIdx = nextTrackIdRef.current % TRACK_COLORS.length;

        const newTrack: ImportedTrack = {
          id,
          name: file.name,
          file,
          url,
          buffer,
          volume: 0.7,
          muted: false,
          trimStart: 0,
          trimEnd: buffer.duration,
          color: TRACK_COLORS[colorIdx],
        };

        setImportedTracks((prev) => [...prev, newTrack]);
      } catch (err) {
        console.error("Failed to decode audio file:", err);
        alert("Could not decode the audio file. Please try a different format.");
      }
    },
    [getEngine]
  );

  const handleImportedVolumeChange = useCallback((id: string, volume: number) => {
    setImportedTracks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, volume } : t))
    );
  }, []);

  const handleImportedMuteToggle = useCallback((id: string) => {
    setImportedTracks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, muted: !t.muted } : t))
    );
  }, []);

  const handleImportedTrimChange = useCallback(
    (id: string, trimStart: number, trimEnd: number) => {
      setImportedTracks((prev) =>
        prev.map((t) => (t.id === id ? { ...t, trimStart, trimEnd } : t))
      );
    },
    []
  );

  const handleRemoveImportedTrack = useCallback((id: string) => {
    setImportedTracks((prev) => {
      const track = prev.find((t) => t.id === id);
      if (track) URL.revokeObjectURL(track.url);
      return prev.filter((t) => t.id !== id);
    });
    const src = audioSourcesRef.current.get(id);
    if (src) {
      try { src.stop(); } catch { /* already stopped */ }
      audioSourcesRef.current.delete(id);
    }
  }, []);

  // --- Export handler ---
  const handleExport = useCallback(async () => {
    setIsExporting(true);
    try {
      const engine = getEngine();
      const sequencerDuration = (60 / tempo) * 4 * 4; // 4 bars

      const longestAudioDuration = importedTracks.reduce(
        (max, t) => (t.muted ? max : Math.max(max, t.trimEnd - t.trimStart)),
        0
      );
      const durationSeconds = Math.max(sequencerDuration, longestAudioDuration);

      const blob = await engine.exportToWav(durationSeconds, (offlineCtx) => {
        const masterGain = offlineCtx.createGain();
        masterGain.gain.value = masterVolume;
        masterGain.connect(offlineCtx.destination);

        // Render sequencer tracks
        const msPerStep = (60 / tempo) * 1000 / 4;
        for (let step = 0; step < STEPS * 4; step++) {
          const stepIdx = step % STEPS;
          const timeOffset = (step * msPerStep) / 1000;

          tracks.forEach((track, trackIdx) => {
            if (track.muted || !track.steps[stepIdx]) return;
            const vol = track.volume;
            const osc = offlineCtx.createOscillator();
            const g = offlineCtx.createGain();

            switch (trackIdx) {
              case 0: {
                osc.frequency.setValueAtTime(150, timeOffset);
                osc.frequency.exponentialRampToValueAtTime(0.01, timeOffset + 0.5);
                g.gain.setValueAtTime(vol, timeOffset);
                g.gain.exponentialRampToValueAtTime(0.001, timeOffset + 0.5);
                osc.connect(g); g.connect(masterGain);
                osc.start(timeOffset); osc.stop(timeOffset + 0.5);
                break;
              }
              case 1: {
                osc.type = "triangle";
                osc.frequency.setValueAtTime(200, timeOffset);
                g.gain.setValueAtTime(vol * 0.5, timeOffset);
                g.gain.exponentialRampToValueAtTime(0.001, timeOffset + 0.15);
                osc.connect(g); g.connect(masterGain);
                osc.start(timeOffset); osc.stop(timeOffset + 0.15);
                break;
              }
              case 2: {
                osc.type = "square";
                osc.frequency.setValueAtTime(8000, timeOffset);
                g.gain.setValueAtTime(vol * 0.1, timeOffset);
                g.gain.exponentialRampToValueAtTime(0.001, timeOffset + 0.05);
                osc.connect(g); g.connect(masterGain);
                osc.start(timeOffset); osc.stop(timeOffset + 0.05);
                break;
              }
              case 3: {
                osc.type = "sawtooth";
                osc.frequency.setValueAtTime(BASS_NOTES[stepIdx], timeOffset);
                g.gain.setValueAtTime(0, timeOffset);
                g.gain.linearRampToValueAtTime(vol * 0.5, timeOffset + 0.01);
                g.gain.linearRampToValueAtTime(0, timeOffset + 0.12);
                osc.connect(g); g.connect(masterGain);
                osc.start(timeOffset); osc.stop(timeOffset + 0.2);
                break;
              }
              case 4: {
                osc.type = "square";
                osc.frequency.setValueAtTime(LEAD_NOTES[stepIdx], timeOffset);
                g.gain.setValueAtTime(0, timeOffset);
                g.gain.linearRampToValueAtTime(vol * 0.25, timeOffset + 0.005);
                g.gain.linearRampToValueAtTime(0, timeOffset + 0.1);
                osc.connect(g); g.connect(masterGain);
                osc.start(timeOffset); osc.stop(timeOffset + 0.15);
                break;
              }
              case 5: {
                osc.type = "sine";
                osc.frequency.setValueAtTime(PAD_NOTES[stepIdx], timeOffset);
                g.gain.setValueAtTime(0, timeOffset);
                g.gain.linearRampToValueAtTime(vol * 0.2, timeOffset + 0.05);
                g.gain.linearRampToValueAtTime(0, timeOffset + 0.25);
                osc.connect(g); g.connect(masterGain);
                osc.start(timeOffset); osc.stop(timeOffset + 0.4);
                break;
              }
            }
          });
        }

        // Render imported audio tracks (trimmed)
        importedTracks.forEach((t) => {
          if (t.muted) return;
          const trimmed = engine.getTrimmedBuffer(t.buffer, t.trimStart, t.trimEnd);
          const source = offlineCtx.createBufferSource();
          source.buffer = trimmed;
          const g = offlineCtx.createGain();
          g.gain.value = t.volume;
          source.connect(g);
          g.connect(masterGain);
          source.start(0);
        });
      });

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "dawork-ai-export.wav";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export failed:", err);
      alert("Export failed. Please try again.");
    } finally {
      setIsExporting(false);
    }
  }, [getEngine, tempo, masterVolume, tracks, importedTracks]);

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      <Header />
      <TransportControls
        isPlaying={isPlaying}
        tempo={tempo}
        masterVolume={masterVolume}
        onPlay={handlePlay}
        onStop={handleStop}
        onTempoChange={setTempo}
        onMasterVolumeChange={handleMasterVolumeChange}
        currentStep={currentStep}
        totalSteps={STEPS}
      />

      <div className="flex flex-1 overflow-hidden">
        {/* Main area: Sequencer + Audio Tracks + Visualizer */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Sequencer + Audio Tracks */}
          <div className="flex-1 overflow-auto bg-background p-4 space-y-4">
            <div className="bg-surface rounded-lg border border-border p-4">
              <h3 className="text-sm font-semibold text-foreground mb-3">
                Step Sequencer
                <span className="text-xs text-muted ml-2 font-normal">
                  Click cells to toggle &bull; {STEPS} steps per bar
                </span>
              </h3>
              <Sequencer
                tracks={tracks}
                currentStep={currentStep}
                isPlaying={isPlaying}
                onToggleStep={handleToggleStep}
                onVolumeChange={handleVolumeChange}
                onMuteToggle={handleMuteToggle}
              />
            </div>

            {/* Audio Tracks Timeline */}
            <AudioTracksPanel
              tracks={importedTracks}
              isPlaying={isPlaying}
              onAddTrack={handleAddImportedTrack}
              onVolumeChange={handleImportedVolumeChange}
              onMuteToggle={handleImportedMuteToggle}
              onTrimChange={handleImportedTrimChange}
              onRemove={handleRemoveImportedTrack}
            />
          </div>

          {/* Visualizer */}
          <div className="h-48 p-4 pt-0">
            <Visualizer
              getFrequencyData={getFrequencyData}
              getTimeDomainData={getTimeDomainData}
            />
          </div>
        </div>

        {/* Right sidebar: Filters, Reverb, Export */}
        <div className="w-72 border-l border-border bg-background p-4 flex flex-col gap-4 overflow-auto">
          <Filters
            highpassFreq={highpassFreq}
            lowpassFreq={lowpassFreq}
            highpassEnabled={highpassEnabled}
            lowpassEnabled={lowpassEnabled}
            onHighpassChange={handleHighpassChange}
            onLowpassChange={handleLowpassChange}
            onHighpassToggle={handleHighpassToggle}
            onLowpassToggle={handleLowpassToggle}
          />
          <ReverbPanel
            preset={reverbPreset}
            onPresetChange={handleReverbChange}
          />
          <ExportPanel
            onExport={handleExport}
            isExporting={isExporting}
          />
        </div>
      </div>
    </div>
  );
}
