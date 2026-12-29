
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NOVA AI - Ultimate AI Workspace",
  description:
    "Ruang kerja AI dengan akses model gratis yang tersedia, pembuatan gambar publik, dan tanpa fallback berbayar.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
