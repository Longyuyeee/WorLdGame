import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { StudioLauncher } from "./studio-launcher";
import { ShowcasePlayer } from "./ShowcasePlayer";
import { isShowcaseId } from "./showcase-catalog";
import "./styles/tokens.css";
import "./styles/app.css";
import "./styles/motion.css";
import "./styles/redesign.css";
import "./styles/studio-polish.css";
import "./styles/authoring-flow.css";
import "./styles/preview-reading.css";
import "./styles/writing-workspace.css";
import "./styles/route-workspace.css";
import "./styles/director-workspace.css";
import "./styles/workspace-pages.css";
import "./styles/asset-maintenance.css";
import "./styles/localization-workspace.css";
import "./styles/appearance-workspace.css";
import "./styles/publication-workspace.css";
import "./styles/checks-workspace.css";
import "./styles/project-settings-layout.css";
import "./styles/header-dialogs.css";
import "./styles/script-workspace.css";
import { initializeEditorTheme } from "./editor-theme";

initializeEditorTheme();

const root = document.getElementById("root");
if (root === null) {
  throw new Error("Missing #root element");
}

const showcase = new URLSearchParams(location.search).get("showcase");
createRoot(root).render(
  <StrictMode>
    {isShowcaseId(showcase) ? <ShowcasePlayer id={showcase}/> : <StudioLauncher />}
  </StrictMode>
);
