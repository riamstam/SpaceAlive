# SpaceAlive · 万物有灵

[English](README.md) · [MIT 许可](LICENSE) · v0.1.0

用投影仪把墙面变成水族箱。两只水母在光花、小桶和鱼缸之间循环游动。让手影扫过花心，花瓣会亮起双环，响起玻璃铃声。

![潮汐花园浏览器演示](docs/tide.png)

## 先试试《潮汐花园》

下载项目并解压，用 Chrome 打开 [show/tide.html](show/tide.html)。点击开启声音，移动鼠标触碰花朵和鱼缸。按 M 静音，空格切换黑场。离线演示无需安装依赖。

## 用手机开启指影互动

准备好 Chrome、Node.js 22 或以上版本、Python 3.12 和 OpenSSL（Windows 可使用 Git for Windows 自带的版本）。电脑和手机连接同一可信局域网。以下命令适用于 Windows PowerShell。

```powershell
git clone https://github.com/riamstam/SpaceAlive.git
cd SpaceAlive
npm ci
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
npm run tide
```

1. 桌面设为扩展模式。默认投影窗口坐标为 `1920,0`。如果主屏宽 3840 像素，投影仪在右侧，启动前可运行 `$env:PROJECTOR_POSITION="3840,0"`。
2. 扫描[电脑控制台](http://127.0.0.1:8420/remote)上的二维码。手机如提示临时证书，请核对控制台显示的地址和证书指纹。无法核对时请停止连接。
3. 手机横向固定，保持整个投影入镜，允许使用后置镜头，点「开启指影互动」。保持画面无遮挡约 30 秒，等「指影已就绪」出现。
4. 让手影从下往上划过花心。暗墙上没有足够的光，其他物体的阴影也可能触发。移动手机后需重新定位。
5. 在投影窗口按 X 退出。手机点「关闭摄像头并断开」停止取景。空格只控制画面和声音。

## 按自己的房间制作演出

公开版指影演示采用七点平面定位，适合 16:9 平整墙面。有深度差的物体可能出现偏移。要给多个实物分别制作贴合轮廓的动画，可参考 [map-it 工作流](.agents/skills/map-it/SKILL.md)，通过 `npm run camera` 使用手机，或通过 `npm start` 使用电脑摄像头。完成结构光扫描、区域划分和现场校验后，编辑 [show/index.js](show/index.js)，再执行 `npm run build` 导出独立的 `dist/show.html`。此流程与《潮汐花园》演示独立。

请勿上传房间照片、扫描文件、配对链接、证书和私人场景。测试方法见[贡献指南](CONTRIBUTING.md)。

基于 [ardov/map-it](https://github.com/ardov/map-it/commit/16f7b7f) 开发，保留原作者 © 2026 ardov 的 [MIT 许可](LICENSE)。新增中文控制台、手机摄像头接入、指影追踪和交互音画演示。
