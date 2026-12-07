import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Voice AI Studio",
  description: "Narración neural en portugués de Brasil y español: terror, misterio y documentales.",
  appleWebApp: { capable: true, title: "Voice Studio", statusBarStyle: "black-translucent" },
  manifest: "/manifest.webmanifest",
  icons: { apple: "/icon.svg", icon: "/icon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#09090f",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className="antialiased">{children}</body>
    </html>
  );
}
