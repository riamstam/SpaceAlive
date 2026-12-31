# ![SpaceAlive 万物有灵 · 开源空间投影交互系统](docs/images/spacealive.jpg)

[English](README.md) · [MIT](LICENSE) · 0.2.0 预览版

**用一句话，让墙面变成互动世界。** 手机后摄观察手影，电脑计算触碰位置，投影仪把反馈送回墙面。支持本地创作和离线预览。

## 本地体验 · 潮汐花园

![潮汐花园](docs/images/tide.png)

下载或克隆后双击 [index.html](index.html)，点击「进入花园」，也可直接打开 [show/tide.html](show/tide.html)。用鼠标划过花心，点击画面开启声音，M 静音，空格切换黑场。无需安装或摄像头。GitHub 文件页显示源码。

## 其他作品 · 仅图文展示

| 太阳风 | 光之音乐盒 | 互动桌子 |
| --- | --- | --- |
| ![太阳风视觉示意](docs/images/solar-wind.png) | ![光之音乐盒](docs/images/music-box.png) | ![互动桌子](docs/images/table.png) |
| 手影触碰行星激发光环。长按投影开关，星系亮暗跟随空调状态。 | 触碰柜门上的音盆播放或暂停。在抽屉两端切歌，中间调音量，星形键切换主题。 | 触碰墙上的元素球，与桌面交换颜色。球落桌时，桌面、桌沿与灯带一起变化，呈现海浪、熔岩或冰晶。 |

以上为浏览器渲染截图。太阳风使用简化的星系画面。三个案例均不附可运行程序。

### 空调和灯光怎么联动？

手影识别只产生操作意图。现场另有独立的本地程序，负责通过本人已配对、已授权的设备接口执行操作。

- **空调**　长按命中后先读取当前状态，明确发送开机或关机指令，回读确认后再改变投影。状态未知或超时时暂停，松手后才允许再次触发。
- **灯光**　把每个元素映射到一种灯带颜色。元素球落桌时，本地程序通过蓝牙发送目标颜色。收到回执后再处理下一条，实际光色需要现场核对。

公开版不包含家电控制代码、配对信息或个人标定数据。只体验潮汐花园无需这些设备。

## 交给 AI Agent

在能读写本地文件、运行终端的 Agent 中打开项目，例如 Codex 或 Claude Code。发送下面这句话。

> 读 AGENTS.md，帮我用手机后摄和投影仪在平整墙面运行《潮汐花园》，检查依赖和扩展屏，等我扫码授权后完成定位与空场学习，逐朵验证手影触碰和释放重触，只在本机保留现场数据。

想做自己的作品，可以说「新建一个独立的水波场景，触碰不同的光点时各自产生涟漪，先给我鼠标预览」。[Agent 工作流](docs/ai-agent.md) 说明了如何继续。摆放设备、授权和伸手测试需要本人参与。

## 准备硬件

- 一台电脑，安装 Chrome。空间映射需要 WebGL2。
- 一台可作为扩展屏的投影仪，一面光线稳定、平整的浅色墙。
- 一部能使用后置摄像头的手机和固定支架，与电脑连接同一可信局域网。
- USB 摄像头可用于多表面扫描。内置手影启动器需要手机。音响可选。

[硬件摆放和显示器选择](docs/hardware.md) · [故障排查](docs/troubleshooting.md)

## 手动运行

推荐 Node.js 22+、Python 3.12、Git、OpenSSL 和 Chrome。首次安装需联网。在 Windows PowerShell 中运行以下命令。若已下载源码，直接在项目根目录从 npm ci 开始。

```powershell
git clone https://github.com/riamstam/SpaceAlive.git
cd SpaceAlive
npm ci
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
npm run tide
```

1. 使用扩展桌面。Windows 有且仅有一个副屏时自动选择该屏，其他情况见硬件说明。
2. 扫描本机控制台二维码。若遇临时证书提示，先核验地址和指纹。无法确认就停止连接。
3. 手机横放，允许后摄，点「开启指影互动」。保持前台，确保整幅画面入镜。定位和学习期间请移开手，等终端提示「指影已就绪」。
4. 让手影从下向上划过花心，移开再试。按 Enter 开启声音。移动设备后重启校准。
5. 在投影窗口按 X 退出，手机停止摄像头并断开，确认摄像头指示灯熄灭。

## 开发与边界

[快速创作](docs/quick-start.md) · [手影规则](docs/shadow-interaction.md) · [动画与遮挡](docs/projection-animation.md) · [多表面标定](docs/calibration.md)

手影是光线遮挡的估计，无法确认接触深度。平面示例用七点定位。有明显深度差的物体要分别扫描。通过 `npm run camera` 或 `npm start` 进入独立的空间映射流程。完成真实回拍验收后，`npm run build` 可导出映射演出。交互仍需要实时输入服务。

发布前请阅读 [隐私说明](SECURITY.md) 和 [贡献指南](CONTRIBUTING.md)。基于 [ardov/map-it](https://github.com/ardov/map-it/commit/16f7b7f)，保留原作者 MIT 许可。
