# 硬件与摆放

投影仪 → 平整墙面 ← 手机后摄。电脑以扩展桌面输出，手机与电脑在同一可信局域网。支架固定手机，镜头横放，完整拍到投影并保留少量边缘。避免镜面、直射光、频繁自动梯形校正。投影光路必须能被手遮挡，摄像头要看得见影子。避免直视镜头光束。

1. 对焦并确认画面四角。调好分辨率、缩放和亮度后不要再挪动。
2. Windows 仅有一块扩展屏时启动器自动使用它。若该屏不是投影仪，请先手动选屏。多屏或其他平台请把投影屏左上角的实际桌面坐标填入环境变量 PROJECTOR_POSITION，格式为 x,y，允许负数。不同 DPI 下核对全屏位置。
3. PowerShell 可用以下只读命令查看屏幕边界。由 Agent 读取并选择合适的 Bounds.X 与 Bounds.Y。

```powershell
Add-Type -AssemblyName System.Windows.Forms
[Windows.Forms.Screen]::AllScreens | Select-Object Primary,Bounds
```

Set PROJECTOR_POSITION to the measured desktop origin of your projector, including negative offsets. On macOS/Linux use the extended desktop arrangement and export the variable in the launching shell. Keep the camera fixed and include the full projection. Recalibrate after a move.

USB 摄像头入口为 npm start，用于独立空间映射。平面手机互动入口为 npm run tide。
