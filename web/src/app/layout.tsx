import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { AppShell } from "@/components/shell/AppShell";
import { getDb } from "@/lib/db";
import { getEvent } from "@/lib/metrics";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Growth Center — CampusFest attendee growth",
  description: "Analytics dashboard, campaign management and AI growth copilot for festival attendee acquisition.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const db = await getDb();
  const ev = await getEvent(db);
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full font-sans text-[13px]">
        <Suspense>
          <AppShell defaultAsOf={ev.history_end} minDate={ev.history_start} maxDate={ev.history_end} eventName={ev.event_name}>
            {children}
          </AppShell>
        </Suspense>
      </body>
    </html>
  );
}
