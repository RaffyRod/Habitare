import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, HashRouter } from "react-router-dom";
import App from "./App";
import { AppErrorBoundary } from "./components/AppErrorBoundary";
import "./index.css";

const Router =
  window.location.protocol === "file:" ? HashRouter : BrowserRouter;

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Habitare: missing #root");
}

createRoot(rootEl).render(
  <StrictMode>
    <AppErrorBoundary>
      <Router>
        <App />
      </Router>
    </AppErrorBoundary>
  </StrictMode>,
);

// Clear blank-reload counter once React mounted successfully.
try {
  sessionStorage.removeItem("habitare-blank-reload");
} catch {
  /* ignore */
}
