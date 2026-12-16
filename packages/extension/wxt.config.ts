import { defineConfig } from "wxt";

export default defineConfig({
  manifest: {
    name: "Personal helper",
    description: "Put an IMDb work on the queue.",
    permissions: ["storage", "activeTab"],
    optional_host_permissions: ["http://*/*", "https://*/*"],
  },
});
