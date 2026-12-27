import React, { useState } from "react";
import { SE33FrameData } from "../types/se33";
import { GoogleGenAI } from "@google/genai";
import { Sparkles, X, Bot, AlertTriangle, CheckCircle2, Loader2, Send } from "lucide-react";

interface AiAnalyzerModalProps {
  frame: SE33FrameData | null;
  isOpen: boolean;
  onClose: () => void;
}

export const AiAnalyzerModal: React.FC<AiAnalyzerModalProps> = ({
  frame,
  isOpen,
  onClose,
}) => {
  const [aiAnalysis, setAiAnalysis] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [customPrompt, setCustomPrompt] = useState<string>("");

  if (!isOpen || !frame) return null;

  const runGeminiAnalysis = async (userQuestion?: string) => {
    setLoading(true);
    setErrorMsg(null);

    try {
      // Access Gemini API Key from env if present
      const apiKey =
        (import.meta as any).env?.GEMINI_API_KEY ||
        (import.meta as any).env?.VITE_GEMINI_API_KEY ||
        "";

      if (!apiKey) {
        throw new Error(
          "GEMINI_API_KEY is not set. Please configure GEMINI_API_KEY in Secrets or .env."
        );
      }

      const ai = new GoogleGenAI({ apiKey });

      const promptText = `
You are the senior protocol engineer and AI diagnostic engine for "The Ekadonis Code" and "S.E.33 Binary Protocol".

Analyze the following S.E.33 binary frame telemetry:

- Sequence ID: #${frame.header.sequenceId.toString()}
- Valid Status: ${frame.isValid ? "VALIDATED" : "CORRUPTED / ANOMALY"}
- Corruption Type: ${frame.corruptionType || "NONE"}
- Magic Byte: 0x${frame.header.magic.toString(16).toUpperCase()} (Expected: 0x33)
- Version: 0x${frame.header.version.toString(16).toUpperCase()} (Expected: 0x01)
- Payload Type: ${frame.header.payloadType}
- Flags Byte: 0x${frame.header.flags.toString(16).toUpperCase()}
- Payload Length: ${frame.header.payloadLength} Bytes
- Frame Checksum: 0x${frame.checksum.toString(16).toUpperCase()}
- Expected Checksum: 0x${frame.expectedChecksum.toString(16).toUpperCase()}
- Decoded Payload Text: ${frame.payloadText}
- Source Node: ${frame.sourceNode}
- Validation Message: ${frame.statusMessage}

${userQuestion ? `User Question / Prompt: "${userQuestion}"` : "Provide a concise technical analysis explaining the binary header structure, payload state vector significance, checksum validity, and any potential security or latency anomalies."}
`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: promptText,
      });

      setAiAnalysis(response.text || "No response received from Gemini model.");
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to call Gemini AI API.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-2xl w-full overflow-hidden shadow-2xl flex flex-col max-h-[85vh]">
        {/* Modal Top Header */}
        <div className="bg-slate-950 p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-purple-400">
            <Sparkles className="w-5 h-5 animate-pulse" />
            <h3 className="font-mono text-base font-bold text-slate-100">
              Ekadonis AI Telemetry Interpreter (Gemini 2.5)
            </h3>
          </div>

          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4 font-mono text-xs flex-1">
          {/* Frame Context Banner */}
          <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg flex items-center justify-between">
            <div>
              <span className="text-slate-400">Target Frame:</span>{" "}
              <strong className="text-cyan-300">#{frame.header.sequenceId.toString()}</strong>
              <span className="text-slate-500 mx-2">|</span>
              <span className="text-slate-400">Status:</span>{" "}
              <span className={frame.isValid ? "text-emerald-400 font-bold" : "text-red-400 font-bold"}>
                {frame.isValid ? "VALIDATED" : frame.corruptionType}
              </span>
            </div>

            <button
              onClick={() => runGeminiAnalysis()}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-1 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white rounded font-bold text-xs transition"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bot className="w-3.5 h-3.5" />}
              {aiAnalysis ? "Re-Analyze" : "Run Diagnostic"}
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-950/60 border border-red-500/50 text-red-200 rounded-lg text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* AI Response Card */}
          {aiAnalysis ? (
            <div className="p-4 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 font-sans leading-relaxed whitespace-pre-wrap">
              {aiAnalysis}
            </div>
          ) : (
            !loading && (
              <div className="text-center py-8 text-slate-400 font-sans">
                <Bot className="w-10 h-10 mx-auto mb-2 text-purple-400/60" />
                <p>Click "Run Diagnostic" to generate an AI analysis of this binary frame.</p>
              </div>
            )
          )}

          {loading && (
            <div className="text-center py-10 text-purple-300 flex flex-col items-center gap-2 font-sans">
              <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
              <span>Gemini AI is parsing S.E.33 binary state vectors...</span>
            </div>
          )}
        </div>

        {/* Custom Question Form */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center gap-2 font-mono text-xs">
          <input
            type="text"
            placeholder="Ask Gemini about this frame or state anomaly..."
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && customPrompt.trim()) {
                runGeminiAnalysis(customPrompt);
                setCustomPrompt("");
              }
            }}
            className="flex-1 bg-slate-900 border border-slate-800 text-slate-200 px-3 py-2 rounded-lg focus:outline-none focus:ring-purple-500"
          />
          <button
            onClick={() => {
              if (customPrompt.trim()) {
                runGeminiAnalysis(customPrompt);
                setCustomPrompt("");
              }
            }}
            disabled={loading}
            className="p-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white rounded-lg transition"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
