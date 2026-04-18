import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Yarbo 战略分析",
  description: "Yarbo strategic analysis tool — internal use",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
