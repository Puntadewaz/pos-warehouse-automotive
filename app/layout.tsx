import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gudang & Penjualan Sparepart · Demo",
  description: "Demo sistem gudang dan penjualan sparepart mobil",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
