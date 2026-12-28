import "./globals.css";
import { ThemeProvider } from "@/components/ui/theme-provider";
import type { Metadata } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import { getSiteUrl } from "@/lib/seo";

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: "variable",
  display: "swap",
  variable: "--font-ibm-plex-sans",
});

export const metadata: Metadata = {
  metadataBase: getSiteUrl(),
  title: { default: "Meldora | Workspace for Software Teams", template: "%s | Meldora" },
  description:
    "Keep your team's tasks, documents, decisions, conversations, and GitHub work together in Meldora.",
  openGraph: {
    type: "website",
    siteName: "Meldora",
    title: "Meldora | Workspace for Software Teams",
    description: "Keep your team's tasks, documents, decisions, conversations, and GitHub work together in Meldora.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Meldora | Workspace for Software Teams",
    description: "Keep your team's tasks, documents, decisions, conversations, and GitHub work together in Meldora.",
    images: ["/opengraph-image"],
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48", type: "image/x-icon" },
      { url: "/meldora-mark.svg", type: "image/svg+xml" },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={ibmPlexSans.variable}
      suppressHydrationWarning
    >
      <body className="min-h-screen flex flex-col bg-background text-foreground font-sans">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
