"use client";

import dynamic from "next/dynamic";
import { BrowserRouter } from "react-router-dom";

const App = dynamic(() => import("../client/src/App.jsx"), {
  ssr: false,
  loading: () => (
    <div
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        fontFamily: "system-ui, sans-serif",
        color: "#0f2b46",
        background: "#f8fafc",
      }}
    >
      Loading LabCare...
    </div>
  ),
});

export default function ClientShell() {
  return (
    <BrowserRouter>
      <App />
    </BrowserRouter>
  );
}
