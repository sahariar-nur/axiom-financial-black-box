import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { MotionController } from "@/components/motion-controller";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "AXIOM — Financial Black Box for AI",
    template: "%s — AXIOM",
  },
  description:
    "A planned web platform for recording AI agent financial decisions, policy context, authorization, and verifiable evidence.",
  applicationName: "AXIOM",
};

export const viewport: Viewport = {
  themeColor: "#0F1115",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <div className="scroll-sentinel" data-scroll-sentinel aria-hidden="true" />
        {children}
        <MotionController />
      </body>
    </html>
  );
}
