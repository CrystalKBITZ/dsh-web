// 把 DSH 的数据目录备份到 Supabase Storage，并在启动时恢复
const { execSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const SB_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SB_KEY = process.env.SUPABASE_SERVICE_KEY || "";
const BUCKET = process.env.SUPABASE_BUCKET || "dsh-backup";
const OBJECT = "latest.tar.gz";
const TMP = "/tmp/dsh-backup.tar.gz";

function enabled() {
  return Boolean(SB_URL && SB_KEY);
}

function archive(home) {
  const parent = path.dirname(home);
  const base = path.basename(home);
  if (!fs.existsSync(home)) {
    fs.mkdirSync(home, { recursive: true });
  }
  execSync(`tar czf "${TMP}" -C "${parent}" "${base}"`, { stdio: "pipe" });
  return fs.statSync(TMP).size;
}

async function upload(home) {
  if (!enabled()) return { ok: false, reason: "not-configured" };
  try {
    const size = archive(home);
    const buf = fs.readFileSync(TMP);
    const res = await fetch(`${SB_URL}/storage/v1/object/${BUCKET}/${OBJECT}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${SB_KEY}`,
        apikey: SB_KEY,
        "Content-Type": "application/gzip",
        "x-upsert": "true",
      },
      body: buf,
    });
    if (!res.ok) {
      const t = await res.text();
      return { ok: false, reason: `http-${res.status}`, detail: t.slice(0, 200) };
    }
    return { ok: true, bytes: size };
  } catch (e) {
    return { ok: false, reason: e.message };
  }
}

async function download(home) {
  if (!enabled()) return { ok: false, reason: "not-configured" };
  try {
    const res = await fetch(`${SB_URL}/storage/v1/object/${BUCKET}/${OBJECT}`, {
      headers: { Authorization: `Bearer ${SB_KEY}`, apikey: SB_KEY },
    });
    if (!res.ok) return { ok: false, reason: `http-${res.status}` };
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(TMP, buf);
    const parent = path.dirname(home);
    fs.mkdirSync(parent, { recursive: true });
    execSync(`tar xzf "${TMP}" -C "${parent}"`, { stdio: "pipe" });
    return { ok: true, bytes: buf.length };
  } catch (e) {
    return { ok: false, reason: e.message };
  }
}

function startAutoBackup(home, intervalMs = 5 * 60 * 1000) {
  if (!enabled()) {
    console.log("[backup] Supabase 未配置，跳过自动备份");
    return;
  }
  const tick = async () => {
    const r = await upload(home);
    if (r.ok) console.log(`[backup] 已备份 ${(r.bytes / 1024).toFixed(1)} KB`);
    else console.log("[backup] 失败:", r.reason, r.detail || "");
  };
  setTimeout(tick, 30 * 1000);              // 启动 30 秒后先备一次
  setInterval(tick, intervalMs);            // 之后每 5 分钟
  process.on("SIGTERM", async () => {       // 容器停止前抢救一次
    await upload(home);
    process.exit(0);
  });
}

module.exports = { upload, download, startAutoBackup, enabled };
