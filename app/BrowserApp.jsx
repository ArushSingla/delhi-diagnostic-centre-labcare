"use client";

import { BrowserRouter } from "react-router-dom";
import App from "../client/src/App.jsx";

export default function BrowserApp() {
  return (
    <BrowserRouter>
      <App />
    </BrowserRouter>
  );
}
