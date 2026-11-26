import type { Metadata } from "next";
import Link from "next/link";
import { Glasses, ScanFace, ShieldCheck } from "lucide-react";
import { HeaderFitBadge } from "@/components/size-matcher/HeaderFitBadge";
import "./globals.css";

export const metadata: Metadata = {
  title: "OptiFit | Millimeter-Accurate Eyewear & Face Shape Store",
  description:
    "Match glasses by exact temple-arm measurements (A □ DBL - T) and find frames tailored to your face shape.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-zinc-50 text-zinc-950 antialiased">
        <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <Link
              href="/"
              className="flex items-center gap-2 text-lg font-bold tracking-tight text-zinc-950"
            >
              <Glasses className="h-5 w-5 text-emerald-600" />
              <span>OptiFit</span>
            </Link>

            <nav className="flex items-center gap-4 text-sm font-medium text-zinc-600 sm:gap-6">
              <Link href="/catalog" className="hover:text-zinc-950">
                Catalog
              </Link>
              <Link
                href="/scan"
                className="inline-flex items-center gap-1.5 hover:text-zinc-950"
              >
                <ScanFace className="h-4 w-4" />
                <span className="hidden sm:inline">Face Scan</span>
              </Link>
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 hover:text-zinc-950"
              >
                <ShieldCheck className="h-4 w-4" />
                <span className="hidden sm:inline">Admin</span>
              </Link>
              <HeaderFitBadge />
            </nav>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
      </body>
    </html>
  );
}
