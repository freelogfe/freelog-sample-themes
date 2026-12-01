---
title: 文本计数器
sdk: gradio
sdk_version: 6.9.0
python_version: "3.12"
app_file: app.py
---

# 文本计数器

输入一段文字，点「统计」，由 Python 返回非空白字符数和非空行数。这个示例只用 CPU，无需模型或 API 密钥。

## 本机运行

需要 Python 3.10 或更高版本。解压 ZIP 后，在项目目录打开 Windows PowerShell，运行以下命令。

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

打开 [本机应用](http://127.0.0.1:7860)。输入 `你好 Freelog` 并点击「统计」，应看到字符数 9、非空行数 1。在两行分别输入 `你` 和 `好` 时，结果应为 2 和 2。

## 部署到 Gradio 托管平台

1. 解压 ZIP，将 `app.py`、`requirements.txt` 和本 README 放在托管项目根目录。
2. 选择 Gradio 和 CPU。示例按 Python 3.12、Gradio 6.9.0 测试，启动入口是 `app.py`。若平台需要手动填写命令，依赖安装命令为 `python -m pip install -r requirements.txt`，启动命令为 `python app.py`。
3. 在部署环境设置 `GRADIO_SERVER_NAME=0.0.0.0`，应用默认监听端口 `7860`。平台分配其他端口时可传入 `GRADIO_SERVER_PORT` 或 `PORT`。
4. 部署就绪后打开平台给出的 HTTPS 应用地址，提交 `你好 Freelog` 应得到 9 个非空白字符和 1 个非空行。

例如，在 Hugging Face 新建 Gradio Space 后可直接上传上述三个文件。README 顶部的配置指定了入口和版本。[Gradio Spaces 官方文档](https://huggingface.co/docs/hub/spaces-sdks-gradio)

## 接入 Freelog 展厅

当前展厅按静态包加载作品。这个纯 Python 包需要部署成服务才能展示。在 Freelog 接入时，需将展品的展示版本关联到部署后的 HTTPS 应用地址，让主题在确认访客授权后打开该地址。若要由 Freelog 自行托管，还需由部署服务解压对应版本、安装依赖并启动进程；`deployType=gradio` 只是类型标记。受签约范围限制的应用，还需要由服务端校验对应用页面及接口的访问。
