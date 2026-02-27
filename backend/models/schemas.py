from typing import Literal

from pydantic import BaseModel


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    message: str
    conversation_history: list[ChatMessage] = []
    search_enabled: bool = False
    debug: bool = False


# REST response models


class HealthResponse(BaseModel):
    status: str


class CookwareListResponse(BaseModel):
    cookware: list[str]


# SSE event payload models


class TokenEvent(BaseModel):
    token: str


class CookwareSubstitution(BaseModel):
    required: str
    substitute: str
    note: str


class CookwareEvent(BaseModel):
    exact_match: list[str]
    substitutable: list[CookwareSubstitution]
    missing: list[str]


class ToolCallEvent(BaseModel):
    tool: str
    query: str
    result_count: int


class ReferenceItem(BaseModel):
    url: str
    title: str


class ReferencesEvent(BaseModel):
    references: list[ReferenceItem]


class DebugEvent(BaseModel):
    node: str
    step: str
    timestamp: float
    decision: str | None = None
    message: str | None = None
    output: dict | None = None


class ErrorEvent(BaseModel):
    error: str
