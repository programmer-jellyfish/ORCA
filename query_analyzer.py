"""
query_analyzer.py
First stage of the ORCA pipeline. Classifies the user's natural language
query into a known intent, detects the response language, and extracts
any zone letters (A / B / C) mentioned in the query.
"""

import re

TAMIL_RANGE = re.compile(r"[\u0B80-\u0BFF]")
ZONE_PATTERN = re.compile(r"\bzone\s*([abc])\b", re.IGNORECASE)

KNOWN_INTENTS = [
    "compare_zones",
    "explain_recommendation",
    "best_zone",
    "safety_check",
    "current_conditions",
    "general",
]


def detect_language(text, requested_language=None):
    if requested_language in ("en", "ta"):
        return requested_language
    if TAMIL_RANGE.search(text):
        return "ta"
    return "en"


def extract_zones(text):
    return sorted(set(m.group(1).upper() for m in ZONE_PATTERN.finditer(text)))


def analyze_query(text, requested_language=None):
    q = (text or "").lower().strip()
    language = detect_language(text or "", requested_language)
    zones_mentioned = extract_zones(text or "")

    if "compare" in q or " vs " in q or "versus" in q or len(zones_mentioned) >= 2:
        intent = "compare_zones"
    elif "why" in q or "reason" in q or "explain" in q:
        intent = "explain_recommendation"
    elif "best" in q or "which zone" in q or "recommend" in q:
        intent = "best_zone"
    elif "safe" in q or "safety" in q or "go fishing" in q or "fishing today" in q:
        intent = "safety_check"
    elif "condition" in q or "current sea" in q or "sea state" in q or "wave" in q or "weather" in q:
        intent = "current_conditions"
    else:
        intent = "general"

    return {
        "raw_query": text,
        "intent": intent,
        "language": language,
        "zones_mentioned": zones_mentioned,
    }
