import base64
import io
import json
from typing import NamedTuple

import httpx
import pypdfium2
from fastapi import HTTPException

from app.core.config import settings

UNSUPPORTED_DOCUMENT = "PDF 또는 이미지 선적 서류만 판독할 수 있습니다."
UNREADABLE_PDF = "PDF 선적 서류를 읽을 수 없습니다. 파일을 확인해 다시 올려 주세요."
PDF_MIME = "application/pdf"
PDF_MAX_PAGES = 5
PDF_SCALE = 2.0
SCHEMA_NAME = "response"
RETRY_WITHOUT_OPTIONS = {400, 422}


class Image(NamedTuple):
    data: bytes
    mime_type: str


def _render_pdf(data: bytes) -> list[Image]:
    try:
        pdf = pypdfium2.PdfDocument(data)
        try:
            pages: list[Image] = []
            for index in range(min(len(pdf), PDF_MAX_PAGES)):
                buffer = io.BytesIO()
                pdf[index].render(scale=PDF_SCALE).to_pil().save(buffer, format="PNG")
                pages.append(Image(data=buffer.getvalue(), mime_type="image/png"))
        finally:
            pdf.close()
    except Exception:
        raise HTTPException(status_code=422, detail=UNREADABLE_PDF) from None
    if not pages:
        raise HTTPException(status_code=422, detail=UNREADABLE_PDF)
    return pages


def to_images(document) -> list[Image]:
    if document is None:
        return []
    if document.mime_type == PDF_MIME:
        return _render_pdf(document.data)
    if document.mime_type.startswith("image/"):
        return [Image(data=document.data, mime_type=document.mime_type)]
    raise HTTPException(status_code=415, detail=UNSUPPORTED_DOCUMENT)


def _messages(system: str, prompt: str, schema: dict, images: list[Image]) -> list[dict]:
    content: list[dict] = [{"type": "text", "text": prompt}]
    for image in images:
        encoded = base64.b64encode(image.data).decode()
        content.append(
            {
                "type": "image_url",
                "image_url": {"url": f"data:{image.mime_type};base64,{encoded}"},
            }
        )
    rule = (
        "다른 설명 없이 아래 JSON Schema를 따르는 JSON 객체 하나만 출력한다.\n"
        + json.dumps(schema, ensure_ascii=False)
    )
    return [
        {"role": "system", "content": f"{system}\n\n{rule}"},
        {"role": "user", "content": content},
    ]


def _answer_text(response: object) -> str:
    if not isinstance(response, dict):
        raise ValueError("응답 형식이 올바르지 않습니다.")
    choices = response.get("choices") or []
    if not choices:
        raise ValueError("응답에 choices가 없습니다.")
    content = (choices[0].get("message") or {}).get("content")
    if isinstance(content, list):
        content = "".join(
            part.get("text") or "" for part in content if isinstance(part, dict)
        )
    if not content:
        raise ValueError("응답에 텍스트가 없습니다.")
    return content


def extract_json(text: str) -> dict:
    decoder = json.JSONDecoder()
    start = text.find("{")
    while start != -1:
        try:
            value, _ = decoder.raw_decode(text, start)
        except ValueError:
            value = None
        if isinstance(value, dict):
            return value
        start = text.find("{", start + 1)
    raise ValueError("응답에서 JSON 객체를 찾지 못했습니다.")


async def complete_json(
    system: str, prompt: str, schema: dict, images: list[Image] | None = None
) -> dict:
    url = f"{settings.llm_base_url.rstrip('/')}/chat/completions"
    headers = {}
    if settings.llm_api_key:
        headers["Authorization"] = f"Bearer {settings.llm_api_key}"

    body = {
        "model": settings.llm_model,
        "messages": _messages(system, prompt, schema, images or []),
    }
    options = {
        "temperature": 0.0,
        "response_format": {
            "type": "json_schema",
            "json_schema": {"name": SCHEMA_NAME, "strict": True, "schema": schema},
        },
    }

    async with httpx.AsyncClient(timeout=settings.llm_timeout) as client:
        response = await client.post(url, headers=headers, json={**body, **options})
        if response.status_code in RETRY_WITHOUT_OPTIONS:
            response = await client.post(url, headers=headers, json=body)
        response.raise_for_status()

    return extract_json(_answer_text(response.json()))
