import {createRoot} from "react-dom/client";
import "@fontsource-variable/anek-latin/standard.css";
import "@fontsource-variable/anek-devanagari/wght.css";
import "./styles/base.css";
import "./styles/controls.css";
import "./styles/layout.css";
import "./styles/lists.css";
import "./styles/record.css";
import "./styles/dialogs.css";
import "./styles/print.css";
import {App} from "./App.jsx";

createRoot(document.getElementById("root")).render(<App />);
