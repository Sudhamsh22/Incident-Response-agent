import re


def redact(text: str) -> str:
    text = re.sub(r"-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?-----END [^-]*PRIVATE KEY-----", "[REDACTED PRIVATE KEY]", text)
    text = re.sub(r"(?i)(bearer\s+)[a-z0-9._~+/=-]+", r"\1[REDACTED]", text)
    text = re.sub(r"(?i)((?:api[_-]?key|access[_-]?token|secret|password|authorization)\s*[\"']?\s*[:=]\s*[\"']?)[^\s\"',;]+", r"\1[REDACTED]", text)
    text = re.sub(r"\b(?:sk-|gsk_)[a-zA-Z0-9_-]{12,}\b|\bAKIA[A-Z0-9]{16}\b", "[REDACTED]", text)
    text = re.sub(r"([a-zA-Z][a-zA-Z0-9+.-]*://[^\s:/@]+:)[^\s@]+(@)", r"\1[REDACTED]\2", text)
    return text


def redact_fields(item):
    if isinstance(item, dict):
        return {k: redact_fields(v) for k, v in item.items()}
    if isinstance(item, list):
        return [redact_fields(v) for v in item]
    return redact(item) if isinstance(item, str) else item
