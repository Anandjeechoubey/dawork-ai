"use client";

import { useEffect, useRef, useState } from "react";
import { BarChart3, AudioWaveform } from "lucide-react";

interface VisualizerProps {
  getFrequencyData: () => Uint8Array;
  getTimeDomainData: () => Uint8Array;
}

type VizMode = "bars" | "waveform";

export default function Visualizer({
  getFrequencyData,
  getTimeDomainData,
}: VisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const [mode, setMode] = useState<VizMode>("bars");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (mode === "bars") {
        const data = getFrequencyData();
        const barCount = 64;
        const step = Math.floor(data.length / barCount);
        const barWidth = w / barCount - 1;

        for (let i = 0; i < barCount; i++) {
          const val = data[i * step] / 255;
          const barHeight = val * h * 0.9;

          const hue = 260 + val * 40;
          const lightness = 40 + val * 30;
          ctx.fillStyle = `hsl(${hue}, 80%, ${lightness}%)`;

          ctx.fillRect(
            i * (barWidth + 1),
            h - barHeight,
            barWidth,
            barHeight
          );
        }
      } else {
        const data = getTimeDomainData();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#8b5cf6";
        ctx.beginPath();

        const sliceWidth = w / data.length;
        let x = 0;

        for (let i = 0; i < data.length; i++) {
          const v = data[i] / 128.0;
          const y = (v * h) / 2;

          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
          x += sliceWidth;
        }

        ctx.lineTo(w, h / 2);
        ctx.stroke();

        // Glow effect
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(139, 92, 246, 0.3)";
        ctx.stroke();
      }

      animRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      cancelAnimationFrame(animRef.current);
    };
  }, [mode, getFrequencyData, getTimeDomainData]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resizeObserver = new ResizeObserver(() => {
      canvas.width = canvas.offsetWidth * window.devicePixelRatio;
      canvas.height = canvas.offsetHeight * window.devicePixelRatio;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
      }
    });

    resizeObserver.observe(canvas);
    canvas.width = canvas.offsetWidth * window.devicePixelRatio;
    canvas.height = canvas.offsetHeight * window.devicePixelRatio;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    }

    return () => resizeObserver.disconnect();
  }, []);

  return (
    <div className="bg-surface rounded-lg border border-border p-4 flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-foreground">Visualizer</h3>
        <div className="flex gap-1">
          <button
            onClick={() => setMode("bars")}
            className={`p-1.5 rounded transition-colors ${
              mode === "bars"
                ? "bg-accent text-white"
                : "bg-surface-2 text-muted hover:text-foreground"
            }`}
            title="Frequency Bars"
          >
            <BarChart3 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setMode("waveform")}
            className={`p-1.5 rounded transition-colors ${
              mode === "waveform"
                ? "bg-accent text-white"
                : "bg-surface-2 text-muted hover:text-foreground"
            }`}
            title="Waveform"
          >
            <AudioWaveform className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <canvas
        ref={canvasRef}
        className="w-full flex-1 rounded bg-background"
        style={{ minHeight: 120 }}
      />
    </div>
  );
}
