import os

import gradio as gr


def count_text(text: str | None) -> str:
    text = text or ""
    characters = sum(1 for char in text if not char.isspace())
    lines = sum(1 for line in text.splitlines() if line.strip())
    return f"字符数（不含空白）：{characters}\n非空行数：{lines}"


with gr.Blocks(title="文本计数器", analytics_enabled=False) as demo:
    gr.Markdown("# 文本计数器")
    source = gr.Textbox(label="输入文本", lines=4, placeholder="你好 Freelog")
    submit = gr.Button("统计", variant="primary")
    result = gr.Textbox(label="统计结果", lines=2, interactive=False)
    submit.click(count_text, inputs=source, outputs=result, api_name="count_text")


if __name__ == "__main__":
    demo.launch(
        server_name=os.getenv("GRADIO_SERVER_NAME", "127.0.0.1"),
        server_port=int(os.getenv("GRADIO_SERVER_PORT") or os.getenv("PORT") or "7860"),
        share=False,
    )
