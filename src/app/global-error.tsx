'use client';

import React from 'react';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en" className="dark">
      <body className="flex min-h-screen items-center justify-center bg-[#05070a] px-6 text-center text-white">
        <div className="max-w-md rounded-3xl border border-white/15 bg-[#0a0f18] p-8">
          <h2 className="text-xl font-bold">CHRONOS TI-01 Studio Recovery</h2>
          <p className="mt-2 text-sm text-slate-300">
            The 3D graphics pipeline encountered an interruption. Click below to restart.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="mt-6 rounded-full border border-cyan-400 bg-cyan-400/20 px-6 py-2.5 text-xs font-semibold uppercase tracking-widest text-cyan-300"
          >
            Restart Showcase
          </button>
        </div>
      </body>
    </html>
  );
}
