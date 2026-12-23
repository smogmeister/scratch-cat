import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { Londrina_Solid, Schibsted_Grotesk } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const schibsted = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-schibsted" });
const londrina = Londrina_Solid({ subsets: ["latin"], weight: "900", variable: "--font-londrina" });

export const metadata: Metadata = {
  title: "Good Boy",
  description: "A small game about scratching one particular cat.",
};

// Under the camera and the home bar too: globals.css keeps the words clear of both.
export const viewport: Viewport = { themeColor: "#4e8794", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="light" className={`${schibsted.variable} ${londrina.variable}`}>
      <body>
        <Providers>{children}</Providers>
        <Analytics />
      </body>
    </html>
  );
}
