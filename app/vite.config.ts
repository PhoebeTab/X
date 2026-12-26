import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// 纯静态站点，用相对路径，部署在任何子目录下都能打开
export default defineConfig({
  plugins: [react()],
  base: "./",
});
