import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      id: "/pos",
      name: "Kenstar POS",
      short_name: "Kenstar POS",
      description: "Standalone Point of Sale Terminal for Kenstar Uniforms",
      start_url: "/pos",
      scope: "/pos",
      display: "standalone",
      background_color: "#0f172a",
      theme_color: "#007a43",
      icons: [
        { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      ],
    },
    {
      headers: {
        "Content-Type": "application/manifest+json; charset=utf-8",
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}