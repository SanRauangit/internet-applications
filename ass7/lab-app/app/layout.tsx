import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "My first deployed app",
  description: "Deployed during the lab",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}