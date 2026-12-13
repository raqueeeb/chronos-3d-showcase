# CHRONOS TI-01 — Interactive 3D Titanium Smartwatch Showcase

An end-to-end luxury 3D product configurator and horological showcase featuring a custom-modeled **Grade-5 Titanium Smartwatch (`watch.glb`)** authored procedurally in **Blender 5.3** and rendered in real time with **Next.js (App Router)**, **Tailwind CSS**, and **React Three Fiber**.

## Highlights

- **Bespoke Blender 5.3 glTF 2.0 Asset (`public/models/watch.glb`)**
  - 18 precision-engineered components (24,968 triangles, centered at origin `(0, 0, 0)`).
  - Sculpted 8-facet brushed Grade-5 titanium chassis, 12-notch raised metallic bezel, 36-tooth knurled titanium crown with neon-cyan seal ring, domed 1.77-IOR curved sapphire crystal, emissive neon-cyan OLED telemetry dial, 3D applied indices & live sweeping second hand, zirconia ceramic biometric optical array, and 18-ribbed fluoroelastomer sport strap.
  - 8 packed high-resolution PBR texture maps (directional brushed titanium albedo/roughness/normal, micro-pebble silicone albedo/roughness/normal, 1024×1024 guilloché OLED dial albedo & emissive maps).
- **Interactive Real-Time 3D Web App**
  - **Dynamic Strap Color Configurator**: Smoothly transitions the 3D fluoroelastomer strap mesh between **Obsidian Black**, **Cyber Orange**, and **Alpine White** while preserving tactile normal & roughness maps.
  - **Camera Presets**: Damped orbital camera transitions across **Front Dial**, **Side Crown**, and **Macro Strap**, paired with gentle idle auto-rotation.
  - **Holographic X-Ray / Wireframe View**: Toggles a translucent CAD wireframe schematic across all 18 meshes to inspect internal watch layers and topology.
  - **Editorial Product Architecture**: Smooth scroll-reveal luxury technical specifications linked directly to 3D inspection angles.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000` to explore the 3D configurator.
