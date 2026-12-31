# 从潮汐花园开始

1. 下载源码，打开 show/tide.html，鼠标划过花心。点击开启声音，M 静音，空格切换黑场。
2. 想用手影操作，按 [使用说明](../README.zh-CN.md) 安装并运行 npm run tide。固定投影、手机和光照，等定位与空场学习完成。
3. 想创作自己的场景，先阅读 [手影规则](shadow-interaction.md)。在 projects 内创建单独的作品目录，保留原有作品。用鼠标验证视觉反馈后再接入真实传感器。
4. show/tide_sensor.py 负责花园的平面定位和轨迹。开发固定目标可以复用 engine/contact.js 和 show/shadow.py，需自行连接画布、目标坐标和输入事件。

其他案例只有图文说明。多表面作品另见 [标定流程](calibration.md)。
