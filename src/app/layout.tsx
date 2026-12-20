import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'CHRONOS TI-01 | Interactive 3D Titanium Smartwatch Showcase',
  description:
    'Explore the CHRONOS TI-01 aerospace Grade-5 titanium smartwatch in real-time 3D. Featuring a curved sapphire LTPO3 OLED face, 36-tooth knurled crown, X-Ray CAD telemetry mode, and customizable fluoroelastomer sport straps.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        suppressHydrationWarning
        className="bg-obsidian text-slate-100 antialiased selection:bg-cyber-cyan/25 selection:text-cyber-cyan"
      >
        {children}
      </body>
    </html>
  );
}
