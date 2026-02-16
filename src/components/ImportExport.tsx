"use client";

import { Download } from "lucide-react";

interface ExportPanelProps {
  onExport: () => void;
  isExporting: boolean;
}

export default function ExportPanel({
  onExport,
  isExporting,
}: ExportPanelProps) {
  return (
    <div className="bg-surface rounded-lg border border-border p-4">
      <h3 className="text-sm font-semibold text-foreground mb-3">Export</h3>

      <button
        onClick={onExport}
        disabled={isExporting}
        className="flex items-center gap-2 px-3 py-2 rounded-lg bg-accent hover:bg-accent-hover transition-colors text-sm text-white font-medium disabled:opacity-50 w-full justify-center"
      >
        <Download className="w-4 h-4" />
        {isExporting ? "Exporting..." : "Export as WAV"}
      </button>
      <p className="text-[10px] text-muted mt-2">
        Exports 4 bars of sequencer + all audio tracks (trimmed)
      </p>
    </div>
  );
}
