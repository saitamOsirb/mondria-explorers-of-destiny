import { defineConfig } from "vite";
export default defineConfig({
  server: { proxy: {
    "/auth/": "http://127.0.0.1:4001",
    "/explorers-campaign": { target: "ws://127.0.0.1:4001", ws: true }
  } }
});
