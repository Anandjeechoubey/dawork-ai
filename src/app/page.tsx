"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import Header from "@/components/Header";
import TransportControls from "@/components/TransportControls";
import Sequencer, { TrackPattern } from "@/components/Sequencer";
import Filters from "@/components/Filters";
import ReverbPanel from "@/components/ReverbPanel";
import Visualizer from "@/components/Visualizer";
import ImportExport from "@/components/ImportExport";
import { AudioEngine, ReverbPreset } from "@/lib/audio-engine";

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
  const importedBufferRef = useRef<AudioBuffer | null>(null);
  const importedSourceRef = useRef<AudioBufferSourceNode | null>(null);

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
  const [importedFileName, setImportedFileName] = useState<string | null>(null);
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

  const handlePlay = useCallback(() => {
    const engine = getEngine();
    engine.resume();
    setIsPlaying(true);

    let step = 0;
    const msPerStep = (60 / tempo) * 1000 / 4;

    playStep(step);
    setCurrentStep(step);

    intervalRef.current = setInterval(() => {
      step = (step + 1) % STEPS;
      playStep(step);
      setCurrentStep(step);
    }, msPerStep);
  }, [getEngine, tempo, playStep]);

  const handleStop = useCallback(() => {
    setIsPlaying(false);
    setCurrentStep(-1);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  // Restart playback when tempo changes during play
  useEffect(() => {
    if (isPlaying) {
      handleStop();
      // Small delay to ensure clean restart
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

  const handleImport = useCallback(
    async (file: File) => {
      const engine = getEngine();
      try {
        const buffer = await engine.decodeAudioFile(file);
        importedBufferRef.current = buffer;
        setImportedFileName(file.name);

        // Stop previous imported source
        if (importedSourceRef.current) {
          try { importedSourceRef.current.stop(); } catch {}
        }

        // Play imported audio
        const source = engine.playBuffer(buffer, 0.5);
        importedSourceRef.current = source;
      } catch (err) {
        console.error("Failed to decode audio file:", err);
        alert("Could not decode the audio file. Please try a different format.");
      }
    },
    [getEngine]
  );

  const handleExport = useCallback(async () => {
    setIsExporting(true);
    try {
      const engine = getEngine();
      const durationSeconds = (60 / tempo) * 4 * 4; // 4 bars

      const blob = await engine.exportToWav(durationSeconds, (offlineCtx) => {
        const masterGain = offlineCtx.createGain();
        masterGain.gain.value = masterVolume;
        masterGain.connect(offlineCtx.destination);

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
              case 0: { // Kick
                osc.frequency.setValueAtTime(150, timeOffset);
                osc.frequency.exponentialRampToValueAtTime(0.01, timeOffset + 0.5);
                g.gain.setValueAtTime(vol, timeOffset);
                g.gain.exponentialRampToValueAtTime(0.001, timeOffset + 0.5);
                osc.connect(g);
                g.connect(masterGain);
                osc.start(timeOffset);
                osc.stop(timeOffset + 0.5);
                break;
              }
              case 1: { // Snare
                osc.type = "triangle";
                osc.frequency.setValueAtTime(200, timeOffset);
                g.gain.setValueAtTime(vol * 0.5, timeOffset);
                g.gain.exponentialRampToValueAtTime(0.001, timeOffset + 0.15);
                osc.connect(g);
                g.connect(masterGain);
                osc.start(timeOffset);
                osc.stop(timeOffset + 0.15);
                break;
              }
              case 2: { // Hi-Hat - use high frequency oscillator as approximation
                osc.type = "square";
                osc.frequency.setValueAtTime(8000, timeOffset);
                g.gain.setValueAtTime(vol * 0.1, timeOffset);
                g.gain.exponentialRampToValueAtTime(0.001, timeOffset + 0.05);
                osc.connect(g);
                g.connect(masterGain);
                osc.start(timeOffset);
                osc.stop(timeOffset + 0.05);
                break;
              }
              case 3: { // Bass
                osc.type = "sawtooth";
                osc.frequency.setValueAtTime(BASS_NOTES[stepIdx], timeOffset);
                g.gain.setValueAtTime(0, timeOffset);
                g.gain.linearRampToValueAtTime(vol * 0.5, timeOffset + 0.01);
                g.gain.linearRampToValueAtTime(0, timeOffset + 0.12);
                osc.connect(g);
                g.connect(masterGain);
                osc.start(timeOffset);
                osc.stop(timeOffset + 0.2);
                break;
              }
              case 4: { // Lead
                osc.type = "square";
                osc.frequency.setValueAtTime(LEAD_NOTES[stepIdx], timeOffset);
                g.gain.setValueAtTime(0, timeOffset);
                g.gain.linearRampToValueAtTime(vol * 0.25, timeOffset + 0.005);
                g.gain.linearRampToValueAtTime(0, timeOffset + 0.1);
                osc.connect(g);
                g.connect(masterGain);
                osc.start(timeOffset);
                osc.stop(timeOffset + 0.15);
                break;
              }
              case 5: { // Pad
                osc.type = "sine";
                osc.frequency.setValueAtTime(PAD_NOTES[stepIdx], timeOffset);
                g.gain.setValueAtTime(0, timeOffset);
                g.gain.linearRampToValueAtTime(vol * 0.2, timeOffset + 0.05);
                g.gain.linearRampToValueAtTime(0, timeOffset + 0.25);
                osc.connect(g);
                g.connect(masterGain);
                osc.start(timeOffset);
                osc.stop(timeOffset + 0.4);
                break;
              }
            }
          });
        }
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
  }, [getEngine, tempo, masterVolume, tracks]);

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
        {/* Main area: Sequencer + Visualizer */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Sequencer */}
          <div className="flex-1 overflow-auto bg-background p-4">
            <div className="bg-surface rounded-lg border border-border p-4">
              <h3 className="text-sm font-semibold text-foreground mb-3">
                Step Sequencer
                <span className="text-xs text-muted ml-2 font-normal">
                  Click cells to toggle • {STEPS} steps per bar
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
          </div>

          {/* Visualizer */}
          <div className="h-48 p-4 pt-0">
            <Visualizer
              getFrequencyData={getFrequencyData}
              getTimeDomainData={getTimeDomainData}
            />
          </div>
        </div>

        {/* Right sidebar: Filters, Reverb, Import/Export */}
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
          <ImportExport
            onImport={handleImport}
            onExport={handleExport}
            importedFileName={importedFileName}
            isExporting={isExporting}
          />
        </div>
      </div>
    </div>
  );
}
