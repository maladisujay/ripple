import { invoke, view } from "@forge/bridge";
import { createRoot } from "react-dom/client";
import { Host } from "./host";
async function start() {
  await view.theme.enable();
  const ctx = await view.getContext();
  createRoot(document.getElementById("root")).render(
    <Host invoke={invoke} ticket={!!ctx.extension?.issue} />,
  );
}
start();
