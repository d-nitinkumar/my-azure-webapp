import { createRoot } from "react-dom/client";
import App from "../src/App";
import "../src/index.css";

const url = new URL(window.location.href);
const route = url.searchParams.get("route") ?? "/dashboard";
url.searchParams.delete("route");
window.history.replaceState(null, "", `${route}${url.search}${url.hash}`);

createRoot(document.getElementById("root")!).render(<App />);
