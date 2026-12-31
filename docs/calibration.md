# 两条校准流程

**平面互动**　每次启动重新投射七个不对称标记，拟合相机到设计画布的平面单应变换。保持无遮挡。潮汐花园使用运动轮廓和花心检测。新作品可以自行接入固定目标检测模块。先验证中心和边缘，偏差明显时复查全屏、取景和投射平面。

**多表面映射**　在干净的独立副本内使用 npm start 或 npm run camera。按 [扫描步骤](../.agents/skills/map-it/references/calibration.md) 和 [表面提取](../.agents/skills/map-it/references/scene-extraction.md) 生成表面与遮罩。投射网格并回拍，比对实物边缘、孔洞、遮挡和目标中心。确认一致后才可接受校验，编辑 show/index.js 并运行 npm run build。机位、物体或输出变化后重测。

映射演出与平面手影启动器分开运行。多表面手影需要逐面实现映射与采样。
