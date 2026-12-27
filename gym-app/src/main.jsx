import {StrictMode} from "react";
import {createRoot} from "react-dom/client";
import "@fontsource-variable/sn-pro";
import "./styles.css";
import "./install.js";
import App from "./App.jsx";
import {blends} from "./ui/morph.js";

// Tells the styles that the browser blends the screens, so they do not move them as well.
if (blends) document.documentElement.dataset.blends = "";

createRoot(document.getElementById("root")).render(<StrictMode><App /></StrictMode>);

// Ask the browser not to clear logs and photos when the phone runs low on space.
navigator.storage?.persist?.().catch(() => {});
