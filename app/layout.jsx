import { Analytics } from "@vercel/analytics/next";
import "../client/src/style.css";
import "../client/src/App.css";
import "../client/src/public.css";

export const metadata = {
  title: "Delhi Diagnostic Centre — Blood Tests in Jind, Haryana",
  description: "Book blood tests and home sample collection in Jind, Haryana. Reports available online after secure login.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0f5c63",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,600;0,9..144,700;1,9..144,500&family=Onest:wght@400..700&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <div id="root">{children}</div>
        <Analytics />
      </body>
    </html>
  );
}
