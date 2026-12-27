import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "ThauID — Digital Addressing for Nepal",
    template: "%s | ThauID",
  },
  description:
    "Landmark-anchored digital addresses for Nepal. Pin your gate to 3-meter H3 precision with a photo and 5-second voice note for effortless delivery.",
  applicationName: "ThauID",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "ThauID",
  },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icon.svg", type: "image/svg+xml" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0f172a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${inter.variable} h-full antialiased`}
    >
      <body
        suppressHydrationWarning
        className="min-h-full bg-slate-950 font-sans text-slate-900 selection:bg-indigo-600 selection:text-white"
      >
        {children}
      </body>
    </html>
  );
}
