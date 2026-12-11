import type { Metadata } from "next";
import localFont from "next/font/local";
import Script from "next/script";
// import { Libre_Baskerville } from "next/font/google";

// Libre Baskerville
// const libreBaskerville = Libre_Baskerville({
//   weight: "700",       // Optional: default is 400
//   style: "italic",     // Optional: only needed if using italics
//   subsets: ["latin"],  // Include the subset you need
//   variable: "--font-libre" // Optional: for CSS variable usage
// });
const libreBaskerville = localFont({
  src: [
    { path: "../fonts/LibreBaskerville/LibreBaskerville-Regular.ttf", weight: "400", style: "normal" },
    { path: "../fonts/LibreBaskerville/LibreBaskerville-Italic.ttf", weight: "400", style: "italic" },
    { path: "../fonts/LibreBaskerville/LibreBaskerville-Bold.ttf", weight: "700", style: "normal" },
  ],
  variable: "--font-libre",
});

// Montserrat
const montserrat = localFont({
  src: [
    { path: "../fonts/Montserrat/Montserrat-Regular.ttf", weight: "400", style: "normal" },
    { path: "../fonts/Montserrat/Montserrat-Bold.ttf", weight: "700", style: "normal" },
  ],
  variable: "--font-montserrat",
});

export const metadata: Metadata = {
  title: "FE Conquest",
  description: "Fire Emblem Fates character guide for Conquest and Birthright: base stats, growth rates, max stats, personal skills, class sets, marriage and buddy options, and pair-up bonuses for every playable character, including capturable units.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
          {/* Google tag (gtag.js) */}
          {/* Google tag (gtag.js) */}
          <Script
            async
            src="https://www.googletagmanager.com/gtag/js?id=G-X649HWVX6M"
            strategy="afterInteractive"
          />
          <Script id="google-analytics" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', 'G-X649HWVX6M');
            `}
          </Script>

      <body className={`${montserrat.variable} ${libreBaskerville.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
