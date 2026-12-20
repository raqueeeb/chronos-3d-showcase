'use client';

import React, { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Activity,
  ArrowDown,
  ArrowUpRight,
  Camera,
  Check,
  Cpu,
  Eye,
  Layers,
  RotateCw,
  Shield,
  Sparkles,
  Watch,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  LUXURY_FEATURES,
  STRAP_COLORS,
  StrapColorId,
  TECHNICAL_SPECS_TABLE,
} from '@/types/watch';
import type { ModelTelemetry, RenderEngineTier } from '@/components/WatchCanvas';

const WatchCanvas = dynamic(() => import('@/components/WatchCanvas'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center">
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-[#070b12]/80 px-6 py-4 backdrop-blur-xl">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-cyber-cyan/25 border-t-cyber-cyan" />
        <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-cyber-cyan">
          Initializing WebGL2 Studio...
        </span>
      </div>
    </div>
  ),
});

export default function ShowcaseExperience() {
  const [strapColor, setStrapColor] = useState<StrapColorId>('obsidian');
  const [isXRay, setIsXRay] = useState<boolean>(false);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('front');
  const [presetNonce, setPresetNonce] = useState<number>(0);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const [engineTier, setEngineTier] = useState<RenderEngineTier>('webgl2');
  const [telemetry, setTelemetry] = useState<ModelTelemetry>({
    meshes: 18,
    vertices: 14168,
    triangles: 24968,
  });

  const activeStrapObj = STRAP_COLORS.find((s) => s.id === strapColor) ?? STRAP_COLORS[0];
  const activePresetObj = CAMERA_PRESETS.find((p) => p.id === activePreset) ?? CAMERA_PRESETS[0];

  const handleSelectPreset = useCallback((presetId: CameraPresetId, scrollToTop = false) => {
    setActivePreset(presetId);
    setPresetNonce((n) => n + 1);
    if (scrollToTop && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleModelLoaded = useCallback((data: ModelTelemetry) => {
    setTelemetry(data);
  }, []);

  // Scroll progress bar & IntersectionObserver smooth reveal animations
  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - doc.clientHeight;
      if (maxScroll > 0) {
        setScrollProgress(Math.min(1, Math.max(0, window.scrollY / maxScroll)));
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
          }
        });
      },
      { threshold: 0.14, rootMargin: '0px 0px -40px 0px' }
    );

    const revealEls = document.querySelectorAll('.reveal-card');
    revealEls.forEach((el) => observer.observe(el));

    return () => {
      window.removeEventListener('scroll', onScroll);
      observer.disconnect();
    };
  }, []);

  return (
    <div className="relative min-h-screen bg-obsidian text-slate-100">
      {/* Top Precision Scroll Progress Line */}
      <div className="fixed left-0 right-0 top-0 z-50 h-[2px] bg-white/5">
        <div
          className="h-full bg-gradient-to-r from-cyber-cyan via-sky-400 to-cyber-orange transition-[width] duration-150"
          style={{ width: `${Math.round(scrollProgress * 100)}%` }}
        />
      </div>

      {/* Fixed Luxury Header */}
      <header className="fixed left-0 right-0 top-0 z-40 border-b border-white/[0.06] bg-[#05070a]/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-8">
          <a href="#studio" className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyber-cyan/40 bg-cyber-cyan/10 text-cyber-cyan">
              <Watch className="h-4 w-4" />
            </span>
            <div className="flex flex-col">
              <span className="font-display text-sm font-bold tracking-[0.22em] text-white">
                CHRONOS <span className="text-cyber-cyan">TI-01</span>
              </span>
              <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-slate-400">
                Grade-5 Aerospace Edition
              </span>
            </div>
          </a>

          <nav className="hidden items-center gap-8 md:flex">
            <a
              href="#studio"
              className="font-mono text-xs uppercase tracking-[0.18em] text-slate-300 transition hover:text-cyber-cyan"
            >
              3D Configurator
            </a>
            <a
              href="#architecture"
              className="font-mono text-xs uppercase tracking-[0.18em] text-slate-300 transition hover:text-cyber-cyan"
            >
              Architecture
            </a>
            <a
              href="#specs"
              className="font-mono text-xs uppercase tracking-[0.18em] text-slate-300 transition hover:text-cyber-cyan"
            >
              Specifications
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <div className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 sm:flex">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isXRay ? 'animate-ping bg-cyber-orange' : 'bg-cyber-cyan'
                }`}
              />
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-300">
                {telemetry.meshes} Meshes · {telemetry.triangles.toLocaleString()} Tris
              </span>
            </div>
            <a
              href="#specs"
              className="rounded-full border border-cyber-cyan/35 bg-cyber-cyan/10 px-3.5 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-cyber-cyan transition hover:bg-cyber-cyan/20"
            >
              $2,490 · Specs
            </a>
          </div>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* SECTION 1: FULL-VIEWPORT INTERACTIVE 3D STUDIO & HUD OVERLAY          */}
      {/* ===================================================================== */}
      <section
        id="studio"
        className="studio-backdrop relative flex min-h-screen w-full flex-col justify-between overflow-hidden pt-16"
      >
        {/* Subtle CAD radial grid */}
        <div className="cad-grid-overlay pointer-events-none absolute inset-0" />

        {/* Interactive 3D WebGL Centerpiece Canvas */}
        <div
          className="absolute inset-0 z-10 h-full w-full cursor-grab active:cursor-grabbing"
          data-testid="watch-canvas-stage"
        >
          <WatchCanvas
            strapColor={strapColor}
            isXRay={isXRay}
            activePreset={activePreset}
            presetNonce={presetNonce}
            autoRotateUserEnabled={autoRotate}
            onModelLoaded={handleModelLoaded}
            onEngineResolved={setEngineTier}
          />
        </div>

        {/* UI Overlay Container (pointer-events-none so dragging works cleanly around HUD cards) */}
        <div className="pointer-events-none relative z-20 mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-[1440px] flex-col justify-between px-4 py-6 sm:px-8 sm:py-8">
          {/* Top Row: Left Editorial Hero Intro + Right Live Mode Telemetry */}
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
            <div className="pointer-events-auto max-w-md rounded-2xl border border-white/[0.07] bg-[#060a11]/65 p-5 backdrop-blur-md">
              <div className="mb-2 flex items-center gap-2">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-cyber-cyan" />
                <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-cyber-cyan">
                  Ti-6Al-4V Monobloc // Real-Time PBR
                </span>
              </div>
              <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                CHRONOS <span className="text-slate-400">TI-01</span>
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-slate-300/90 sm:text-sm">
                Sculpted Grade-5 brushed titanium smartwatch with a curved 1.77-IOR sapphire LTPO3
                OLED telemetry dial, 36-tooth haptic crown, and compression-molded FKM sport strap.
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-white/10 pt-3">
                <div className="flex flex-col">
                  <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-slate-400">
                    Active Lens
                  </span>
                  <span className="font-mono text-xs font-medium text-white">
                    {activePresetObj.code} · {activePresetObj.label}
                  </span>
                </div>
                <span className="h-6 w-px bg-white/10" />
                <div className="flex flex-col">
                  <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-slate-400">
                    Render Pipeline
                  </span>
                  <span
                    className={`font-mono text-xs font-medium ${
                      isXRay ? 'text-cyber-cyan' : 'text-emerald-400'
                    }`}
                  >
                    {isXRay
                      ? 'HOLOGRAPHIC X-RAY'
                      : engineTier === 'software'
                      ? 'CPU 3D RASTER STUDIO'
                      : engineTier === 'webgl1'
                      ? 'WEBGL COMPAT STUDIO'
                      : 'ACES PBR STUDIO'}
                  </span>
                </div>
              </div>
            </div>

            {/* Right Compact Interaction Hint & Auto-Orbit Pill */}
            <div className="pointer-events-auto flex items-center gap-2 self-start">
              <button
                type="button"
                data-testid="toggle-autorotate"
                onClick={() => setAutoRotate((prev) => !prev)}
                aria-pressed={autoRotate}
                className={`flex items-center gap-2 rounded-full border px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.15em] backdrop-blur-xl transition ${
                  autoRotate
                    ? 'border-cyber-cyan/40 bg-cyber-cyan/15 text-cyber-cyan'
                    : 'border-white/10 bg-[#080c14]/75 text-slate-400 hover:border-white/25 hover:text-white'
                }`}
              >
                <RotateCw className={`h-3.5 w-3.5 ${autoRotate ? 'animate-spin' : ''}`} style={{ animationDuration: '9s' }} />
                <span>{autoRotate ? 'Auto-Orbit On' : 'Auto-Orbit Paused'}</span>
              </button>
            </div>
          </div>

          {/* Bottom Row: Interactive 3D Configurator Control Dock */}
          <div className="mt-auto flex flex-col items-stretch justify-between gap-4 pt-12 lg:flex-row lg:items-end">
            {/* Left Bottom: Strap Color Configurator Card */}
            <div className="glass-panel pointer-events-auto rounded-2xl p-4 sm:p-5 lg:w-[410px]">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-slate-400">
                  01 // Fluoroelastomer Strap Finish
                </span>
                <span className="font-mono text-[10px] tracking-[0.16em] text-cyber-cyan">
                  {activeStrapObj.code}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2.5">
                {STRAP_COLORS.map((option) => {
                  const selected = strapColor === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      data-testid={`strap-${option.id}`}
                      aria-pressed={selected}
                      onClick={() => setStrapColor(option.id)}
                      className={`group flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                        selected
                          ? 'border-cyber-cyan/60 bg-white/[0.08] shadow-[0_0_24px_rgba(0,240,255,0.14)]'
                          : 'border-white/10 bg-white/[0.02] hover:border-white/25 hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span
                          className="flex h-6 w-6 items-center justify-center rounded-full border border-white/25 shadow-inner"
                          style={{ backgroundColor: option.hex }}
                        >
                          {selected && (
                            <Check
                              className={`h-3.5 w-3.5 ${
                                option.id === 'alpine' ? 'text-slate-900' : 'text-white'
                              }`}
                            />
                          )}
                        </span>
                        <span
                          className={`h-1.5 w-1.5 rounded-full transition ${
                            selected ? 'bg-cyber-cyan' : 'bg-transparent'
                          }`}
                        />
                      </div>
                      <span className="mt-2 text-xs font-semibold text-white">
                        {option.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
                <span>{activeStrapObj.finish}</span>
                <span className="font-mono text-[10px] text-slate-500">Drag to orbit · Scroll to zoom</span>
              </div>
            </div>

            {/* Center Scroll Cue (Desktop) */}
            <a
              href="#architecture"
              className="pointer-events-auto hidden items-center gap-2 self-center rounded-full border border-white/10 bg-[#080c14]/75 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-slate-300 backdrop-blur-md transition hover:border-cyber-cyan/40 hover:text-cyber-cyan xl:flex"
            >
              <span>Scroll Specs</span>
              <ArrowDown className="h-3.5 w-3.5 animate-bounce" />
            </a>

            {/* Right Bottom: Camera Presets + X-Ray / Wireframe Toggle Card */}
            <div className="glass-panel pointer-events-auto rounded-2xl p-4 sm:p-5 lg:w-[460px]">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.22em] text-slate-400">
                  <Camera className="h-3.5 w-3.5 text-cyber-cyan" />
                  02 // Camera Presets & CAD Diagnostics
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  {activePresetObj.code}
                </span>
              </div>

              {/* 3 Camera Preset Buttons */}
              <div className="mt-3 grid grid-cols-3 gap-2">
                {CAMERA_PRESETS.map((preset) => {
                  const isSelected = activePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`preset-${preset.id}`}
                      aria-pressed={isSelected}
                      onClick={() => handleSelectPreset(preset.id)}
                      className={`rounded-xl border px-3 py-2.5 text-center font-mono text-[11px] font-medium uppercase tracking-[0.12em] transition ${
                        isSelected
                          ? 'border-cyber-cyan/60 bg-cyber-cyan/15 text-cyber-cyan shadow-[0_0_20px_rgba(0,240,255,0.16)]'
                          : 'border-white/10 bg-white/[0.025] text-slate-300 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {/* X-Ray / Wireframe Toggle Switch */}
              <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5">
                <div className="flex items-center gap-2.5">
                  <Layers
                    className={`h-4 w-4 ${isXRay ? 'text-cyber-cyan' : 'text-slate-400'}`}
                  />
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-white">
                      X-Ray / Wireframe View
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      Inspect internal OLED, crown gear & optical sensors
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  data-testid="toggle-xray"
                  aria-checked={isXRay}
                  onClick={() => setIsXRay((prev) => !prev)}
                  className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full border px-1 transition duration-200 ${
                    isXRay
                      ? 'border-cyber-cyan bg-cyber-cyan/25'
                      : 'border-white/15 bg-slate-900'
                  }`}
                  style={{ width: '52px' }}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full transition duration-200 ${
                      isXRay
                        ? 'translate-x-[22px] bg-cyber-cyan shadow-[0_0_12px_#00f0ff]'
                        : 'translate-x-0 bg-slate-400'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* SECTION 2: LUXURY ENGINEERING ARCHITECTURE (SMOOTH SCROLL REVEALS)    */}
      {/* ===================================================================== */}
      <section
        id="architecture"
        className="relative z-20 border-t border-white/[0.07] bg-gradient-to-b from-[#05070a] via-[#070b12] to-[#05070a] py-24 sm:py-32"
      >
        <div className="mx-auto max-w-[1320px] px-4 sm:px-8">
          <div className="reveal-card max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyber-cyan/30 bg-cyber-cyan/10 px-3.5 py-1 font-mono text-[10px] uppercase tracking-[0.22em] text-cyber-cyan">
              <Sparkles className="h-3.5 w-3.5" />
              Horological Engineering & Materials
            </div>
            <h2 className="mt-5 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">
              Forged from Aerospace Billet.{' '}
              <span className="text-slate-400">Calibrated to the Micron.</span>
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-300/85 sm:text-lg">
              Every surface of the CHRONOS TI-01 balances extreme structural resilience with
              high-horology light play—combining directional brushed Grade-5 titanium, diamond-polished
              30° bevels, and a 3,000-nit neon-cyan telemetry array under domed sapphire.
            </p>
          </div>

          {/* 4 Luxury Architecture Feature Cards */}
          <div className="mt-14 grid gap-6 md:grid-cols-2">
            {LUXURY_FEATURES.map((feature, idx) => (
              <article
                key={feature.index}
                style={{ transitionDelay: `${idx * 80}ms` }}
                className="reveal-card group relative flex flex-col justify-between rounded-3xl border border-white/[0.08] bg-white/[0.02] p-7 backdrop-blur-sm transition hover:border-cyber-cyan/35 hover:bg-white/[0.035] sm:p-9"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs uppercase tracking-[0.22em] text-cyber-cyan">
                      {feature.index} // {feature.tag}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectPreset(feature.linkedPreset, true)}
                      className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-slate-300 transition hover:border-cyber-cyan/50 hover:text-cyber-cyan"
                    >
                      <span>Inspect 3D</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </div>

                  <div className="mt-6 flex items-baseline gap-2.5">
                    <span className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
                      {feature.metric}
                    </span>
                    <span className="font-mono text-xs uppercase tracking-[0.2em] text-slate-400">
                      {feature.metricUnit}
                    </span>
                  </div>

                  <h3 className="mt-4 font-display text-xl font-semibold text-white sm:text-2xl">
                    {feature.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-300/85">
                    {feature.description}
                  </p>
                </div>

                <ul className="mt-6 space-y-2 border-t border-white/[0.07] pt-5">
                  {feature.highlights.map((item) => (
                    <li
                      key={item}
                      className="flex items-center gap-2.5 font-mono text-xs text-slate-300"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-cyber-cyan" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>

          {/* Interactive CAD Diagnostic Callout Strip */}
          <div className="reveal-card mt-12 flex flex-col items-start justify-between gap-6 rounded-3xl border border-cyber-cyan/25 bg-gradient-to-r from-cyber-cyan/[0.08] via-slate-900/70 to-cyber-orange/[0.08] p-7 sm:flex-row sm:items-center sm:p-9">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-cyber-cyan/40 bg-cyber-cyan/15 text-cyber-cyan">
                <Eye className="h-5 w-5" />
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-cyber-cyan">
                  Real-Time Topology Diagnostic
                </span>
                <h3 className="mt-1 font-display text-xl font-bold text-white sm:text-2xl">
                  Launch Holographic X-Ray Wireframe Inspection
                </h3>
                <p className="mt-1 text-sm text-slate-300/85">
                  Peel back the CNC titanium monobloc in real time to examine all{' '}
                  {telemetry.triangles.toLocaleString()} optimized triangles, internal dial layers, and
                  the quad-LED zirconia sensor array.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsXRay(true);
                handleSelectPreset('crown', true);
              }}
              className="shrink-0 rounded-full border border-cyber-cyan bg-cyber-cyan/20 px-6 py-3 font-mono text-xs font-semibold uppercase tracking-[0.18em] text-cyber-cyan transition hover:bg-cyber-cyan hover:text-slate-950"
            >
              Activate X-Ray Studio ↑
            </button>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* SECTION 3: COMPLETE LUXURY TECHNICAL SPECIFICATION MATRIX             */}
      {/* ===================================================================== */}
      <section
        id="specs"
        className="relative z-20 border-t border-white/[0.07] bg-[#05070a] py-24 sm:py-32"
      >
        <div className="mx-auto max-w-[1320px] px-4 sm:px-8">
          <div className="reveal-card flex flex-col justify-between gap-6 border-b border-white/10 pb-10 lg:flex-row lg:items-end">
            <div>
              <span className="font-mono text-xs uppercase tracking-[0.24em] text-cyber-cyan">
                03 // Complete Specification Dossier
              </span>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">
                Technical Specifications
              </h2>
            </div>

            <div className="flex flex-wrap gap-3">
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5">
                <Shield className="h-4 w-4 text-cyber-cyan" />
                <span className="font-mono text-xs text-slate-200">10 ATM Dive Rated</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5">
                <Activity className="h-4 w-4 text-cyber-orange" />
                <span className="font-mono text-xs text-slate-200">ECG + SpO2 Array</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5">
                <Cpu className="h-4 w-4 text-cyber-cyan" />
                <span className="font-mono text-xs text-slate-200">18-Day Silicon Battery</span>
              </div>
            </div>
          </div>

          <div className="mt-12 grid gap-8 lg:grid-cols-3">
            {TECHNICAL_SPECS_TABLE.map((group, gIdx) => (
              <div
                key={group.category}
                style={{ transitionDelay: `${gIdx * 90}ms` }}
                className="reveal-card rounded-3xl border border-white/[0.08] bg-white/[0.02] p-7"
              >
                <h3 className="font-display text-lg font-semibold tracking-wide text-white">
                  {group.category}
                </h3>
                <dl className="mt-6 divide-y divide-white/[0.07]">
                  {group.items.map((row) => (
                    <div key={row.label} className="py-3.5 first:pt-0 last:pb-0">
                      <dt className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">
                        {row.label}
                      </dt>
                      <dd className="mt-1 text-sm font-medium text-slate-100">{row.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.07] bg-[#040609] py-10">
        <div className="mx-auto flex max-w-[1320px] flex-col items-center justify-between gap-4 px-4 text-center sm:flex-row sm:px-8 sm:text-left">
          <div>
            <span className="font-display text-sm font-bold tracking-[0.22em] text-white">
              CHRONOS <span className="text-cyber-cyan">TI-01</span>
            </span>
            <p className="mt-1 font-mono text-[11px] text-slate-400">
              Modeled in Blender 5.3 · Rendered in Real-Time WebGL2 with Next.js & React Three Fiber.
            </p>
          </div>
          <a
            href="#studio"
            className="rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.18em] text-slate-300 transition hover:border-cyber-cyan/40 hover:text-cyber-cyan"
          >
            Back to 3D Studio ↑
          </a>
        </div>
      </footer>
    </div>
  );
}
