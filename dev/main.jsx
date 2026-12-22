import { createRoot } from "react-dom/client";
import { Host, memory } from "../ui/host";
import { service } from "../src/service";
const store = memory(),
  ticket = location.search.includes("ticket");
const jira = {
  open: () => ({
    summary: "Make the photo bigger",
    by: "Dana",
    files: [
      { id: "123", filename: "Ridge.png", mimeType: "image/png", size: 100 },
    ],
    edit: true,
    comment: true,
  }),
  picture: async () => {
    const b = await (await fetch("Ridge.png")).blob();
    return await new Promise((resolve) => {
      const f = new FileReader();
      f.onload = () => resolve(f.result);
      f.readAsDataURL(b);
    });
  },
};
const invoke = (op, p) =>
  service({ store, jira, user: "demo", issue: ticket ? "42" : null }, op, p);
createRoot(document.querySelector("#root")).render(
  <Host invoke={invoke} ticket={ticket} start={!location.search} />,
);
