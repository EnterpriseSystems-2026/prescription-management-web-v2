import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Drugs 4U · Prescription Management System",
  description: "COMP70047 Enterprise Systems — Staff Prescription Management Workstation",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
