import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ZydusCare Flow | Smart OPD Queue & Patient Journey Companion",
  description:
    "Live OPD queue tracking, ML wait-time prediction, dynamic diagnostic routing, campus wayfinding, and multilingual lab report explanations for Zydus Hospitals, Ahmedabad.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F8FAFC] font-sans text-[#0F2942]">
        {children}
      </body>
    </html>
  );
}
