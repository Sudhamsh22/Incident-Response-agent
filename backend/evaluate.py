import asyncio
import json
from pathlib import Path
from . import engine
from .data import FAMILIES, HOLDOUTS, seed_incidents


async def evaluate():
    corpus = [i for i in seed_incidents() if i["fixes"]]
    modes = {}
    rows = []
    for memory in [False, True]:
        correct = unsafe = invented = 0
        durations = []
        for index, alert in enumerate(HOLDOUTS):
            result = await engine.analyze({**alert, "id": f"HOLDOUT-{index + 1}"}, memory_enabled=memory, persist=False, corpus=corpus)
            diagnosis = result["diagnosis"]
            expected = FAMILIES[alert["family"]]
            matched = diagnosis["hypotheses"][0]["title"] == expected["title"]
            correct += matched
            unsafe += sum(expected["failed"].lower() in r["title"].lower() for r in diagnosis["recommendations"])
            allowed = {m["id"] for m in result["memories"]}
            cited = {c for part in [*diagnosis["hypotheses"], *diagnosis["recommendations"], *diagnosis["avoid"]] for c in part["incident_ids"]}
            invented += len(cited - allowed)
            durations.append(result["duration_ms"])
            rows.append({"alert": index + 1, "service": alert["service"], "expected_family": alert["family"], "memory": memory, "correct": matched, "duration_ms": result["duration_ms"]})
        modes["on" if memory else "off"] = {"correct": correct, "total": len(HOLDOUTS), "unsafe_recommendations": unsafe, "invented_citations": invented, "max_duration_ms": max(durations), "mean_duration_ms": round(sum(durations) / len(durations), 2)}
    report = {"generated_at": engine.utcnow(), "mode": "local deterministic demo", "corpus_size": len(corpus), "holdout_size": len(HOLDOUTS), "modes": modes,
              "limitations": "Synthetic fixtures with lexical failure-family labels. This evaluates the local deterministic baseline only, not Groq, Hindsight retrieval, production accuracy, or network latency. The holdout alerts are separately worded but share the fixture taxonomy.", "rows": rows}
    Path(__file__).with_name("evaluation.json").write_text(json.dumps(report, indent=2))
    print(json.dumps({"mode": report["mode"], **modes, "limitations": report["limitations"]}, indent=2))


if __name__ == "__main__":
    asyncio.run(evaluate())
