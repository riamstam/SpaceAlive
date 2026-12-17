# Contributing · 参与开发

Follow the [setup instructions](README.md) or [中文说明](README.zh-CN.md). Keep changes scoped to one behavior. Include reproduction steps and distinguish synthetic tests from real projection checks.

```powershell
npm test
.venv\Scripts\python.exe -m unittest discover -s tests
npm run test:tide
npm run test:mobile
npm run smoke
```

On Linux and macOS use `.venv/bin/python`. Mobile tests use a simulated camera and require a private network interface. The smoke test builds a synthetic scene and checks offline playback.

提交前请说明改动、复现步骤和验证范围。请区分模拟测试与实机测试。公开示例请使用合成场景，勿提交个人照片、扫描数据、配对码或密钥。
