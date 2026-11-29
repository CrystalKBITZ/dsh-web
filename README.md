# DSH Web 云端部署

把 DeepSeek Harness 的 Web UI 跑在云端，随时用浏览器访问。

## 部署到 Render（免费）

1. 把这个目录推到 GitHub 仓库
2. 打开 https://dashboard.render.com/ → New → Web Service
3. 连上仓库，Render 会自动读 `render.yaml`
4. 点 Create，等构建完成
5. 拿到 `xxx.onrender.com` 地址

**注意**：免费实例 15 分钟无访问会休眠，下次访问要等约 30 秒冷启动。

## 本地测试

```bash
npm install
npm start
```

然后打开 http://127.0.0.1:3080

## 数据持久化

免费版文件系统是临时的，重启后配置会丢。
需要持久化时：在 Render 加一块 Disk 挂到 `/opt/render/project/.dsh-home`。
