"use client";

import dynamic from "next/dynamic";

const BrowserApp = dynamic(() => import("./BrowserApp.jsx"), {
  ssr: false,
  loading: () => (
    <div className="lc-loader-screen" role="status" aria-label="Loading">
      <span className="lc-spinner" />
    </div>
  ),
});

export default function ClientShell() {
  return <BrowserApp />;
}
