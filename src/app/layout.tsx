import type { Metadata, Viewport } from "next";
import { APP_DESCRIPTION, APP_NAME, BRAND_BG } from "@/lib/brand";
import { fontVariables } from "@/rr-design/fonts/fonts";
import "./globals.css";

/**
 * `dark` va fijo en <html>: no hay toggle de tema. Es doctrina de rr-design
 * ("two themes with a mood, not a toggle" — doctrine/00-philosophy.md) y además
 * el logo es cromo sobre placa negra: en claro pierde todo el carácter. Los
 * tokens de :root existen en el skin por si algún día se decide lo contrario.
 */
export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description: APP_DESCRIPTION,
  applicationName: APP_NAME,
  appleWebApp: {
    capable: true,
    title: APP_NAME,
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
  // App privada de una sola persona: nada de esto debe acabar en un índice.
  robots: { index: false, follow: false, nocache: true },
};

export const viewport: Viewport = {
  themeColor: BRAND_BG,
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="es"
      className={`${fontVariables} dark h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
