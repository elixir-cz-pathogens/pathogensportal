"""Calls to the language models of e-INFRA CZ (CERIT-SC), OpenAI-compatible API, with a full record.

Models are named exactly, never by an alias: the service's alias `kimi` was switched from
kimi-k3 to kimi-k3.1-pro between October and November 2026 and the behaviour changed with it.
The pair below is the one that was measured (benchmarking_llm, 6. 12. 2026: errors in published
text 8 % with the critic against 15 % for the generator alone and 59 % for the template). Changing
a model is a code change that needs a new measurement, not a configuration switch.

The key comes only from the environment (LLM_API_KEY) and is never written anywhere.
"""
import datetime as dt
import os
import re
import threading
import time

MODELS = {
    # Kimi with limited reasoning: without it it stalled on the brief (November 2026).
    "generator": {"model": "kimi-k3.1-pro", "effort": "low"},
    # GLM with full reasoning: with "low" it approved everything in 1–2 s (4. 12. 2026).
    "critic": {"model": "glm-5.3", "effort": None},
}
TEMPERATURE = 0
IDLE_S = 900          # the connection is dropped when the server sends nothing for this long
BASE_URL = "https://llm.ai.e-infra.cz/v1"


def make_client():
    from openai import OpenAI
    key = os.environ.get("LLM_API_KEY")
    if not key:
        raise SystemExit("LLM_API_KEY is not set (GitHub environment `llm`, or export it locally).")
    return OpenAI(base_url=os.environ.get("LLM_BASE_URL") or BASE_URL, api_key=key, timeout=IDLE_S, max_retries=0)


def call(client, role: str, system: str, user: str) -> dict:
    """One streamed request. Returns a record with the answer and reasoning; never raises."""
    spec = MODELS[role]
    rec = {"role": role, "model": spec["model"], "effort": spec["effort"], "temperature": TEMPERATURE,
           "started": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
           "system": system, "user": user, "raw": "", "reasoning": ""}
    kw = {"reasoning_effort": spec["effort"]} if spec["effort"] else {}
    t0 = time.time()
    try:
        stream = client.chat.completions.create(
            model=spec["model"], temperature=TEMPERATURE, stream=True, stream_options={"include_usage": True},
            messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
            # The service caches identical requests; a cached answer would hide a changed model.
            extra_body={"cache": {"no-cache": True}}, **kw)
        try:
            for chunk in stream:
                rec.setdefault("served_by", getattr(chunk, "model", None))
                if getattr(chunk, "usage", None):
                    rec["tokens"] = chunk.usage.model_dump()
                for ch in chunk.choices or []:
                    d = ch.delta
                    think = getattr(d, "reasoning_content", None) or getattr(d, "reasoning", None)
                    if think:
                        rec["reasoning"] += think
                    if d.content:
                        rec["raw"] += d.content
                    if ch.finish_reason:
                        rec["finish_reason"] = ch.finish_reason
        finally:
            stream.close()
    except Exception as e:
        rec["error"] = f"{type(e).__name__}: {str(e)[:500]}"
    rec["seconds"] = round(time.time() - t0, 1)
    # A model that spends its whole token budget reasoning and answers nothing counts as a failed call.
    if not rec.get("error") and rec.get("finish_reason") == "length" and not rec["raw"].strip():
        rec["error"] = f"token limit spent on reasoning ({len(rec['reasoning'])} chars), no answer"
    return rec


class Breaker:
    """After LIMIT failed calls of one role in a row, that role is not called for the rest of the run."""
    LIMIT = 4

    def __init__(self):
        self.lock, self.streak, self.off = threading.Lock(), {}, set()

    def is_off(self, role: str) -> bool:
        with self.lock:
            return role in self.off

    def record(self, role: str, rec: dict) -> None:
        with self.lock:
            if rec.get("error"):
                self.streak[role] = self.streak.get(role, 0) + 1
                if self.streak[role] >= self.LIMIT and role not in self.off:
                    self.off.add(role)
                    print(f"  breaker: {role} failed {self.LIMIT}x in a row, not called for the rest of the run",
                          flush=True)
            else:
                self.streak[role] = 0


class Caller:
    """Calls with retries: an overloaded server (429) or a dropped connection is retried after 60/120/240 s."""

    def __init__(self, client, sleep=time.sleep):
        self.client, self.sleep, self.breaker = client, sleep, Breaker()

    def __call__(self, role: str, system: str, user: str) -> dict:
        if self.breaker.is_off(role):
            return {"role": role, "model": MODELS[role]["model"], "seconds": 0.0, "raw": "",
                    "error": f"breaker: {role} switched off after {Breaker.LIMIT} failures in a row"}
        rec = call(self.client, role, system, user)
        if rec.get("error"):
            overload = bool(re.search(r"429|RateLimit|Connection error|APIConnection|Timeout", rec["error"]))
            for i, pause in enumerate((60, 120, 240) if overload else (10,), 1):
                self.sleep(pause)
                rec = {**call(self.client, role, system, user), "retried": i}
                if not rec.get("error"):
                    break
        self.breaker.record(role, rec)
        return rec
