import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/space-grotesk/index.css";
import "./globals.css";
import { QueryProvider } from "@/lib/query-client";
import { ToastProvider } from "@/components/ui/toast-provider";
import { Opening } from "@/components/motion/opening";
import type { Metadata, Viewport } from "next";
export const metadata: Metadata = {
  title: "Elvrix Management",
  applicationName: "Elvrix",
  appleWebApp: { capable: true, title: "Elvrix", statusBarStyle: "black" },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b1016",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <QueryProvider>
          <ToastProvider>{children}</ToastProvider>
        </QueryProvider>
        <Opening />
      </body>
    </html>
  );
}
