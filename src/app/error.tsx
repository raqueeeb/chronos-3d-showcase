'use client';

import React, { useEffect } from 'react';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Chronos App Error Boundary caught:', error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#05070a] px-6 text-center text-slate-100">
      <div className="max-w-md rounded-3xl border border-white/10 bg-[#0a0f18]/90 p-8 backdrop-blur-xl">
        <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-cyber-cyan">
          CHRONOS TI-01 // RECOVERY MODE
        </span>
        <h2 className="mt-3 font-display text-2xl font-bold text-white">
          Reinitializing 3D Studio
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-300/85">
          A graphics context interruption occurred while rendering the showcase. Click below to
          reload the studio cleanly.
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="mt-6 rounded-full border border-cyber-cyan bg-cyber-cyan/15 px-6 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.18em] text-cyber-cyan transition hover:bg-cyber-cyan hover:text-slate-950"
        >
          Reload Studio
        </button>
      </div>
    </div>
  );
}
