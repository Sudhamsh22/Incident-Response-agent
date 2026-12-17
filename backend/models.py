from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class AlertInput(StrictModel):
    title: str = Field(min_length=5, max_length=160)
    service: str = Field(min_length=2, max_length=80, pattern=r"^[a-zA-Z0-9_-]+$")
    severity: Literal["critical", "high", "medium"] = "high"
    logs: str = Field(min_length=10, max_length=20000)


class AnalyzeInput(StrictModel):
    memory_enabled: bool = True


class Hypothesis(StrictModel):
    title: str = Field(min_length=3, max_length=200)
    explanation: str = Field(min_length=10, max_length=2000)
    confidence: Literal["high", "medium", "low"]
    incident_ids: list[str] = Field(max_length=8)


class Recommendation(StrictModel):
    title: str = Field(min_length=3, max_length=200)
    detail: str = Field(min_length=5, max_length=2000)
    command: str = Field(max_length=1000)
    incident_ids: list[str] = Field(max_length=8)


class Avoidance(StrictModel):
    fix: str = Field(min_length=3, max_length=500)
    reason: str = Field(min_length=5, max_length=2000)
    incident_ids: list[str] = Field(min_length=1, max_length=8)


class Diagnosis(StrictModel):
    summary: str = Field(min_length=10, max_length=2000)
    hypotheses: list[Hypothesis] = Field(min_length=1, max_length=3)
    recommendations: list[Recommendation] = Field(min_length=1, max_length=4)
    avoid: list[Avoidance] = Field(max_length=5)


class VerdictInput(StrictModel):
    analysis_id: str
    fix: str = Field(min_length=5, max_length=1000)
    outcome: Literal["worked", "failed"]
    root_cause: str = Field(min_length=5, max_length=2000)
    notes: str = Field(default="", max_length=4000)


class ReflectionInput(StrictModel):
    service: str | None = Field(default=None, max_length=80)
