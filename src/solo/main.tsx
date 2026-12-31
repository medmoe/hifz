import { createRoot } from "react-dom/client";
import "@fontsource-variable/baloo-2";
import "@fontsource/amiri-quran";
import "../style.css";
import { createListener } from "./listener";
import MicrophoneTest from "./MicrophoneTest";

createRoot(document.getElementById("root")!).render(
  <MicrophoneTest createListener={createListener} />,
);
