"""Gemini API integration for detailed multilingual lab report explanations & PDF reading."""

from __future__ import annotations

import base64
import json
import os
from pathlib import Path
from typing import Any, Dict, List, Optional

import requests

ENV_PATH = Path(__file__).resolve().parent / ".env"


def _load_env_file() -> None:
    """Load key=value pairs from backend/.env into os.environ (without overwriting existing)."""
    if not ENV_PATH.exists():
        return
    for raw_line in ENV_PATH.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


def get_gemini_config() -> tuple[Optional[str], str]:
    _load_env_file()
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    model = (
        os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
        or "gemini-3.5-flash-lite"
    )
    return (api_key or None), model


def _extract_json(text: str) -> Optional[Dict[str, Any]]:
    """Extract JSON object safely even if wrapped in markdown code fences."""
    cleaned = text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()
    try:
        data = json.loads(cleaned)
        return data if isinstance(data, dict) else None
    except json.JSONDecodeError:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start != -1 and end > start:
            try:
                data = json.loads(cleaned[start : end + 1])
                return data if isinstance(data, dict) else None
            except json.JSONDecodeError:
                return None
    return None


def _post_with_fallback(payload: Dict[str, Any], timeout: int = 45) -> tuple[Optional[Dict[str, Any]], str]:
    api_key, model = get_gemini_config()
    if not api_key:
        return None, model

    candidates = [model] + [
        m for m in ("gemini-3.5-flash-lite", "gemini-3.8-flash") if m != model
    ]
    for m in candidates:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent?key={api_key}"
        try:
            resp = requests.post(url, json=payload, timeout=timeout)
            if resp.status_code == 200:
                body = resp.json()
                cands = body.get("candidates") or []
                if not cands:
                    continue
                parts = cands[0].get("content", {}).get("parts") or []
                text = "".join(p.get("text", "") for p in parts if isinstance(p, dict))
                parsed = _extract_json(text)
                if parsed:
                    return parsed, m
                print(f"[Gemini] {m} returned non-JSON text")
            else:
                print(f"[Gemini] {m} HTTP {resp.status_code}: {resp.text[:180]}")
        except Exception as exc:
            print(f"[Gemini] {m} error: {exc}")
    return None, model


def _clean_str_list(val: Any, max_items: int = 6) -> List[str]:
    if not isinstance(val, list):
        return []
    return [str(x).strip() for x in val if str(x).strip()][:max_items]


def _clean_biomarker_details(raw: Any) -> Dict[str, Dict[str, str]]:
    if not isinstance(raw, dict):
        return {}
    out: Dict[str, Dict[str, str]] = {}
    for k, v in raw.items():
        if isinstance(v, dict):
            out[str(k)] = {
                "what_it_measures": str(v.get("what_it_measures", "")).strip(),
                "explanation": str(v.get("explanation", "")).strip(),
                "possible_causes": str(v.get("possible_causes", "")).strip(),
                "how_to_improve": str(v.get("how_to_improve", "")).strip(),
            }
        elif isinstance(v, str):
            out[str(k)] = {
                "what_it_measures": "",
                "explanation": v.strip(),
                "possible_causes": "",
                "how_to_improve": "",
            }
    return out


def generate_ai_lab_summary(
    patient_name: str,
    test_category: str,
    biomarkers: List[Dict[str, Any]],
    language: str = "en",
) -> Optional[Dict[str, Any]]:
    """
    Call Gemini REST API to produce a comprehensive, warm, plain-language explanation
    of a lab report in English, Gujarati, or Hindi.
    """
    lang_name = {
        "en": "English",
        "gu": "Gujarati (ગુજરાતી)",
        "hi": "Hindi (हिंदी)",
    }.get(language, "English")

    biomarker_lines = "\n".join(
        f"- {b['name']}: {b['value']} {b['unit']} (normal {b['ref_low']}-{b['ref_high']} {b['unit']}, status: {b.get('status', 'Unknown')})"
        for b in biomarkers
    )

    prompt = f"""You are a compassionate, thorough senior patient-education doctor at CarePlus Hospital, Ahmedabad.
Explain EVERY detail of this lab report clearly in simple, warm, reassuring {lang_name} that any patient or family member can easily understand (no scary jargon, no definitive diagnosis, practical Indian/Ahmedabad context where helpful).

Patient: {patient_name}
Test Category: {test_category}
Biomarkers:
{biomarker_lines}

Return ONLY valid JSON with this EXACT structure (all text values strictly in {lang_name}):
{{
  "compassionate_summary": "4-5 detailed, comforting sentences covering what this test panel checks, overall picture, which markers look healthy, and which need follow-up.",
  "key_takeaways": [
    "Clear takeaway 1",
    "Clear takeaway 2",
    "Clear takeaway 3",
    "Clear takeaway 4"
  ],
  "biomarker_details": {{
    "<exact biomarker name from input>": {{
      "what_it_measures": "Simple 1-sentence explanation of what this test measures in the body.",
      "explanation": "Clear 2-sentence explanation of what THIS patient's exact reading means.",
      "possible_causes": "Common, realistic, non-alarmist reasons this value could be high/low (or healthy stability if normal).",
      "how_to_improve": "Specific, simple everyday action to improve or maintain this marker."
    }}
  }},
  "next_steps": [
    "Step 1: immediate practical action",
    "Step 2: which test/check to discuss next",
    "Step 3: realistic follow-up timeframe",
    "Step 4: what to bring to the consultation"
  ],
  "lifestyle_tips": [
    "Practical diet tip (Indian home-food friendly)",
    "Movement / exercise tip",
    "Hydration / sleep / stress tip",
    "Habit to limit or avoid"
  ],
  "when_to_seek_care": [
    "Calm, clear warning symptom 1 that warrants prompt medical review",
    "Warning symptom 2",
    "Warning symptom 3"
  ],
  "recommended_specialist": "Which CarePlus specialist/department to consult (e.g., Internal Medicine / Diabetology / Cardiology / Hematology, OPD Block A)",
  "smart_questions": [
    "Smart question 1 to ask the CarePlus specialist",
    "Smart question 2 to ask the CarePlus specialist",
    "Smart question 3 to ask the CarePlus specialist",
    "Smart question 4 to ask the CarePlus specialist"
  ]
}}"""

    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.35,
            "responseMimeType": "application/json",
        },
    }

    parsed, used_model = _post_with_fallback(payload, timeout=45)
    if not parsed:
        return None

    summary = str(parsed.get("compassionate_summary", "")).strip()
    questions = _clean_str_list(parsed.get("smart_questions"), 5)
    if not summary or len(questions) < 2:
        return None

    bm_details = _clean_biomarker_details(parsed.get("biomarker_details"))
    bm_notes = {k: v["explanation"] for k, v in bm_details.items() if v.get("explanation")}

    return {
        "compassionate_summary": summary,
        "key_takeaways": _clean_str_list(parsed.get("key_takeaways"), 5),
        "biomarker_details": bm_details,
        "biomarker_notes": bm_notes,
        "next_steps": _clean_str_list(parsed.get("next_steps"), 5),
        "lifestyle_tips": _clean_str_list(parsed.get("lifestyle_tips"), 5),
        "when_to_seek_care": _clean_str_list(parsed.get("when_to_seek_care"), 4),
        "recommended_specialist": str(parsed.get("recommended_specialist", "")).strip(),
        "smart_questions": questions,
        "ai_model": used_model,
    }


def extract_and_summarize_pdf(
    pdf_bytes: bytes,
    patient_name_hint: str = "",
    test_category_hint: str = "",
) -> Optional[Dict[str, Any]]:
    """
    Send an uploaded lab report PDF directly to Gemini (native multimodal PDF reading)
    to extract structured biomarkers and generate a deeply detailed plain-language guide.
    """
    if not pdf_bytes:
        return None

    encoded_pdf = base64.b64encode(pdf_bytes).decode("ascii")
    hint_lines = []
    if patient_name_hint.strip():
        hint_lines.append(
            f"Preferred patient name if missing in PDF: {patient_name_hint.strip()}"
        )
    if test_category_hint.strip():
        hint_lines.append(
            f"Preferred test category if missing in PDF: {test_category_hint.strip()}"
        )
    hints = "\n".join(hint_lines)

    prompt = f"""You are a compassionate, thorough senior patient-education doctor at CarePlus Hospital, Ahmedabad.
Read the attached medical lab report PDF carefully — extract every important numeric finding and explain EVERYTHING clearly in warm, simple English so the patient fully understands their report and what to do next.
{hints}

Return ONLY valid JSON with this exact schema:
{{
  "patient_name": "Full Name",
  "test_category": "Category Name",
  "biomarkers": [
    {{
      "name": "Biomarker Name",
      "value": 12.5,
      "unit": "g/dL",
      "ref_low": 12.0,
      "ref_high": 15.5
    }}
  ],
  "compassionate_summary": "4-5 warm, thorough sentences explaining the full report, healthy markers, markers needing attention, and reassuring next steps.",
  "key_takeaways": [
    "Key takeaway 1",
    "Key takeaway 2",
    "Key takeaway 3",
    "Key takeaway 4"
  ],
  "biomarker_details": {{
    "Biomarker Name": {{
      "what_it_measures": "Simple 1-sentence explanation of what this measures in the body.",
      "explanation": "2 clear sentences explaining this patient's exact reading.",
      "possible_causes": "Common, non-alarmist reasons this could be high/low/normal.",
      "how_to_improve": "Specific everyday step to improve or maintain this marker."
    }}
  }},
  "next_steps": [
    "Step 1: immediate practical action",
    "Step 2: follow-up tests or review",
    "Step 3: timeframe for rechecking",
    "Step 4: what to carry to the doctor"
  ],
  "lifestyle_tips": [
    "Indian/home-food friendly diet tip",
    "Exercise / walking tip",
    "Sleep / hydration / stress tip",
    "Habit to limit"
  ],
  "when_to_seek_care": [
    "Warning sign 1 warranting prompt medical advice",
    "Warning sign 2",
    "Warning sign 3"
  ],
  "recommended_specialist": "Recommended CarePlus department & specialist",
  "smart_questions": [
    "Smart question 1",
    "Smart question 2",
    "Smart question 3",
    "Smart question 4"
  ]
}}"""

    payload = {
        "contents": [
            {
                "parts": [
                    {
                        "inline_data": {
                            "mime_type": "application/pdf",
                            "data": encoded_pdf,
                        }
                    },
                    {"text": prompt},
                ]
            }
        ],
        "generationConfig": {
            "temperature": 0.25,
            "responseMimeType": "application/json",
        },
    }

    parsed, used_model = _post_with_fallback(payload, timeout=60)
    if not parsed:
        return None

    raw_bms = parsed.get("biomarkers") or []
    clean_bms = []
    for b in raw_bms:
        if not isinstance(b, dict) or not b.get("name"):
            continue
        try:
            val = float(str(b["value"]).replace(",", "").strip())
            low = float(str(b.get("ref_low", 0)).replace(",", "").strip())
            high = float(
                str(b.get("ref_high", val if val > 0 else 100)).replace(",", "").strip()
            )
            if high <= low:
                high = low + max(abs(val) * 0.2, 1.0)
            clean_bms.append(
                {
                    "name": str(b["name"]).strip()[:80],
                    "value": round(val, 2),
                    "unit": str(b.get("unit", "")).strip()[:30],
                    "ref_low": round(low, 2),
                    "ref_high": round(high, 2),
                }
            )
        except (TypeError, ValueError):
            continue

    summary = str(parsed.get("compassionate_summary", "")).strip()
    if not summary:
        summary = "Your lab report has been read successfully. Please review these values calmly with your CarePlus specialist."

    questions = _clean_str_list(parsed.get("smart_questions"), 5)
    while len(questions) < 3:
        questions.append(
            [
                "What do these readings mean for my overall health right now?",
                "Are there simple diet or lifestyle steps I should begin this week?",
                "When should I repeat this test for follow-up?",
            ][len(questions)]
        )

    bm_details = _clean_biomarker_details(parsed.get("biomarker_details"))
    bm_notes = {k: v["explanation"] for k, v in bm_details.items() if v.get("explanation")}

    return {
        "patient_name": str(
            parsed.get("patient_name") or patient_name_hint or "Patient"
        ).strip()[:120],
        "test_category": str(
            parsed.get("test_category") or test_category_hint or "Lab Report"
        ).strip()[:80],
        "biomarkers": clean_bms,
        "compassionate_summary": summary,
        "key_takeaways": _clean_str_list(parsed.get("key_takeaways"), 5),
        "biomarker_details": bm_details,
        "biomarker_notes": bm_notes,
        "next_steps": _clean_str_list(parsed.get("next_steps"), 5),
        "lifestyle_tips": _clean_str_list(parsed.get("lifestyle_tips"), 5),
        "when_to_seek_care": _clean_str_list(parsed.get("when_to_seek_care"), 4),
        "recommended_specialist": str(parsed.get("recommended_specialist", "")).strip(),
        "smart_questions": questions,
        "ai_model": used_model,
    }
