import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SideNav, TopBar } from "@/components/app-chrome";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Alpine Outdoor – Support Copilot",
  description: "AI-assisted customer support prototype. The system suggests, a human decides.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <TopBar />
        <div className="flex flex-1">
          <SideNav />
          <div className="flex min-w-0 flex-1 flex-col bg-white">{children}</div>
        </div>
      </body>
    </html>
  );
}
