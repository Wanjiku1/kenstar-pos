import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Kenstar POS | Checkout Terminal",
  description: "Standalone Point of Sale terminal for Kenstar Uniforms.",
  manifest: "/pos/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Kenstar POS",
  },
};

export default function PosLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}