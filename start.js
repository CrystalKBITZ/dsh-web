// 云端启动器：把平台注入的 PORT 传给 dsh web
const { spawn } = require("node:child_process");
const path = require("node:path");

const port = String(process.env.PORT || "3080");
const isWin = process.platform === "win32";
const bin = isWin ? "dsh.cmd" : "dsh";
const binPath = path.join(__dirname, "node_modules", ".bin", bin);

console.log("[dsh-web] starting on port", port, "home:", process.env.DSH_HOME || "(default)");

const child = spawn(binPath, ["web", "--port", port, "--no-open"], {
  stdio: "inherit",
  shell: isWin,
  env: Object.assign({}, process.env, {
    DSH_HOME: process.env.DSH_HOME || path.join(__dirname, ".dsh-home"),
  }),
});

child.on("exit", (code) => {
  console.log("[dsh-web] exited with", code);
  process.exit(code || 0);
});
