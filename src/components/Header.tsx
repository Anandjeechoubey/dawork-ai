"use client";

import { Music2 } from "lucide-react";

export default function Header() {
  return (
    <header className="flex items-center justify-between px-6 py-3 bg-surface border-b border-border">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-accent flex items-center justify-center">
          <Music2 className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-lg font-bold tracking-tight text-foreground">
            DAWork<span className="text-accent">.AI</span>
          </h1>
          <p className="text-[10px] text-muted leading-none">Audio Production Studio</p>
        </div>
      </div>
      <div className="flex items-center gap-2 text-xs text-muted">
        <span className="px-2 py-1 rounded bg-surface-2 text-foreground font-mono">Web Audio API</span>
      </div>
    </header>
  );
}
