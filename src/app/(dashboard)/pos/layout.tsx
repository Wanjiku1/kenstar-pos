import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Kenstar POS | Checkout Terminal",
  manifest: "/pos/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Kenstar POS",
  },
};

export default function PosLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}