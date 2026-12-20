import "../client/src/style.css";
import "../client/src/App.css";

export const metadata = {
  title: "LabCare — Medical Laboratory",
  description: "Full-Stack NABL Diagnostic Laboratory & Pathology Management System",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <div id="root">{children}</div>
      </body>
    </html>
  );
}
