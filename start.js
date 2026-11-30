// 云端启动器：把平台注入的 PORT 传给 dsh web，并在启动前从 Supabase 恢复数据
const { spawn } = require("node:child_process");
const path = require("node:path");
const backup = require("./backup");

const PORT = String(process.env.PORT || "3080");
const HOME = process.env.DSH_HOME || path.join(__dirname, ".dsh-home");
const isWin = process.platform === "win32";

async function main() {
  console.log("[dsh-web] 端口:", PORT);
  console.log("[dsh-web] 数据目录:", HOME);

  // 1) 先从云端恢复（如果有备份）
  if (backup.enabled()) {
    const r = await backup.download(HOME);
    if (r.ok) console.log(`[dsh-web] 已从云端恢复 ${(r.bytes / 1024).toFixed(1)} KB`);
    else console.log("[dsh-web] 无云端备份或恢复失败:", r.reason);
  } else {
    console.log("[dsh-web] Supabase 未配置，数据只在容器本地");
  }

  // 2) 启动自动备份
  backup.startAutoBackup(HOME);

  // 3) 拉起 dsh
  const binName = isWin ? "dsh.cmd" : "dsh";
  const binPath = path.join(__dirname, "node_modules", ".bin", binName);

  const child = spawn(binPath, ["web", "--port", PORT, "--no-open"], {
    stdio: "inherit",
    shell: isWin,
    env: Object.assign({}, process.env, { DSH_HOME: HOME }),
  });

  child.on("exit", (code) => {
    console.log("[dsh-web] 进程退出:", code);
    process.exit(code || 0);
  });
}

main().catch((e) => {
  console.error("[dsh-web] 启动失败:", e);
  process.exit(1);
});
