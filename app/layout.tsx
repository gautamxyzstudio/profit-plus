import type { Metadata } from "next";
import { Outfit, Manrope } from "next/font/google";
import Script from "next/script";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Profit Plus | Automate Your Stock Investment",
  description:
    "Let AI handle your stock investments — automatically buy low and sell high with zero manual effort.",
  icons: {
    icon: "/favicon.ico",
  },
  robots: {
    index: true,
    follow: true,
  },
};

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import WebsiteLoader from "@/components/WebsiteLoader";
import { CanonicalURL } from "@/components/canonicalURL/CanonicalURL";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} ${manrope.variable} scroll-smooth antialiased`}
    >
      <head>
        <meta name="google-site-verification" content="KRvW8ZeiACsNAXjSCMH8gbcVrIpTuy4io5hX__NG79c" />
        <CanonicalURL />
        {/* Microsoft Clarity Global Tracking */}
        <Script id="microsoft-clarity" strategy="beforeInteractive">
          {`
            (function(c,l,a,r,i,t,y){
              c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
              t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
              y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
            })(window, document, "clarity", "script", "xiphqmr40a");
          `}
        </Script>
      </head>
      <body className="min-h-screen bg-white text-white flex flex-col font-['Manrope'] selection:bg-[#199250] selection:text-white">
        {/* Website Open Loading Overlay */}
        <WebsiteLoader />

        {/* Persistent Floating Navbar */}
        <Navbar />

        {/* Dynamic Page Content */}
        <div className="flex-1 w-full flex flex-col">
          {children}
        </div>

        {/* Persistent Footer with Radiant Glow */}
        <Footer />

        {/* Google Analytics 4 (GA4) Global Tag */}
        <Script
          id="google-analytics-gtag"
          src="https://www.googletagmanager.com/gtag/js?id=G-5L3K2VB4CT"
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-5L3K2VB4CT');
          `}
        </Script>
      </body>
    </html>
  );
}
