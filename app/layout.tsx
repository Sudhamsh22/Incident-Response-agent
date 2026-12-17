import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Retrace · Incident response, with memory",
  description:
    "An incident copilot that learns from your team's past outages. Investigate alerts, recall evidence, and remember what worked.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
