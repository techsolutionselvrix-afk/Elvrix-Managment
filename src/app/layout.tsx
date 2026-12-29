import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/space-grotesk/index.css";
import "./globals.css";
import { Workspace } from "@/lib/workspace";
import { QueryProvider } from "@/lib/query-client";
import { ToastProvider } from "@/components/ui/toast-provider";
export const metadata = { title: "Elvrix Management" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <QueryProvider>
          <ToastProvider>
            <Workspace>{children}</Workspace>
          </ToastProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
