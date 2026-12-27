import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@/components/foundation.css";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "AXIOM — Financial Black Box for AI",
    template: "%s — AXIOM",
  },
  description:
    "A governance platform for recording AI agent financial decisions, policy context, authorization, and verifiable evidence.",
  applicationName: "AXIOM",
};

export const viewport: Viewport = {
  themeColor: "#F4F5F7",
  colorScheme: "light",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
