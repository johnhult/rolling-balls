import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.scss";
import App from "./app.tsx";
import { useGameStore } from "./store/useGameStore.ts";

if (import.meta.env.DEV) {
  window.__game = useGameStore;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
