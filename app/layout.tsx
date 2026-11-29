import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VALK Key Auth",
  description: "VALK license key administration",
  icons: { icon: "/valk-logo.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
