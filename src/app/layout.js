import Script from "next/script";
import "./globals.css";

export const metadata = {
  title: "Login Demo",
  description: "Multi-step login demo",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <Script src="/manual-only-guard.js" strategy="beforeInteractive" />
        <div className="card">{children}</div>
      </body>
    </html>
  );
}
