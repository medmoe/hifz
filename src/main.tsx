import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import AudioTest from "./AudioTest";
import "./style.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AudioTest />
  </StrictMode>,
);
