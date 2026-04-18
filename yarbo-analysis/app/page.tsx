"use client";

import { useState, useRef } from "react";

type AnalysisState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; report: string }
  | { status: "error"; message: string };

function renderMarkdown(text: string): string {
  return text
    .replace(/^## (.+)$/gm, '<h2 class="text-xl font-semibold mt-8 mb-3 text-gray-900">$1</h2>')
    .replace(/^### (.+)$/gm, '<h3 class="text-lg font-medium mt-6 mb-2 text-gray-800">$1</h3>')
    .replace(/^\d+\. (.+)$/gm, '<li class="ml-4 mb-2 list-decimal list-inside text-gray-700">$1</li>')
    .replace(/^- (.+)$/gm, '<li class="ml-4 mb-2 list-disc list-inside text-gray-700">$1</li>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/\n\n/g, '</p><p class="mb-3 text-gray-700">')
    .replace(/^(?!<[hlip])(.+)$/gm, '<p class="mb-3 text-gray-700">$1</p>');
}

export default function Home() {
  const [query, setQuery] = useState("");
  const [context, setContext] = useState("Yarbo is a robotics company focused on autonomous outdoor power equipment.");
  const [showContext, setShowContext] = useState(false);
  const [state, setState] = useState<AnalysisState>({ status: "idle" });
  const startTimeRef = useRef<number>(0);
  const [elapsed, setElapsed] = useState<number | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;

    setState({ status: "loading" });
    startTimeRef.current = Date.now();
    setElapsed(null);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.trim(), context: context.trim() || undefined }),
      });

      const data = await res.json();
      setElapsed(Math.round((Date.now() - startTimeRef.current) / 100) / 10);

      if (!res.ok) {
        setState({ status: "error", message: data.error || "Analysis failed" });
      } else {
        setState({ status: "done", report: data.report });
      }
    } catch {
      setState({ status: "error", message: "Network error — please try again" });
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 font-sans">
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <div className="w-8 h-8 bg-green-600 rounded-lg flex items-center justify-center text-white font-bold text-sm">Y</div>
          <div>
            <h1 className="text-lg font-semibold text-gray-900">Yarbo 战略分析</h1>
            <p className="text-xs text-gray-500">Strategic Analysis · Internal Tool</p>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-10">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Strategic Question
            </label>
            <textarea
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. Analyze the competitive landscape for autonomous lawn mowers in North America..."
              rows={4}
              maxLength={2000}
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 placeholder-gray-400 focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500 resize-none text-sm"
              disabled={state.status === "loading"}
            />
            <div className="flex justify-between mt-1">
              <button
                type="button"
                onClick={() => setShowContext(!showContext)}
                className="text-xs text-gray-500 hover:text-gray-700 underline"
              >
                {showContext ? "Hide" : "Edit"} company context
              </button>
              <span className="text-xs text-gray-400">{query.length}/2000</span>
            </div>
          </div>

          {showContext && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Company Context <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <textarea
                value={context}
                onChange={(e) => setContext(e.target.value)}
                rows={2}
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 placeholder-gray-400 focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500 resize-none text-sm"
                placeholder="Brief description of your company and focus area..."
              />
            </div>
          )}

          <button
            type="submit"
            disabled={state.status === "loading" || !query.trim()}
            className="w-full rounded-lg bg-green-600 px-6 py-3 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {state.status === "loading" ? "Analyzing…" : "Analyze"}
          </button>
        </form>

        {state.status === "loading" && (
          <div className="mt-10 flex flex-col items-center gap-3 text-gray-500">
            <div className="w-8 h-8 border-2 border-green-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm">Generating strategic analysis…</p>
          </div>
        )}

        {state.status === "error" && (
          <div className="mt-8 rounded-lg border border-red-200 bg-red-50 px-5 py-4">
            <p className="text-sm font-medium text-red-800">Error</p>
            <p className="text-sm text-red-700 mt-1">{state.message}</p>
          </div>
        )}

        {state.status === "done" && (
          <div className="mt-10">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-gray-900">Analysis Report</h2>
              {elapsed && (
                <span className="text-xs text-gray-400">Generated in {elapsed}s</span>
              )}
            </div>
            <div className="bg-white rounded-xl border border-gray-200 px-8 py-6 prose prose-sm max-w-none">
              <div
                dangerouslySetInnerHTML={{ __html: renderMarkdown(state.report) }}
              />
            </div>
            <button
              onClick={() => {
                setState({ status: "idle" });
                setQuery("");
                setElapsed(null);
              }}
              className="mt-4 text-sm text-gray-500 hover:text-gray-700 underline"
            >
              New analysis
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
