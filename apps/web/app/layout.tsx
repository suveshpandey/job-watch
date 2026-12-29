import type { ReactNode } from "react";
import "./globals.css";
import { DataProvider } from "@/lib/data-context";
import { Header } from "@/components/Header";
import { StaleBanner } from "@/components/StaleBanner";

export const metadata = {
  title: "JobWatch",
  description: "Software engineering jobs from top companies, in one place",
};

// Set the theme class before paint to avoid a flash.
const themeScript = `try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="min-h-screen antialiased">
        <DataProvider>
          <Header />
          <StaleBanner />
          <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
        </DataProvider>
      </body>
    </html>
  );
}
