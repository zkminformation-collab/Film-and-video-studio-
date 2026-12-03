To use this application (baidu/ernie-5.5-flash-preview: Generate self-contained HTML films, games, scenes, or reports):
API schema: GET https://baidu-ernie-5-5-flash-preview.hf.space/gradio_api/info
Call endpoint: POST https://baidu-ernie-5-5-flash-preview.hf.space/gradio_api/call/v2/{endpoint} {"param_name": value, ...}
Poll result: GET https://baidu-ernie-5-5-flash-preview.hf.space/gradio_api/call/{endpoint}/{event_id}
File inputs: POST https://baidu-ernie-5-5-flash-preview.hf.space/gradio_api/upload -F "files=@file.ext", use as: {"path": "<returned-path>", "meta": {"_type": "gradio.FileData"}, "orig_name": "file.ext"}
Auth: Bearer $HF_TOKEN (https://huggingface.co/settings/tokens)