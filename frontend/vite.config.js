import fs from "fs";
import path from "path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const cert = path.resolve(__dirname, "../backend/certs/server.crt");
const key = path.resolve(__dirname, "../backend/certs/server.key");
const https =
  fs.existsSync(cert) && fs.existsSync(key)
    ? { cert: fs.readFileSync(cert), key: fs.readFileSync(key) }
    : false;

export default defineConfig({
  plugins: [react()],
  server: { https },
});