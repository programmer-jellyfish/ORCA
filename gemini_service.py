"""
gemini_service.py
Uses the Google Gemini API purely to EXPLAIN already-computed, deterministic
data in natural language (English or Tamil). Gemini is never allowed to
invent measurements or scores - it only receives the final numbers and
narrates them. If Gemini is unavailable, a Python-generated fallback
explanation is returned instead so the app keeps working.
"""

import os
import json

try:
    import google.generativeai as genai
except ImportError:
    genai = None

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY")
GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-1.5-flash")

_configured = False


def _ensure_configured():
    global _configured
    if not (GEMINI_API_KEY and genai):
        return False
    if not _configured:
        try:
            genai.configure(api_key=GEMINI_API_KEY)
            _configured = True
        except Exception:
            return False
    return True


def _build_prompt(query, intent, data, language):
    lang_instruction = (
        "Respond fully in Tamil, using clear, natural Tamil sentences."
        if language == "ta"
        else "Respond fully in English."
    )
    return f"""You are ORCA, a marine safety and fishing advisory assistant built for
a maritime intelligence dashboard reviewed by ISRO evaluators.

STRICT RULES YOU MUST FOLLOW:
1. Only explain, summarize, and interpret the numeric data given below.
2. Never invent, guess, or estimate any measurement, score, or statistic
   that is not explicitly present in the data.
3. If something needed to answer is missing from the data, say so plainly
   instead of making it up.
4. Keep the tone professional, precise, and concise (maximum 130 words).
5. {lang_instruction}
6. Do not use emojis or informal language.

User query: "{query}"
Detected intent: {intent}

Calculated data (already computed deterministically by the system,
treat every number here as ground truth and do not alter it):
{json.dumps(data, indent=2, default=str)}

Write a short, professional explanation for the user based only on the
data above.
"""


def generate_explanation(query, intent, data, language="en"):
    """
    Returns (explanation_text, used_gemini: bool)
    """
    if not _ensure_configured():
        return fallback_explanation(intent, data, language), False
    try:
        model = genai.GenerativeModel(GEMINI_MODEL)
        prompt = _build_prompt(query, intent, data, language)
        response = model.generate_content(prompt)
        text = (getattr(response, "text", "") or "").strip()
        if not text:
            raise ValueError("Empty response from Gemini")
        return text, True
    except Exception:
        return fallback_explanation(intent, data, language), False


def fallback_explanation(intent, data, language):
    """
    Deterministic, template-based explanation used when Gemini is
    unavailable. Built only from the same numeric data Gemini would
    have received, so no information is fabricated.
    """
    zones = data.get("zones", [])
    recommended = data.get("recommended_zone")

    if language == "ta":
        lines = [
            "Gemini விளக்க சேவையை தற்போது அணுக முடியவில்லை என்பதால், "
            "கணக்கிடப்பட்ட தரவின் அடிப்படையில் நேரடி சுருக்கம் கீழே தரப்படுகிறது."
        ]
        for z in zones:
            lines.append(
                f"மண்டலம் {z['zone']}: பாதுகாப்பு மதிப்பெண் {z['safety_score']}/100 "
                f"({z['safety_label']}), மீன்பிடி திறன் மதிப்பெண் {z['fishing_score']}/100, "
                f"இறுதி பரிந்துரை மதிப்பெண் {z['recommendation_score']}/100."
            )
        if recommended:
            lines.append(f"பாதுகாப்பு மற்றும் மீன்பிடி வாய்ப்பை சமநிலைப்படுத்தி, மண்டலம் {recommended} பரிந்துரைக்கப்படுகிறது.")
        return " ".join(lines)

    lines = [
        "Gemini explanation service is temporarily unavailable, so this is a "
        "direct system-generated summary based on the deterministic calculations."
    ]
    for z in zones:
        lines.append(
            f"Zone {z['zone']}: safety score {z['safety_score']}/100 ({z['safety_label']}), "
            f"fishing potential {z['fishing_score']}/100, final recommendation score "
            f"{z['recommendation_score']}/100."
        )
    if recommended:
        lines.append(
            f"Balancing safety and fishing potential, Zone {recommended} is the recommended choice."
        )
    return " ".join(lines)
