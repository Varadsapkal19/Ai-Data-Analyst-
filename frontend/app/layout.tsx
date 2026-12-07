import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Data Analytics Workspace",
  description:
    "AI-powered data analytics, visualization, SQL/Pandas generation, and anomaly detection workspace.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased bg-canvas text-ink">
        {children}
      </body>
    </html>
  );
}
