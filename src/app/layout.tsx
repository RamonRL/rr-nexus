import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { APP_DESCRIPTION, APP_NAME, BRAND_BG } from "@/lib/brand";
import { THEME_COOKIE, themeFrom } from "@/lib/theme";
import { fontVariables } from "@/rr-design/fonts/fonts";
import "./globals.css";

/**
 * Oscuro por defecto, y claro si Ramon lo elige con el botón de la cabecera.
 * La elección va en una cookie que se lee aquí, en el servidor, para que el
 * `<html>` salga ya con su clase y no haya fogonazo al cargar en claro. Los
 * tokens de los dos temas están en el skin (`:root` claro, `.dark` oscuro).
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

export async function generateViewport(): Promise<Viewport> {
  const theme = themeFrom((await cookies()).get(THEME_COOKIE)?.value);
  return {
    themeColor: BRAND_BG,
    colorScheme: theme,
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
  };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const theme = themeFrom((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <html
      lang="es"
      className={`${fontVariables} ${theme === "dark" ? "dark" : ""} h-full antialiased`}
      style={{ colorScheme: theme }}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
