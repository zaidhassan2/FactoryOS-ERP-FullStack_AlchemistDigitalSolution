import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import { AppProviders } from "@/components/providers/AppProviders";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-outfit",
  display: "swap",
});

export const metadata: Metadata = {
  title: "FactoryOS | Factory operations by role",
  description:
    "FactoryOS is a role-based factory ERP. From the machine operator to the CEO, every role sees and controls exactly what their job requires.",
  openGraph: {
    title: "FactoryOS | Factory operations by role",
    description:
      "FactoryOS is a role-based factory ERP. From the machine operator to the CEO, every role sees and controls exactly what their job requires.",
    type: "website",
    siteName: "FactoryOS",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={outfit.variable} data-scroll-behavior="smooth">
      <body className="font-sans text-[#1A1A1A] antialiased selection:bg-[#FF4B1F]/20 selection:text-[#1A1A1A]">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
