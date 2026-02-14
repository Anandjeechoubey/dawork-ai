"use client";

import { Upload, Download, FileAudio } from "lucide-react";
import { useRef } from "react";

interface ImportExportProps {
  onImport: (file: File) => void;
  onExport: () => void;
  importedFileName: string | null;
  isExporting: boolean;
}

export default function ImportExport({
  onImport,
  onExport,
  importedFileName,
  isExporting,
}: ImportExportProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImport(file);
    }
  };

  return (
    <div className="bg-surface rounded-lg border border-border p-4">
      <h3 className="text-sm font-semibold text-foreground mb-3">Import / Export</h3>

      <div className="flex flex-col gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          onChange={handleFileChange}
          className="hidden"
        />

        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-surface-2 border border-border hover:border-accent/50 transition-colors text-sm text-foreground"
        >
          <Upload className="w-4 h-4 text-accent" />
          Import Audio File
        </button>

        {importedFileName && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded bg-accent/10 text-xs text-accent">
            <FileAudio className="w-3 h-3" />
            <span className="truncate">{importedFileName}</span>
          </div>
        )}

        <button
          onClick={onExport}
          disabled={isExporting}
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-accent hover:bg-accent-hover transition-colors text-sm text-white font-medium disabled:opacity-50"
        >
          <Download className="w-4 h-4" />
          {isExporting ? "Exporting..." : "Export as WAV"}
        </button>
      </div>
    </div>
  );
}
