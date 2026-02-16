"use client";

import { useState } from "react";
import { X, Sparkles, Loader2 } from "lucide-react";

interface AIGenerateDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onGenerate: (audioFile: File) => void;
}

export default function AIGenerateDialog({
  isOpen,
  onClose,
  onGenerate,
}: AIGenerateDialogProps) {
  const [prompt, setPrompt] = useState(
    "You are my sunshine, my only sunshine\nYou make me happy when skies are gray\nYou'll never know, dear, how much I love you\nPlease don't take my sunshine away\n"
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState("");

  if (!isOpen) return null;

  const handleGenerate = async () => {
    if (!apiKey.trim()) {
      setError("Please enter your ElevenLabs API key");
      return;
    }

    if (!prompt.trim()) {
      setError("Please enter a prompt");
      return;
    }

    setIsGenerating(true);
    setError(null);

    try {
      // ElevenLabs Text-to-Speech API
      // Using the sound generation endpoint
      const response = await fetch(
        "https://api.elevenlabs.io/v1/text-to-speech/21m00Tcm4TlvDq8ikWAM",
        {
          method: "POST",
          headers: {
            "Accept": "audio/mpeg",
            "Content-Type": "application/json",
            "xi-api-key": apiKey,
          },
          body: JSON.stringify({
            text: prompt,
            model_id: "eleven_multilingual_v2",
            voice_settings: {
              stability: 0.5,
              similarity_boost: 0.5,
            },
          }),
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`ElevenLabs API error: ${response.status} - ${errorText}`);
      }

      const audioBlob = await response.blob();
      const audioFile = new File(
        [audioBlob],
        `ai-generated-${Date.now()}.mp3`,
        { type: "audio/mpeg" }
      );

      onGenerate(audioFile);
      onClose();
      setPrompt("Generate a short atmospheric background music track with ambient textures and subtle rhythmic elements");
      setApiKey("");
    } catch (err) {
      console.error("AI generation error:", err);
      setError(err instanceof Error ? err.message : "Failed to generate audio");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-surface border border-border rounded-lg w-full max-w-lg shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-accent" />
            <h2 className="text-lg font-semibold text-foreground">
              Generate Audio with AI
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-surface-2 transition-colors text-muted hover:text-foreground"
            disabled={isGenerating}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          {/* API Key Input */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">
              ElevenLabs API Key
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Enter your ElevenLabs API key"
              className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-sm text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent/50"
              disabled={isGenerating}
            />
            <p className="text-xs text-muted mt-1">
              Get your API key from{" "}
              <a
                href="https://elevenlabs.io"
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent hover:underline"
              >
                elevenlabs.io
              </a>
            </p>
          </div>

          {/* Prompt Input */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">
              Audio Description
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-sm text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent/50 resize-none"
              placeholder="Describe the audio you want to generate..."
              disabled={isGenerating}
            />
            <p className="text-xs text-muted mt-1">
              Write some lyrics to generate audio
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="px-3 py-2 bg-danger/10 border border-danger/20 rounded-lg">
              <p className="text-xs text-danger">{error}</p>
            </div>
          )}

          {/* Note */}
          <div className="px-3 py-2 bg-accent/10 border border-accent/20 rounded-lg">
            <p className="text-xs text-foreground">
              <strong>Note:</strong> This uses ElevenLabs Text-to-Speech API. For music generation,
              consider using specialized music AI APIs like Suno or MusicGen.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 p-4 border-t border-border">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-surface-2 hover:bg-border transition-colors text-sm text-foreground"
            disabled={isGenerating}
          >
            Cancel
          </button>
          <button
            onClick={handleGenerate}
            disabled={isGenerating || !prompt.trim() || !apiKey.trim()}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover transition-colors text-sm text-white font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Generate
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
