import "./style.css";
import { createRoot } from "react-dom/client";
import { offerTools } from "./agent";
import { App } from "./App";

const root = document.querySelector("#root");
if (root) createRoot(root).render(<App />);
offerTools();
