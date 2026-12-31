import type { MetadataRoute } from "next";
// Lets phones install the website as an app: home screen icon, full screen.
// There is no service worker on purpose: attendance and money are never cached.
export default function manifest(): MetadataRoute.Manifest {
  const icon = (size: number, purpose: "any" | "maskable") => ({
    src: `/icons/icon-${size}.png`,
    sizes: `${size}x${size}`,
    type: "image/png",
    purpose,
  });
  return {
    id: "/",
    name: "Elvrix Management",
    short_name: "Elvrix",
    description: "Attendance, work updates and project ideas for the Elvrix team.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0b1016",
    theme_color: "#0b1016",
    icons: [
      icon(192, "any"),
      icon(512, "any"),
      icon(192, "maskable"),
      icon(512, "maskable"),
    ],
  };
}
