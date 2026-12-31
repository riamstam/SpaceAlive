# 故障排查 · Troubleshooting

| 现象 | 检查 |
| --- | --- |
| 找不到投影屏 | 使用扩展模式，按 [硬件指南](hardware.md) 指定实际坐标 |
| 服务启动失败 | 检查 OpenSSL、端口占用和局域网。设置空闲的 PORT 后重新启动，不终止其他服务 |
| 无法扫码 | 两端在同一可信局域网，检查访客网络隔离与防火墙。核对证书，勿关闭全局验证 |
| 无定位 | 横放手机，保持前台，拍全七点。检查对焦、镜像和曝光 |
| 误触或无响应 | 重新采集空场，保持外圈可见，减小环境光波动。等待就绪后先完全松手 |
| 断线 | 重新扫码、授权并开启互动。若画面未恢复，退出本次启动器再重启 |
| 导出被拒 | 在独立映射项目重新测量、回拍并确认校验 |

For missing markers, include the entire wall, check focus and hold the phone in landscape. For blocked connections, verify the trusted LAN, certificate and available port. Restart after any physical change. Never bypass a failed mapping check.
