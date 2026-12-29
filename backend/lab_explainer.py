"""Multilingual (English / Gujarati / Hindi) clinical lab report explainer."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from ai_summarizer import generate_ai_lab_summary

# Supported languages: "en", "gu", "hi"

BIOMARKER_CATALOG: Dict[str, Dict[str, Any]] = {
    "hemoglobin": {
        "label": {"en": "Hemoglobin (Hb)", "gu": "હિમોગ્લોબિન (Hb)", "hi": "हीमोग्लोबिन (Hb)"},
        "low": {
            "en": "Slightly below normal — this may cause tiredness or dizziness and can often be linked to low iron, vitamin B12, or hydration levels.",
            "gu": "સામાન્ય કરતાં થોડું ઓછું છે — તેનાથી થાક અથવા ચક્કર આવી શકે છે. ઘણીવાર આયર્ન, વિટામિન B12 ની ઉણપ સાથે જોડાયેલું હોય છે.",
            "hi": "सामान्य से थोड़ा कम है — इससे थकान या चक्कर आ सकते हैं और यह अक्सर आयरन या विटामिन B12 की कमी से जुड़ा होता है।",
        },
        "high": {
            "en": "Higher than usual — sometimes seen with mild dehydration or altitude changes. Your doctor can review this easily with your CBC profile.",
            "gu": "સામાન્ય કરતાં વધારે છે — ક્યારેક ઓછું પાણી પીવાથી પણ આવું થઈ શકે છે. તમારા ડૉક્ટર તેને સરળતાથી સમજાવી શકે છે.",
            "hi": "सामान्य से अधिक है — कभी-कभी शरीर में पानी की कमी के कारण भी ऐसा दिखता है। आपके डॉक्टर इसे आसानी से जांच सकते हैं।",
        },
        "normal": {
            "en": "Within healthy range — your blood is carrying oxygen efficiently throughout your body.",
            "gu": "તંદુરસ્ત શ્રેણીમાં છે — તમારું લોહી શરીરમાં સારી રીતે ઓક્સિજન પહોંચાડી રહ્યું છે.",
            "hi": "स्वस्थ स्तर पर है — आपका रक्त शरीर में ऑक्सीजन अच्छे से पहुंचा रहा है।",
        },
    },
    "wbc": {
        "label": {"en": "WBC Count", "gu": "શ્વેત કણો (WBC)", "hi": "श्वेत रक्त कोशिकाएं (WBC)"},
        "low": {
            "en": "Below normal — occasionally occurs after a recent viral recovery. Good to review with your physician.",
            "gu": "સામાન્ય કરતાં ઓછા છે — તાજેતરના વાયરલ તાવ પછી ક્યારેક આવું થાય છે. ડૉક્ટર સાથે ચર્ચા કરવી યોગ્ય રહેશે.",
            "hi": "सामान्य से कम है — हाल ही के वायरल संक्रमण के बाद कभी-कभी ऐसा होता है। अपने डॉक्टर से सलाह लें।",
        },
        "high": {
            "en": "Elevated — white blood cells rise naturally when the body is fighting a mild infection, allergy, or stress.",
            "gu": "વધેલા છે — શરીર કોઈ સામાન્ય ચેપ, એલર્જી અથવા તણાવ સામે લડતું હોય ત્યારે શ્વેત કણો વધે છે.",
            "hi": "बढ़ा हुआ है — किसी हल्के संक्रमण, एलर्जी या तनाव के समय शरीर की रोग प्रतिरोधक क्षमता के कारण यह बढ़ सकता है।",
        },
        "normal": {
            "en": "Healthy range — your immune cell count looks well balanced.",
            "gu": "સામાન્ય અને તંદુરસ્ત છે — તમારી રોગપ્રતિકારક શક્તિ સંતુલિત છે.",
            "hi": "सामान्य स्तर पर है — आपकी रोग प्रतिरोधक कोशिकाएं संतुलित हैं।",
        },
    },
    "platelets": {
        "label": {"en": "Platelets", "gu": "પ્લેટલેટ્સ (ત્રાકકણ)", "hi": "प्लेटलेट्स"},
        "low": {
            "en": "Below the standard range — please consult your doctor promptly to monitor trends and rule out seasonal viral effects.",
            "gu": "સામાન્ય કરતાં ઓછા છે — મોસમી વાયરલ તાવ જેવા કારણો તપાસવા માટે ઝડપથી ડૉક્ટરની સલાહ લો.",
            "hi": "सामान्य से कम है — मौसमी वायरल प्रभाव की जांच के लिए कृपया शीघ्र अपने डॉक्टर से संपर्क करें।",
        },
        "high": {
            "en": "Slightly elevated — often a temporary response to mild inflammation or iron deficiency.",
            "gu": "થોડા વધારે છે — ઘણીવાર સામાન્ય સોજા અથવા આયર્નની ઉણપને કારણે અસ્થાયી રૂપે વધે છે.",
            "hi": "थोड़ा बढ़ा हुआ है — अक्सर हल्की सूजन या आयरन की कमी के कारण अस्थायी रूप से बढ़ सकता है।",
        },
        "normal": {
            "en": "Healthy range — normal clotting support is maintained.",
            "gu": "સામાન્ય શ્રેણીમાં છે — લોહી ગંઠાવાની પ્રક્રિયા યોગ્ય છે.",
            "hi": "स्वस्थ स्तर पर है — रक्त का थक्का जमने की क्षमता सामान्य है।",
        },
    },
    "hba1c": {
        "label": {"en": "HbA1c", "gu": "HbA1c (૩ મહિનાની શુગર)", "hi": "HbA1c (3 माह की औसत शुगर)"},
        "low": {
            "en": "Lower than reference — verify if you have experienced frequent low-sugar episodes.",
            "gu": "સામાન્ય કરતાં ઓછું છે — જો વારંવાર લો-શુગર થતું હોય તો ડૉક્ટરને જણાવો.",
            "hi": "सामान्य से कम है — यदि बार-बार लो-शुगर महसूस होता हो तो डॉक्टर को बताएं।",
        },
        "high": {
            "en": "Above optimal — this reflects higher average blood sugar over the past 2–3 months. Small diet, walking, and medication adjustments help greatly.",
            "gu": "સામાન્ય કરતાં વધારે છે — તે છેલ્લા ૨-૩ મહિનાની સરેરાશ બ્લડ શુગર વધારે હોવાનું દર્શાવે છે. આહાર અને નિયમિત ચાલવાથી સારો ફાયદો થાય છે.",
            "hi": "सामान्य से अधिक है — यह पिछले 2–3 महीनों की औसत ब्लड शुगर बढ़ने का संकेत है। संतुलित आहार, पैदल चलना और दवा की समीक्षा से काफी सुधार होता है।",
        },
        "normal": {
            "en": "Excellent control — your 3-month average blood sugar is right in the target zone.",
            "gu": "ઉત્તમ નિયંત્રણ — તમારી ૩ મહિનાની સરેરાશ શુગર એકદમ યોગ્ય શ્રેણીમાં છે.",
            "hi": "उत्तम नियंत्रण — आपकी 3 महीने की औसत शुगर बिल्कुल सही स्तर पर है।",
        },
    },
    "fasting glucose": {
        "label": {"en": "Fasting Glucose", "gu": "ફાસ્ટિંગ શુગર (ભૂખ્યા પેટે)", "hi": "फास्टिंग ग्लूकोज (खाली पेट)"},
        "low": {
            "en": "Slightly low — please confirm you didn't fast longer than 12 hours, and mention any shakiness to your doctor.",
            "gu": "થોડી ઓછી છે — ૧૨ કલાકથી વધુ ઉપવાસ થયો હોય તો ડૉક્ટરને જણાવો.",
            "hi": "थोड़ा कम है — यदि आपने 12 घंटे से अधिक उपवास रखा हो तो डॉक्टर को बताएं।",
        },
        "high": {
            "en": "Higher than recommended fasting level — best interpreted together with HbA1c by your diabetologist.",
            "gu": "ભૂખ્યા પેટે શુગર વધારે છે — HbA1c રિપોર્ટ સાથે ડૉક્ટર પાસે તેની ચર્ચા કરવી શ્રેષ્ઠ રહેશે.",
            "hi": "खाली पेट शुगर अधिक है — इसे HbA1c के साथ मिलाकर अपने डॉक्टर से समझना सबसे सही होगा।",
        },
        "normal": {
            "en": "Healthy fasting blood sugar level.",
            "gu": "તંદુરસ્ત ફાસ્ટિંગ બ્લડ શુગર સ્તર છે.",
            "hi": "स्वस्थ फास्टिंग ब्लड शुगर स्तर है।",
        },
    },
    "total cholesterol": {
        "label": {"en": "Total Cholesterol", "gu": "કુલ કોલેસ્ટ્રોલ", "hi": "कुल कोलेस्ट्रॉल"},
        "low": {
            "en": "Below reference — usually fine, though your doctor may review overall nutrition.",
            "gu": "સામાન્ય કરતાં ઓછું છે — સામાન્ય રીતે ચિંતાનું કારણ નથી, પરંતુ ડૉક્ટર આહાર અંગે માર્ગદર્શન આપી શકે છે.",
            "hi": "सामान्य से कम है — आमतौर पर चिंता की बात नहीं है, डॉक्टर आपके पोषण की समीक्षा कर सकते हैं।",
        },
        "high": {
            "en": "Above desirable range — reducing fried foods, increasing fiber, and brisk walking can steadily improve this number.",
            "gu": "સામાન્ય કરતાં વધારે છે — તળેલું ખોરાક ઓછું કરવું, ફાઈબર વધારવું અને દરરોજ ચાલવાથી સારું પરિણામ મળી શકે છે.",
            "hi": "सामान्य से अधिक है — तला हुआ भोजन कम करने, फाइबर बढ़ाने और नियमित टहलने से इसमें धीरे-धीरे सुधार होता है।",
        },
        "normal": {
            "en": "In a heart-friendly healthy range.",
            "gu": "હૃદય માટે તંદુરસ્ત અને સારી શ્રેણીમાં છે.",
            "hi": "हृदय स्वास्थ्य के लिए अच्छी और सामान्य श्रेणी में है।",
        },
    },
    "ldl cholesterol": {
        "label": {"en": "LDL Cholesterol (Bad)", "gu": "LDL કોલેસ્ટ્રોલ (ખરાબ)", "hi": "LDL कोलेस्ट्रॉल (खराब)"},
        "low": {
            "en": "Very low — generally favorable for heart protection.",
            "gu": "ખૂબ ઓછું છે — સામાન્ય રીતે હૃદયના સ્વાસ્થ્ય માટે સારું ગણાય છે.",
            "hi": "बहुत कम है — सामान्यतः हृदय सुरक्षा के लिए अच्छा माना जाता है।",
        },
        "high": {
            "en": "Higher than ideal — LDL can gradually build up in blood vessels. Discuss dietary goals and whether preventive care is needed.",
            "gu": "ઇચ્છિત સ્તર કરતાં વધારે છે — તે ધીમે ધીમે રક્તવાહિનીઓમાં જમા થઈ શકે છે. આહાર અને જરૂરી સારવાર અંગે ડૉક્ટરને પૂછો.",
            "hi": "आदर्श स्तर से अधिक है — यह धीरे-धीरे रक्त वाहिकाओं में जमा हो सकता है। आहार और रोकथाम के उपायों पर डॉक्टर से बात करें।",
        },
        "normal": {
            "en": "Well controlled LDL level.",
            "gu": "LDL કોલેસ્ટ્રોલ સારી રીતે નિયંત્રણમાં છે.",
            "hi": "LDL कोलेस्ट्रॉल अच्छे नियंत्रण में है।",
        },
    },
    "hdl cholesterol": {
        "label": {"en": "HDL Cholesterol (Good)", "gu": "HDL કોલેસ્ટ્રોલ (સારું)", "hi": "HDL कोलेस्ट्रॉल (अच्छा)"},
        "low": {
            "en": "Lower than optimal protective level — regular cardio exercise and healthy fats (nuts, seeds) help boost HDL.",
            "gu": "રક્ષણાત્મક સ્તર કરતાં ઓછું છે — નિયમિત કસરત અને સૂકો મેવો/તંદુરસ્ત ચરબી HDL વધારવામાં મદદ કરે છે.",
            "hi": "सुरक्षात्मक स्तर से कम है — नियमित व्यायाम और स्वस्थ वसा (मेवे, बीज) HDL बढ़ाने में मदद करते हैं।",
        },
        "high": {
            "en": "Strong protective HDL level — great for cardiovascular wellness.",
            "gu": "ઉત્તમ રક્ષણાત્મક HDL સ્તર છે — હૃદયના સ્વાસ્થ્ય માટે ખૂબ સારું છે.",
            "hi": "उत्कृष्ट सुरक्षात्मक HDL स्तर है — हृदय स्वास्थ्य के लिए बहुत अच्छा है।",
        },
        "normal": {
            "en": "Healthy protective cholesterol level.",
            "gu": "તંદુરસ્ત અને સારું રક્ષણાત્મક કોલેસ્ટ્રોલ સ્તર છે.",
            "hi": "स्वस्थ सुरक्षात्मक कोलेस्ट्रॉल स्तर है।",
        },
    },
    "triglycerides": {
        "label": {"en": "Triglycerides", "gu": "ટ્રાયગ્લિસરાઇડ્સ", "hi": "ट्राइग्लिसराइड्स"},
        "low": {
            "en": "Within healthy lower bound.",
            "gu": "તંદુરસ્ત નીચલી શ્રેણીમાં છે.",
            "hi": "स्वस्थ निचली सीमा के भीतर है।",
        },
        "high": {
            "en": "Elevated — often responds rapidly to cutting down refined sugar, sweets, and late-night heavy meals.",
            "gu": "વધેલા છે — મીઠાઈ, ખાંડ અને રાત્રે ભારે ખોરાક ઓછો કરવાથી આ સ્તર ઝડપથી સુધરે છે.",
            "hi": "बढ़ा हुआ है — मीठा, रिफाइंड चीनी और देर रात के भारी भोजन को कम करने से इसमें तेजी से सुधार होता है।",
        },
        "normal": {
            "en": "Healthy triglyceride level.",
            "gu": "ટ્રાયગ્લિસરાઇડ્સ સામાન્ય અને તંદુરસ્ત છે.",
            "hi": "ट्राइग्लिसराइड्स सामान्य और स्वस्थ स्तर पर है।",
        },
    },
}


def evaluate_biomarker_status(value: float, ref_low: float, ref_high: float) -> str:
    """Classify biomarker into Normal, Borderline, or Attention Needed."""
    span = max(ref_high - ref_low, 1e-5)
    margin = span * 0.12
    if ref_low <= value <= ref_high:
        return "Normal"
    if (ref_low - margin) <= value < ref_low or ref_high < value <= (ref_high + margin):
        return "Borderline"
    return "Attention Needed"


def _normalize_key(name: str) -> str:
    key = name.strip().lower()
    if "hb" in key and "a1c" in key:
        return "hba1c"
    if "hemoglobin" in key or key == "hb":
        return "hemoglobin"
    if "wbc" in key or "white blood" in key:
        return "wbc"
    if "platelet" in key:
        return "platelets"
    if "fasting" in key and ("glucose" in key or "sugar" in key):
        return "fasting glucose"
    if "ldl" in key:
        return "ldl cholesterol"
    if "hdl" in key:
        return "hdl cholesterol"
    if "total" in key and "cholesterol" in key:
        return "total cholesterol"
    if "triglyceride" in key:
        return "triglycerides"
    return key


def enrich_biomarkers(biomarkers: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Attach computed status and deviation direction to raw biomarker entries."""
    result = []
    for bm in biomarkers:
        val = float(bm["value"])
        low = float(bm["ref_low"])
        high = float(bm["ref_high"])
        status = evaluate_biomarker_status(val, low, high)
        direction = "normal"
        if val < low:
            direction = "low"
        elif val > high:
            direction = "high"
        result.append(
            {
                **bm,
                "value": round(val, 2),
                "ref_low": round(low, 2),
                "ref_high": round(high, 2),
                "status": status,
                "direction": direction,
            }
        )
    return result


def generate_explanation(
    patient_name: str,
    test_category: str,
    biomarkers: List[Dict[str, Any]],
    language: str = "en",
    use_ai: bool = True,
    cached_ai: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Generate empathetic multilingual plain-language report summary & 3 smart doctor questions.
    Uses Gemini API (or cached AI result) when available, falling back seamlessly to built-in rules.
    """
    lang = language if language in ("en", "gu", "hi") else "en"
    enriched = enrich_biomarkers(biomarkers)
    attention = [b for b in enriched if b["status"] == "Attention Needed"]
    borderline = [b for b in enriched if b["status"] == "Borderline"]
    flagged_names = [b["name"] for b in attention + borderline]

    explained_items = []
    for bm in enriched:
        key = _normalize_key(bm["name"])
        cat = BIOMARKER_CATALOG.get(key)
        direction = bm["direction"]
        if cat:
            display_name = cat["label"][lang]
            note = cat[direction][lang]
        else:
            display_name = bm["name"]
            if direction == "normal":
                note = {
                    "en": "Your result is comfortably inside the laboratory reference range.",
                    "gu": "તમારો રિપોર્ટ લેબોરેટરીની સામાન્ય શ્રેણીની અંદર છે.",
                    "hi": "आपकी रिपोर्ट लैब की सामान्य सीमा के भीतर है।",
                }[lang]
            elif direction == "high":
                note = {
                    "en": "This value is above the usual reference range. Please discuss it calmly with your CarePlus specialist.",
                    "gu": "આ મૂલ્ય સામાન્ય કરતાં વધારે છે. કૃપા કરીને તમારા ઝાયડસ નિષ્ણાત ડૉક્ટર સાથે શાંતિથી ચર્ચા કરો.",
                    "hi": "यह मान सामान्य सीमा से अधिक है। कृपया अपने ज़ायडस विशेषज्ञ डॉक्टर से इसकी शांत मन से चर्चा करें।",
                }[lang]
            else:
                note = {
                    "en": "This value is below the usual reference range. Your CarePlus specialist can advise the next best step.",
                    "gu": "આ મૂલ્ય સામાન્ય કરતાં ઓછું છે. તમારા ઝાયડસ નિષ્ણાત ડૉક્ટર આગળનું યોગ્ય માર્ગદર્શન આપશે.",
                    "hi": "यह मान सामान्य सीमा से कम है। आपके ज़ायडस विशेषज्ञ डॉक्टर अगला सही कदम बताएंगे।",
                }[lang]

        explained_items.append({**bm, "localized_name": display_name, "explanation": note})

    if not attention and not borderline:
        summary = {
            "en": f"Good news, {patient_name}! All markers in your {test_category} report are within the healthy CarePlus NABL reference range. Keep up your balanced routine and continue annual preventive checkups.",
            "gu": f"સારા સમાચાર, {patient_name}! તમારા {test_category} રિપોર્ટના તમામ માપદંડો ઝાયડસ NABL ની તંદુરસ્ત શ્રેણીમાં છે. તમારી સારી જીવનશૈલી ચાલુ રાખો.",
            "hi": f"अच्छी खबर है, {patient_name}! आपकी {test_category} रिपोर्ट के सभी पैरामीटर ज़ायडस NABL की स्वस्थ सीमा में हैं। अपनी संतुलित दिनचर्या जारी रखें।",
        }[lang]
        questions = {
            "en": [
                f"When should I schedule my next routine {test_category} screening at CarePlus?",
                "Are there any age-specific preventive tests you recommend alongside these results?",
                "What diet or exercise habits will help me keep these levels optimal over the next year?",
            ],
            "gu": [
                f"મારે મારી આગામી {test_category} તપાસ ઝાયડસમાં ક્યારે કરાવવી જોઈએ?",
                "મારી ઉંમર પ્રમાણે બીજા કયા નિવારક (preventive) ટેસ્ટ કરાવવાની સલાહ આપો છો?",
                "આ રિપોર્ટને આવતા વર્ષે પણ આટલો સારો રાખવા મારે આહાર અને કસરતમાં શું ધ્યાન રાખવું?",
            ],
            "hi": [
                f"मुझे ज़ायडस में अपनी अगली नियमित {test_category} जांच कब करानी चाहिए?",
                "मेरी उम्र के अनुसार क्या आप किसी अन्य निवारक जांच की सलाह देते हैं?",
                "अगले साल भी इन स्तरों को अच्छा बनाए रखने के लिए मुझे कौन-सी आदतें अपनानी चाहिए?",
            ],
        }[lang]
    else:
        highlighted = ", ".join(flagged_names[:3])
        if attention:
            summary = {
                "en": f"Dear {patient_name}, please don't worry — most lab findings improve smoothly with timely care. In your {test_category} report, {len(attention)} value(s) need attention ({highlighted}). Please review them with your CarePlus specialist at OPD Block A so they can tailor a clear next plan.",
                "gu": f"પ્રિય {patient_name}, ચિંતા કરવાની જરૂર નથી — સમયસર કાળજીથી મોટાભાગના રિપોર્ટ સારી રીતે સુધરી જાય છે. તમારા {test_category} રિપોર્ટમાં {len(attention)} માપદંડો ({highlighted}) પર ધ્યાન આપવાની જરૂર છે. કૃપા કરીને ઝાયડસ OPD બ્લોક A ના નિષ્ણાત ડૉક્ટર સાથે સલાહ લો.",
                "hi": f"प्रिय {patient_name}, चिंता न करें — समय पर देखभाल से अधिकांश रिपोर्ट में अच्छा सुधार होता है। आपकी {test_category} रिपोर्ट में {len(attention)} मान ({highlighted}) पर ध्यान देने की आवश्यकता है। कृपया ज़ायडस OPD ब्लॉक A में अपने विशेषज्ञ डॉक्टर से सलाह लें।",
            }[lang]
        else:
            summary = {
                "en": f"Dear {patient_name}, your {test_category} report is largely reassuring, with {len(borderline)} borderline marker(s) ({highlighted}). Small lifestyle tweaks and a brief specialist check-in can bring these right back into range.",
                "gu": f"પ્રિય {patient_name}, તમારો {test_category} રિપોર્ટ મોટાભાગે સંતોષકારક છે, ફક્ત {len(borderline)} માપદંડો ({highlighted}) સીમારેખા (borderline) પર છે. નાના ફેરફારો અને ડૉક્ટરની સલાહથી તે સરળતાથી સામાન્ય થઈ જશે.",
                "hi": f"प्रिय {patient_name}, आपकी {test_category} रिपोर्ट काफी हद तक संतोषजनक है, केवल {len(borderline)} मान ({highlighted}) बॉर्डरलाइन पर हैं। छोटे जीवनशैली बदलाव और डॉक्टर की सलाह से इन्हें आसानी से सामान्य किया जा सकता है।",
            }[lang]

        questions = {
            "en": [
                f"What is the most likely reason my {flagged_names[0]} is outside the normal range?",
                "Should we repeat this test after making diet/lifestyle changes, or is medication needed now?",
                "Which specific daily symptoms should I watch for before my follow-up visit at CarePlus?",
            ],
            "gu": [
                f"મારું {flagged_names[0]} સામાન્ય શ્રેણીની બહાર હોવાનું મુખ્ય કારણ શું હોઈ શકે?",
                "શું આપણે આહાર અને જીવનશૈલીમાં ફેરફાર કરીને આ ટેસ્ટ ફરીથી કરાવવો જોઈએ, કે અત્યારે દવાની જરૂર છે?",
                "મારી આગામી ઝાયડસ મુલાકાત પહેલાં મારે કયા ખાસ લક્ષણો પર ધ્યાન આપવું જોઈએ?",
            ],
            "hi": [
                f"मेरा {flagged_names[0]} सामान्य सीमा से बाहर होने का सबसे संभावित कारण क्या हो सकता है?",
                "क्या आहार और दिनचर्या में बदलाव के बाद यह जांच दोहराई जानी चाहिए, या अभी दवा की आवश्यकता है?",
                "ज़ायडस में मेरी अगली फॉलो-अप मुलाकात से पहले मुझे किन लक्षणों पर ध्यान देना चाहिए?",
            ],
        }[lang]

    ai_result = cached_ai
    if ai_result is None and use_ai:
        ai_result = generate_ai_lab_summary(
            patient_name=patient_name,
            test_category=test_category,
            biomarkers=enriched,
            language=lang,
        )

    ai_powered = ai_result is not None
    ai_model_name = ai_result.get("ai_model") if ai_result else None

    # Rich default fallback sections so reports are ALWAYS detailed even offline
    default_takeaways = {
        "en": [
            f"Overall report status: {('Attention Needed' if attention else ('Borderline' if borderline else 'Normal'))} across {len(enriched)} checked markers.",
            f"{len(enriched) - len(attention) - len(borderline)} marker(s) are comfortably inside the healthy range.",
            f"{len(attention) + len(borderline)} marker(s) warrant a calm discussion with your doctor." if (attention or borderline) else "No out-of-range markers were flagged in this test.",
        ],
        "gu": [
            f"કુલ {len(enriched)} માપદંડોમાંથી {len(enriched) - len(attention) - len(borderline)} તંદુરસ્ત શ્રેણીમાં છે.",
            f"{len(attention) + len(borderline)} માપદંડો માટે ડૉક્ટર સાથે ચર્ચા કરવી યોગ્ય રહેશે." if (attention or borderline) else "બધા માપદંડો સામાન્ય છે.",
        ],
        "hi": [
            f"कुल {len(enriched)} जांच मानकों में से {len(enriched) - len(attention) - len(borderline)} स्वस्थ सीमा में हैं।",
            f"{len(attention) + len(borderline)} मानकों पर डॉक्टर से परामर्श लेना उचित है।" if (attention or borderline) else "सभी मानक सामान्य हैं।",
        ],
    }[lang]

    default_next_steps = {
        "en": [
            "Book or attend a consultation at CarePlus OPD Block A to review this report alongside your symptoms and history.",
            "Bring any current medicines, previous lab reports, and home blood pressure/sugar logs.",
            "Ask your specialist whether a repeat test is recommended in 6–12 weeks to track progress.",
        ],
        "gu": [
            "આ રિપોર્ટની સમીક્ષા માટે ઝાયડસ OPD બ્લોક A માં તમારા ડૉક્ટરની મુલાકાત લો.",
            "હાલની દવાઓ અને જૂના રિપોર્ટ સાથે રાખો.",
            "૬-૧૨ અઠવાડિયામાં ફરી ટેસ્ટ કરાવવો જરૂરી છે કે નહીં તે ડૉક્ટરને પૂછો.",
        ],
        "hi": [
            "इस रिपोर्ट की समीक्षा के लिए ज़ायडस OPD ब्लॉक A में अपने डॉक्टर से परामर्श करें।",
            "अपनी वर्तमान दवाइयां और पुरानी रिपोर्ट साथ रखें।",
            "पूछें कि क्या 6–12 सप्ताह में दोबारा जांच करानी चाहिए।",
        ],
    }[lang]

    default_lifestyle = {
        "en": [
            "Include seasonal vegetables, dal, whole grains, and nuts while limiting refined sugar and fried snacks.",
            "Aim for 25–30 minutes of brisk walking on most days of the week.",
            "Drink enough plain water throughout the day and maintain 7–8 hours of regular sleep.",
        ],
        "gu": [
            "આહારમાં શાકભાજી, દાળ, સંપૂર્ણ અનાજ અને સૂકા મેવાનો સમાવેશ કરો; તળેલું અને મીઠું ઓછું કરો.",
            "દરરોજ ૨૫-૩૦ મિનિટ ચાલવાની આદત રાખો.",
            "પૂરતું પાણી પીઓ અને ૭-૮ કલાકની સારી ઊંઘ લો.",
        ],
        "hi": [
            "भोजन में सब्जियां, दाल, साबुत अनाज और मेवे शामिल करें तथा तला व मीठा कम करें।",
            "प्रतिदिन 25–30 मिनट तेज चलें।",
            "पर्याप्त पानी पिएं और 7–8 घंटे की नियमित नींद लें।",
        ],
    }[lang]

    default_warnings = {
        "en": [
            "Persistent fever, unusual fatigue, dizziness, or fainting.",
            "Chest discomfort, shortness of breath, or sudden swelling.",
            "Any sudden new symptom that feels severe or keeps worsening.",
        ],
        "gu": [
            "લાંબા સમયથી તાવ, વધુ પડતો થાક અથવા ચક્કર આવવા.",
            "છાતીમાં દુખાવો, શ્વાસ લેવામાં તકલીફ અથવા અચાનક સોજો.",
            "કોઈ પણ નવા ગંભીર લક્ષણો જણાય તો તરત ડૉક્ટરનો સંપર્ક કરો.",
        ],
        "hi": [
            "लगातार बुखार, अत्यधिक थकान, चक्कर या बेहोशी।",
            "सीने में तकलीफ, सांस फूलना या अचानक सूजन।",
            "कोई भी गंभीर नया लक्षण जो बढ़ता जाए।",
        ],
    }[lang]

    default_specialist = {
        "en": "Internal Medicine / General Physician (OPD Block A, CarePlus Hospital)",
        "gu": "ઇન્ટરનલ મેડિસિન / જનરલ ફિઝિશિયન (OPD બ્લોક A, ઝાયડસ હોસ્પિટલ)",
        "hi": "इंटरनल मेडिसिन / जनरल फिजिशियन (OPD ब्लॉक A, ज़ायडस हॉस्पिटल)",
    }[lang]

    key_takeaways = default_takeaways
    next_steps = default_next_steps
    lifestyle_tips = default_lifestyle
    when_to_seek_care = default_warnings
    recommended_specialist = default_specialist

    if ai_result:
        summary = ai_result["compassionate_summary"]
        questions = ai_result["smart_questions"]
        key_takeaways = ai_result.get("key_takeaways") or default_takeaways
        next_steps = ai_result.get("next_steps") or default_next_steps
        lifestyle_tips = ai_result.get("lifestyle_tips") or default_lifestyle
        when_to_seek_care = ai_result.get("when_to_seek_care") or default_warnings
        recommended_specialist = ai_result.get("recommended_specialist") or default_specialist

        bm_details = ai_result.get("biomarker_details") or {}
        bm_notes = ai_result.get("biomarker_notes") or {}
        for item in explained_items:
            detail = bm_details.get(item["name"]) or bm_details.get(item["localized_name"])
            if detail:
                if detail.get("explanation"):
                    item["explanation"] = detail["explanation"]
                if detail.get("what_it_measures"):
                    item["what_it_measures"] = detail["what_it_measures"]
                if detail.get("possible_causes"):
                    item["possible_causes"] = detail["possible_causes"]
                if detail.get("how_to_improve"):
                    item["how_to_improve"] = detail["how_to_improve"]
            else:
                override = bm_notes.get(item["name"]) or bm_notes.get(item["localized_name"])
                if override:
                    item["explanation"] = override

    return {
        "language": lang,
        "patient_name": patient_name,
        "test_category": test_category,
        "overall_status": (
            "Attention Needed" if attention else ("Borderline" if borderline else "Normal")
        ),
        "compassionate_summary": summary,
        "key_takeaways": key_takeaways,
        "next_steps": next_steps,
        "lifestyle_tips": lifestyle_tips,
        "when_to_seek_care": when_to_seek_care,
        "recommended_specialist": recommended_specialist,
        "smart_questions": questions,
        "biomarkers": explained_items,
        "ai_powered": ai_powered,
        "ai_model": ai_model_name,
        "disclaimer": {
            "en": "AI-assisted plain-language companion for educational clarity only. Always follow your CarePlus physician's clinical advice.",
            "gu": "આ સરળ સમજૂતી ફક્ત માહિતી અને માર્ગદર્શન માટે છે. અંતિમ નિર્ણય માટે હંમેશા તમારા ઝાયડસ ડૉક્ટરની સલાહ લો.",
            "hi": "यह सरल व्याख्या केवल जानकारी के उद्देश्य से है। अंतिम चिकित्सकीय सलाह के लिए हमेशा अपने ज़ायडस डॉक्टर से परामर्श लें।",
        }[lang],
    }
