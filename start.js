// 云端启动器：恢复数据 → 用容器 IP 绑定 → 公告公网域名 → 自动备份
const { spawn, execSync } = require("node:child_process");
const path = require("node:path");
const backup = require("./backup");

const PORT = String(process.env.PORT || "3080");
const HOME = process.env.DSH_HOME || path.join(__dirname, ".dsh-home");

// Render 会自动注入公网域名，形如 dsh-web-xxxx.onrender.com
const PUBLIC_HOST = process.env.RENDER_EXTERNAL_HOSTNAME || process.env.PUBLIC_HOST || "";
const PUBLIC_URL = PUBLIC_HOST ? `https://${PUBLIC_HOST}/` : "";

/** DSH 拒绝 0.0.0.0，必须绑到容器的具体内网 IP */
function containerIp() {
  const candidates = [
    () => process.env.HOST_IP,
    () => execSync("hostname -i", { encoding: "utf8" }).trim().split(/\s+/)[0],
    () => execSync("hostname -I", { encoding: "utf8" }).trim().split(/\s+/)[0],
  ];
  for (const fn of candidates) {
    try {
      const ip = (fn() || "").trim();
      if (ip && /^[0-9a-fA-F:.]+$/.test(ip) && !ip.startsWith("127.")) return ip;
    } catch (e) {}
  }
  return "127.0.0.1";
}

async function main() {
  const host = containerIp();
  console.log("[dsh-web] 端口:", PORT, "| 绑定:", host, "| 数据:", HOME);
  console.log("[dsh-web] 公网域名:", PUBLIC_HOST || "(未检测到，仅本机可访问)");

  // 1) 从云端恢复
  if (backup.enabled()) {
    const r = await backup.download(HOME);
    if (r.ok) console.log(`[dsh-web] 已从云端恢复 ${(r.bytes / 1024).toFixed(1)} KB`);
    else console.log("[dsh-web] 无云端备份或恢复失败:", r.reason);
  } else {
    console.log("[dsh-web] Supabase 未配置，数据只在容器本地");
  }

  // 2) 启动自动备份
  backup.startAutoBackup(HOME);

  // 3) 组装参数
  const args = ["web", "--port", PORT, "--no-open", "--host", host];
  if (PUBLIC_URL) {
    args.push("--public-url", PUBLIC_URL);
    args.push("--trusted-host", PUBLIC_HOST);
  }

  console.log("[dsh-web] 启动:", "dsh", args.join(" "));

  const binPath = path.join(__dirname, "node_modules", ".bin", process.platform === "win32" ? "dsh.cmd" : "dsh");
  const child = spawn(binPath, args, {
    stdio: "inherit",
    shell: process.platform === "win32",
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
