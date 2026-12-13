export type StrapColorId = 'obsidian' | 'orange' | 'alpine';

export interface StrapColorOption {
  id: StrapColorId;
  name: string;
  hex: string;
  meshHex: string;
  accentHex: string;
  code: string;
  finish: string;
}

export type CameraPresetId = 'front' | 'crown' | 'strap';

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  code: string;
  description: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const STRAP_COLORS: StrapColorOption[] = [
  {
    id: 'obsidian',
    name: 'Obsidian Black',
    hex: '#161920',
    meshHex: '#202530',
    accentHex: '#00f0ff',
    code: 'FKM-01 // CARBON',
    finish: 'Vulcanized Matte Fluoroelastomer',
  },
  {
    id: 'orange',
    name: 'Cyber Orange',
    hex: '#ff551a',
    meshHex: '#ff551a',
    accentHex: '#ff7847',
    code: 'FKM-02 // SOLAR',
    finish: 'High-Vis Expedition Fluoroelastomer',
  },
  {
    id: 'alpine',
    name: 'Alpine White',
    hex: '#eef2f7',
    meshHex: '#edf2f8',
    accentHex: '#c8d6e8',
    code: 'FKM-03 // ARCTIC',
    finish: 'Ceramic-Matte Fluoroelastomer',
  },
];

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'front',
    label: 'Front Dial',
    code: 'CAM-01',
    description: 'Curved Sapphire LTPO3 OLED & 12-Notch Titanium Bezel',
    position: [0.24, 0.14, 5.55],
    target: [0.05, -0.02, 0.22],
  },
  {
    id: 'crown',
    label: 'Side Crown',
    code: 'CAM-02',
    description: '36-Tooth Knurled Titanium Crown & Sapphire Meniscus Profile',
    position: [3.35, 0.28, 1.68],
    target: [0.52, -0.02, 0.48],
  },
  {
    id: 'strap',
    label: 'Macro Strap',
    code: 'CAM-03',
    description: 'Ribbed Sport Fluoroelastomer Band, Clasp & Biometric Array',
    position: [-2.55, 1.08, -2.25],
    target: [0.0, 0.18, -0.32],
  },
];

export interface SpecFeature {
  index: string;
  tag: string;
  title: string;
  metric: string;
  metricUnit: string;
  description: string;
  highlights: string[];
  linkedPreset: CameraPresetId;
}

export const LUXURY_FEATURES: SpecFeature[] = [
  {
    index: '01',
    tag: 'CHASSIS ARCHITECTURE',
    title: '5-Axis CNC Grade-5 Titanium Monobloc',
    metric: '47.0',
    metricUnit: 'mm Ti-6Al-4V',
    description:
      'Machined from aerospace-grade Ti-6Al-4V billet with an 8-facet cushion silhouette, directional satin-brushed flanks, diamond-cut 30° chamfers, and integrated crown-guard shoulders.',
    highlights: [
      '12-notch raised tachymetric titanium bezel',
      '10 ATM / 100m EN13319 dive certification',
      '41.8g ultra-low inertia chassis mass',
    ],
    linkedPreset: 'front',
  },
  {
    index: '02',
    tag: 'OPTICS & TELEMETRY',
    title: 'Domed Sapphire Crystal & Neon-Cyan OLED',
    metric: '3,000',
    metricUnit: 'nits LTPO3',
    description:
      'A double-cambered 1.77-IOR synthetic sapphire meniscus sits above a pitch-black guilloché OLED telemetry dial with physical 3D skeletonized hands and Super-LumiNova cyan baton indices.',
    highlights: [
      '1–120 Hz adaptive always-on telemetry refresh',
      'Tri-compax chronograph + live ECG waveform',
      'Hydrophobic & dual-side anti-reflective coating',
    ],
    linkedPreset: 'front',
  },
  {
    index: '03',
    tag: 'PRECISION CONTROLS',
    title: '36-Ridge Haptic Crown & Action Trigger',
    metric: '0.05°',
    metricUnit: 'Hall Encoder',
    description:
      'Contactless magnetic optical encoding translates every micro-click of the 36-tooth knurled titanium crown into linear haptic feedback, paired with a recessed anodized neon-cyan seal ring.',
    highlights: [
      '36 trapezoidal axial grip ridges for gloved operation',
      'Programmable 4-o’clock stadium titanium action trigger',
      'Triple-gasket high-pressure stem isolation',
    ],
    linkedPreset: 'crown',
  },
  {
    index: '04',
    tag: 'ERGONOMICS & SENSORS',
    title: 'Ribbed FKM Sport Strap & Zirconia Array',
    metric: '18',
    metricUnit: 'Molded Ribs',
    description:
      'Compression-molded high-density fluoroelastomer features transverse ventilation corrugations and micro-pebble skin channels, framing the rear dark zirconia ceramic PPG/SpO2 optical dome.',
    highlights: [
      'Instant dynamic finish swap: Obsidian, Cyber Orange, Alpine',
      'Low-profile brushed titanium deployment clasp',
      'Quad-LED multi-wavelength biometric heart & blood-oxygen array',
    ],
    linkedPreset: 'strap',
  },
];

export const TECHNICAL_SPECS_TABLE: { category: string; items: { label: string; value: string }[] }[] = [
  {
    category: 'Case & Crystal',
    items: [
      { label: 'Chassis Alloy', value: 'Aerospace Grade-5 Titanium (Ti-6Al-4V)' },
      { label: 'Case Diameter / Thickness', value: '47.0 mm × 13.4 mm (Domed Meniscus)' },
      { label: 'Crystal Material', value: 'Domed Synthetic Sapphire (9 Mohs, IOR 1.77)' },
      { label: 'Caseback', value: 'Sintered Dark Zirconia Ceramic Optical Dome' },
      { label: 'Water Resistance', value: '10 ATM / 100 Meters (ISO 22810 / EN13319)' },
    ],
  },
  {
    category: 'Display & Horology',
    items: [
      { label: 'Display Panel', value: '1.52" Circular LTPO3 AMOLED (480 × 480 px, 326 PPI)' },
      { label: 'Peak Luminance', value: '3,000 nits HDR / 1.0 nit Night Aviation Mode' },
      { label: 'Physical Hands', value: 'CNC Titanium Skeleton Hands + Neon-Cyan Sweep Second' },
      { label: 'Applied Indices', value: '12 Floating Diamond-Cut Batons with Cyan Lume' },
      { label: 'Telemetry Complications', value: 'Tri-Subdial Chrono, Live ECG Trace, Power Reserve Arc' },
    ],
  },
  {
    category: 'Strap & Biometrics',
    items: [
      { label: 'Strap Compound', value: 'Compression-Molded High-Density Fluoroelastomer (FKM)' },
      { label: 'Colorways', value: 'Obsidian Black / Cyber Orange / Alpine White' },
      { label: 'Clasp Hardware', value: 'Brushed Grade-5 Titanium Fold-Over Deployment Buckle' },
      { label: 'Biometric Suite', value: 'Quad-LED Optical PPG, SpO2, Medical-Grade ECG, Skin Temp' },
      { label: 'Battery & Autonomy', value: '620 mAh Silicon-Anode — 18 Days Mixed / 72h Dual-Band L1+L5 GPS' },
    ],
  },
];
