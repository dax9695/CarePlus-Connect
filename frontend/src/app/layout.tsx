import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  title: "CarePlus Connect | Smart OPD Queue & Hospital Portal",
  description:
    "Live OPD queue tracking, ML wait-time prediction, dynamic diagnostic routing, campus wayfinding, and multilingual lab report explanations for Zydus Hospitals, Ahmedabad.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen font-sans text-slate-100">
        {children}
      </body>
    </html>
  );
}
