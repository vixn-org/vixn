"use client";

import { useState } from "react";

/** Read-only code box with a one-click copy button (for partner link snippets). */
export default function CopyCode({ code, label }: { code: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="relative">
      <pre
        aria-label={label}
        className="bg-black/40 rounded-md p-4 pr-24 text-xs text-slate-200 overflow-x-auto whitespace-pre-wrap break-all font-mono"
      >
        {code}
      </pre>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          } catch {
            /* clipboard blocked: user can still select the text */
          }
        }}
        className="absolute top-2.5 right-2.5 text-xs font-semibold px-3 py-1.5 rounded-md bg-rose-600 hover:bg-rose-500 text-white"
      >
        {copied ? "Copied ✓" : "Copy"}
      </button>
    </div>
  );
}
