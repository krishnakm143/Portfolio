import {StrictMode} from "react";
import {createRoot} from "react-dom/client";
import "@fontsource-variable/saira/wdth.css";
import "./styles.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(<StrictMode><App /></StrictMode>);

// Ask the browser not to clear logs and photos when the phone runs low on space.
navigator.storage?.persist?.().catch(() => {});
