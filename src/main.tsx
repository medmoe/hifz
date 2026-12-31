import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { watchForInstall } from "./homeScreen";
import { startServiceWorker } from "./updates";
import "@fontsource-variable/baloo-2";
import "@fontsource/amiri-quran";
import "./style.css";

watchForInstall();
void startServiceWorker();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
