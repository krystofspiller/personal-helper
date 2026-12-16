import { defineConfig } from "wxt";
import { distributionManifest } from "./src/distribution";

export default defineConfig({
  manifest: ({ command }) => ({
    name: "Personal helper",
    description: "Put an IMDb work on the queue.",
    permissions: ["storage", "activeTab"],
    optional_host_permissions: ["http://*/*", "https://*/*"],
    ...distributionManifest(command),
  }),
});
