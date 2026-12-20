import re
from typing import Dict, List, Tuple
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression

# Curated multilingual (English, Tamil, Hindi) training corpus for scikit-learn TF-IDF + LogisticRegression
TRAINING_DATA: List[Tuple[str, str]] = [
    # 1. Road damage and potholes
    ("Deep pothole on main road causing bike accidents", "Road damage and potholes"),
    ("Large pothole near school entrance dangerous for children", "Road damage and potholes"),
    ("Road surface cracked and damaged after rain", "Road damage and potholes"),
    ("பேருந்து நிறுத்தம் அருகில் பெரிய பள்ளம் உள்ளது", "Road damage and potholes"),
    ("சாலையில் பெரிய குழி விழுந்து வாகனங்கள் தடுமாறுகின்றன", "Road damage and potholes"),
    ("मुख्य सड़क पर गहरा गड्ढा है जिससे दुर्घटना हो सकती है", "Road damage and potholes"),
    ("स्कूल के पास सड़क टूटी हुई है और गड्ढे हैं", "Road damage and potholes"),
    # 2. Water supply and leakage
    ("Drinking water pipeline burst leaking continuously on road", "Water supply and leakage"),
    ("Main water supply pipe broken wasting clean water", "Water supply and leakage"),
    ("குடிநீர் குழாய் உடைந்து சாலையில் தண்ணீர் வீணாகிறது", "Water supply and leakage"),
    ("தண்ணீர் குழாய் கசிவு காரணமாக சாலை சேதமடைந்துள்ளது", "Water supply and leakage"),
    ("पीने के पानी की पाइपलाइन फट गई है और पानी बह रहा है", "Water supply and leakage"),
    ("जल आपूर्ति पाइप से लगातार पानी लीक हो रहा है", "Water supply and leakage"),
    # 3. Electricity and streetlights
    ("Streetlight not working dark stretch unsafe at night", "Electricity and streetlights"),
    ("Three electric lamp posts dead on avenue road", "Electricity and streetlights"),
    ("Flooded street with suspected electrical leakage near pole", "Electricity and streetlights"),
    ("தெரு விளக்கு எரியாததால் இரவில் நடக்க பயமாக உள்ளது", "Electricity and streetlights"),
    ("மழைநீர் தேங்கிய இடத்தில் மின்கசிவு அபாயம் உள்ளது", "Electricity and streetlights"),
    ("स्ट्रीट लाइट खराब है और रात में सड़क पर अंधेरा रहता है", "Electricity and streetlights"),
    ("बिजली के खंभे के पास करंट या तार टूटने का खतरा है", "Electricity and streetlights"),
    # 4. Garbage and sanitation
    ("Uncollected garbage pile overflowing on 3rd cross street", "Garbage and sanitation"),
    ("Public dustbin not cleared for four days foul odor", "Garbage and sanitation"),
    ("குப்பை தொட்டி நிரம்பி தெருவில் குப்பை சிதறி கிடக்கிறது", "Garbage and sanitation"),
    ("தெரு முனையில் குப்பைகள் அள்ளப்படாமல் துர்நாற்றம் வீசுகிறது", "Garbage and sanitation"),
    ("सड़क किनारे कचरे का ढेर लगा है और बदबू आ रही है", "Garbage and sanitation"),
    ("कूड़ेदान कई दिनों से साफ नहीं हुआ है", "Garbage and sanitation"),
    # 5. Drainage and sewage
    ("Blocked drainage overflowing sewage water onto street", "Drainage and sewage"),
    ("Stormwater drain clogged and foul smell spreading", "Drainage and sewage"),
    ("எங்க தெருவில் சாக்கடை நீர் தேங்கி இருக்கு", "Drainage and sewage"),
    ("மழைநீர் வடிகால் அடைத்து தெருவில் கழிவுநீர் ஓடுகிறது", "Drainage and sewage"),
    ("नाली जाम होने से गली में गंदा पानी भर गया है", "Drainage and sewage"),
    ("सीवर ओवरफ्लो होकर सड़क पर बह रहा है", "Drainage and sewage"),
    # 6. Public infrastructure
    ("Damaged footpath tiles and broken public bench in park", "Public infrastructure"),
    ("Bus shelter roof sheet broken and unsafe for commuters", "Public infrastructure"),
    ("நடைபாதை கற்கள் உடைந்து நடக்க முடியாமல் உள்ளது", "Public infrastructure"),
    ("फुटपाथ की टाइलें टूटी हुई हैं और बस शेल्टर क्षतिग्रस्त है", "Public infrastructure"),
    # 7. Street safety
    ("Missing zebra crossing and broken speed breaker near school", "Street safety"),
    ("Dangerous blind curve without mirror or warning sign", "Street safety"),
    ("பள்ளி அருகே வேகத்தடை மற்றும் எச்சரிக்கை பலகை இல்லை", "Street safety"),
    ("स्कूल के सामने जेब्रा क्रॉसिंग और चेतावनी संकेत नहीं हैं", "Street safety"),
]

CATEGORY_TO_DEPARTMENT: Dict[str, str] = {
    "Road damage and potholes": "Roads",
    "Water supply and leakage": "Water Supply",
    "Electricity and streetlights": "Electrical",
    "Garbage and sanitation": "Sanitation",
    "Drainage and sewage": "Sanitation",
    "Public infrastructure": "Public Works",
    "Street safety": "Traffic & Safety",
    "Other civic issues": "General Municipal",
}

HAZARD_KEYWORDS = {
    "critical": ["electrical", "electric", "wire", "shock", "spark", "live", "collapse", "sinkhole", "fire", "gas", "மின்சாரம்", "மின்கசிவு", "करंट", "बिजली"],
    "high": ["school", "hospital", "flooded", "flood", "accident", "burst", "sewage", "overflow", "deep", "पள்ளம்", "பள்ளம்", "சாக்கடை", "உடைந்து", "गड्ढा", "नाली", "सीवर"],
    "medium": ["broken", "blocked", "clogged", "garbage", "dark", "leak", "smell", "குப்பை", "விளக்கு", "कचरा", "अंधेरा"],
}


class CivicNLPService:
    def __init__(self):
        texts = [t for t, _ in TRAINING_DATA]
        labels = [lbl for _, lbl in TRAINING_DATA]
        self.vectorizer = TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), sublinear_tf=True)
        X = self.vectorizer.fit_transform(texts)
        self.classifier = LogisticRegression(max_iter=1000, C=2.5)
        self.classifier.fit(X, labels)

    def detect_language(self, text: str) -> str:
        has_tamil = bool(re.search(r"[\u0B80-\u0BFF]", text))
        has_hindi = bool(re.search(r"[\u0900-\u097F]", text))
        if has_tamil:
            return "Tamil"
        if has_hindi:
            return "Hindi"
        return "English"

    def normalize_text(self, text: str) -> str:
        return re.sub(r"\s+", " ", text.strip())

    def extract_keywords(self, text: str) -> List[str]:
        tokens = re.findall(r"[\w\u0B80-\u0BFF\u0900-\u097F]{3,}", text.lower())
        stop = {"the", "and", "near", "with", "for", "this", "that", "from", "have", "are", "was"}
        seen = []
        for tok in tokens:
            if tok not in stop and tok not in seen:
                seen.append(tok)
        return seen[:7]

    def _rule_override(self, text_low: str) -> str | None:
        if any(k in text_low for k in ["சாக்கடை", "வடிகால்", "drainage", "drain", "sewage", "नाली", "सीवर"]):
            return "Drainage and sewage"
        if any(k in text_low for k in ["pothole", "பள்ளம்", "குழி", "गड्ढा", "road damage", "सड़क"]):
            return "Road damage and potholes"
        if any(k in text_low for k in ["குப்பை", "garbage", "waste", "trash", "dustbin", "कचरा", "कूड़ेदान"]):
            return "Garbage and sanitation"
        if any(k in text_low for k in ["குழாய்", "water leak", "pipeline", "pipe", "पाइप", "पानी"]):
            return "Water supply and leakage"
        if any(k in text_low for k in ["streetlight", "விளக்கு", "lamp", "electrical", "மின்கசிவு", "लाइट", "बिजली"]):
            return "Electricity and streetlights"
        if any(k in text_low for k in ["footpath", "bench", "shelter", "நடைபாதை", "फुटपाथ"]):
            return "Public infrastructure"
        if any(k in text_low for k in ["zebra", "speed breaker", "வேகத்தடை", "जेब्रा"]):
            return "Street safety"
        return None

    def analyze(
        self,
        description: str,
        location_context: str = "urban_street",
        has_photo: bool = False,
        has_video: bool = False,
        recurrence_count: int = 0,
    ) -> dict:
        normalized = self.normalize_text(description)
        language = self.detect_language(normalized)
        keywords = self.extract_keywords(normalized)

        vec = self.vectorizer.transform([normalized])
        probs = self.classifier.predict_proba(vec)[0]
        classes = list(self.classifier.classes_)
        best_idx = int(probs.argmax())
        predicted_category = classes[best_idx]
        model_confidence = round(float(probs[best_idx]), 3)

        override = self._rule_override(normalized.lower())
        inference_type = "Real scikit-learn TF-IDF + LogisticRegression"
        if override and override != predicted_category and model_confidence < 0.55:
            predicted_category = override
            inference_type = "Hybrid: scikit-learn + Multilingual Keyword Rule"

        department = CATEGORY_TO_DEPARTMENT.get(predicted_category, "General Municipal")
        risk = self.assess_public_safety_risk(
            description=normalized,
            category=predicted_category,
            department=department,
            location_context=location_context,
            has_photo=has_photo,
            has_video=has_video,
            recurrence_count=recurrence_count,
            model_confidence=model_confidence,
        )

        return {
            "language": language,
            "normalized_text": normalized,
            "category": predicted_category,
            "department": risk["recommended_department"],
            "keywords": keywords,
            "model_confidence": model_confidence,
            "inference_type": inference_type,
            **risk,
        }

    def assess_public_safety_risk(
        self,
        description: str,
        category: str,
        department: str,
        location_context: str,
        has_photo: bool,
        has_video: bool,
        recurrence_count: int,
        model_confidence: float,
    ) -> dict:
        low = description.lower()
        score = 28
        reasons: List[str] = []

        if category in ("Drainage and sewage", "Water supply and leakage", "Road damage and potholes", "Electricity and streetlights"):
            score += 14
            reasons.append(f"Base infrastructure risk ({category})")

        crit_hits = [k for k in HAZARD_KEYWORDS["critical"] if k in low]
        high_hits = [k for k in HAZARD_KEYWORDS["high"] if k in low]
        med_hits = [k for k in HAZARD_KEYWORDS["medium"] if k in low]

        if crit_hits:
            score += 36
            reasons.append(f"Potential critical hazard keywords: {', '.join(crit_hits[:3])}")
        elif high_hits:
            score += 22
            reasons.append(f"High-severity indicators: {', '.join(high_hits[:3])}")
        elif med_hits:
            score += 10
            reasons.append("Moderate civic impact terms detected")

        if location_context in ("school_zone", "hospital_zone", "major_junction"):
            score += 16
            reasons.append(f"Sensitive location context ({location_context.replace('_', ' ')})")

        if recurrence_count > 0:
            boost = min(20, recurrence_count * 7)
            score += boost
            reasons.append(f"Recurring location history ({recurrence_count} prior reports)")

        if has_photo or has_video:
            score += 5
            reasons.append("Visual evidence attached for triage")

        score = max(10, min(98, score))

        if score >= 80 or crit_hits:
            severity = "CRITICAL"
            rec_action = "Immediate human safety triage & emergency dispatch check."
            escalation = True
            human_review = True
        elif score >= 60:
            severity = "HIGH"
            rec_action = "Prioritize in department queue within 24–48h SLA."
            escalation = recurrence_count >= 2
            human_review = model_confidence < 0.48
        elif score >= 40:
            severity = "MEDIUM"
            rec_action = "Schedule standard ward maintenance crew."
            escalation = False
            human_review = model_confidence < 0.42
        else:
            severity = "LOW"
            rec_action = "Log into routine maintenance backlog."
            escalation = False
            human_review = False

        rec_dept = department
        safety_disclaimer = "AI risk score is an assistive triage signal."
        if crit_hits and any(w in low for w in ["electric", "wire", "shock", "spark", "மின்சாரம்", "மின்கசிவு", "करंट", "बिजली"]):
            rec_dept = f"{department} + Electrical Safety"
            safety_disclaimer = (
                "Potential electrical hazard flagged from citizen description only. "
                "AI CANNOT confirm a live electrical leak from text or photos — authorized human inspection is mandatory."
            )

        return {
            "risk_score": score,
            "severity": severity,
            "risk_explanation": "; ".join(reasons) or "Standard civic maintenance assessment.",
            "recommended_action": rec_action,
            "recommended_department": rec_dept,
            "escalation_recommended": escalation,
            "human_review_recommended": human_review,
            "confidence_vs_severity_note": (
                f"Model confidence ({int(model_confidence * 100)}%) reflects category certainty; "
                f"Severity ({severity}) reflects potential public safety risk."
            ),
            "safety_disclaimer": safety_disclaimer,
        }


nlp_service = CivicNLPService()
