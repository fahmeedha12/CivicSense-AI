from datetime import datetime, timedelta, timezone
from app.core.database import get_db, save_snapshot
from app.core.security import hash_password
from app.services.nlp_service import nlp_service


def seed_demo_data(force: bool = False):
    db = get_db()
    if not force and db.complaints.count_documents({}) >= 30:
        return

    for col in [
        "users", "departments", "contractors", "complaints", "master_tickets",
        "duplicate_reports", "recurrence_history", "evidence_records",
        "community_verifications", "disputes", "escalations", "notifications", "audit_logs",
    ]:
        db[col].delete_many({})

    now = datetime.now(timezone.utc)
    pw_hash = hash_password("Demo@1234")

    users = [
        {"id": "USR-CIT-01", "name": "Demo Citizen (Account 1)", "email": "citizen@civicsense.ai", "mobile": "9000000001", "password_hash": pw_hash, "role": "citizen", "preferred_language": "en", "ward": "Ward 14", "is_demo": True},
        {"id": "USR-CIT-02", "name": "Demo Citizen (Account 2)", "email": "resident2@civicsense.ai", "mobile": "9000000002", "password_hash": pw_hash, "role": "citizen", "preferred_language": "ta", "ward": "Ward 14", "is_demo": True},
        {"id": "USR-OFF-01", "name": "Demo Municipal Officer", "email": "officer@civicsense.ai", "mobile": "9000000003", "password_hash": pw_hash, "role": "officer", "preferred_language": "en", "department": "Roads", "ward": "Ward 14", "is_demo": True},
        {"id": "USR-ADM-01", "name": "Demo Super Admin", "email": "admin@civicsense.ai", "mobile": "9000000004", "password_hash": pw_hash, "role": "admin", "preferred_language": "en", "department": "All", "ward": "All Wards", "is_demo": True},
    ]
    db.users.insert_many(users)

    departments = [
        {"id": "DEPT-ROADS", "name": "Roads", "sla_hours": 48, "head": "Ward Engineer - Roads", "is_demo": True},
        {"id": "DEPT-SANIT", "name": "Sanitation", "sla_hours": 24, "head": "Chief Sanitation Inspector", "is_demo": True},
        {"id": "DEPT-WATER", "name": "Water Supply", "sla_hours": 24, "head": "Water Works Supervisor", "is_demo": True},
        {"id": "DEPT-ELEC", "name": "Electrical", "sla_hours": 12, "head": "Electrical Safety Officer", "is_demo": True},
        {"id": "DEPT-PUBW", "name": "Public Works", "sla_hours": 72, "head": "Public Works Engineer", "is_demo": True},
    ]
    db.departments.insert_many(departments)

    contractors = [
        {"id": "CON-01", "name": "Zone A · RoadWorks Infra (DEMO)", "department": "Roads", "complexity_index": 1.15, "workload_capacity": 50, "is_demo": True},
        {"id": "CON-02", "name": "Zone B · UrbanClean Services (DEMO)", "department": "Sanitation", "complexity_index": 1.05, "workload_capacity": 60, "is_demo": True},
        {"id": "CON-03", "name": "Zone C · MetroDrain & Pipes (DEMO)", "department": "Water Supply", "complexity_index": 1.25, "workload_capacity": 45, "is_demo": True},
    ]
    db.contractors.insert_many(contractors)

    # 32 DEMO DATA complaints — each has a UNIQUE, category-specific image under /uploads/demo/
    raw_cases = [
        ("CS-1001", "Large pothole near school entrance", "Large pothole near school entrance dangerous for children crossing in morning.", 13.0827, 80.2707, "Ward 14", "school_zone", "CRITICAL", "Road damage and potholes", "Roads", "ESCALATED", "CON-01", 3, "/uploads/demo/road_01.jpg"),
        ("CS-1002", "Bus stop pothole (Duplicate 1)", "Deep pothole near bus stop, unsafe for two-wheelers at night.", 13.0830, 80.2710, "Ward 14", "major_junction", "HIGH", "Road damage and potholes", "Roads", "PENDING_CITIZEN_VERIFICATION", "CON-01", 1, "/uploads/demo/road_02.jpg"),
        ("CS-1003", "பேருந்து நிறுத்தம் அருகில் பள்ளம்", "பேருந்து நிறுத்தம் அருகில் பெரிய பள்ளம் உள்ளது.", 13.0831, 80.2711, "Ward 14", "major_junction", "HIGH", "Road damage and potholes", "Roads", "ASSIGNED", "CON-01", 1, "/uploads/demo/road_03.jpg"),
        ("CS-1004", "मुख्य सड़क पर गहरा गड्ढा", "स्कूल के पास सड़क टूटी हुई है और गड्ढे हैं।", 13.0832, 80.2709, "Ward 14", "major_junction", "HIGH", "Road damage and potholes", "Roads", "IN_PROGRESS", "CON-01", 1, "/uploads/demo/road_04.jpg"),
        ("CS-1005", "Flooded street + suspected electrical leakage", "Flooded street with suspected electrical leakage near transformer pole.", 13.0865, 80.2742, "Ward 12", "school_zone", "CRITICAL", "Electricity and streetlights", "Electrical + Safety", "MANUAL_REVIEW", "CON-03", 2, "/uploads/demo/elec_01.jpg"),
        ("CS-1006", "சாக்கடை நீர் தேக்கம் (Tamil Drainage)", "எங்க தெருவில் சாக்கடை நீர் தேங்கி இருக்கு.", 13.0842, 80.2681, "Ward 14", "urban_street", "HIGH", "Drainage and sewage", "Sanitation", "DISPUTED", "CON-02", 2, "/uploads/demo/drain_01.jpg"),
        ("CS-1007", "Blocked stormwater drain", "Stormwater drain clogged and foul smell spreading across 4th Lane.", 13.0845, 80.2684, "Ward 14", "urban_street", "HIGH", "Drainage and sewage", "Sanitation", "IN_PROGRESS", "CON-02", 2, "/uploads/demo/drain_02.jpg"),
        ("CS-1008", "Overflowing garbage bin", "Uncollected garbage pile overflowing on 3rd cross street.", 13.0792, 80.2655, "Ward 11", "urban_street", "MEDIUM", "Garbage and sanitation", "Sanitation", "CITIZEN_VERIFIED", "CON-02", 0, "/uploads/demo/garbage_01.jpg"),
        ("CS-1009", "குப்பை தொட்டி நிரம்பி சிதறுகிறது", "குப்பை தொட்டி நிரம்பி தெருவில் குப்பை சிதறி கிடக்கிறது.", 13.0794, 80.2658, "Ward 11", "urban_street", "MEDIUM", "Garbage and sanitation", "Sanitation", "ASSIGNED", "CON-02", 0, "/uploads/demo/garbage_02.jpg"),
        ("CS-1010", "Main water pipeline burst", "Major water pipeline leakage near public road junction.", 13.0888, 80.2775, "Ward 15", "major_junction", "HIGH", "Water supply and leakage", "Water Supply", "PENDING_CITIZEN_VERIFICATION", "CON-03", 1, "/uploads/demo/water_01.jpg"),
        ("CS-1011", "குடிநீர் குழாய் உடைப்பு", "குடிநீர் குழாய் உடைந்து சாலையில் தண்ணீர் வீணாகிறது.", 13.0890, 80.2778, "Ward 15", "major_junction", "HIGH", "Water supply and leakage", "Water Supply", "IN_PROGRESS", "CON-03", 1, "/uploads/demo/water_02.jpg"),
        ("CS-1012", "Streetlight failure on Park Avenue", "Three electric lamp posts dead making stretch unsafe at night.", 13.0760, 80.2720, "Ward 10", "urban_street", "MEDIUM", "Electricity and streetlights", "Electrical", "CITIZEN_VERIFIED", "CON-01", 0, "/uploads/demo/elec_02.jpg"),
        ("CS-1013", "தெரு விளக்கு எரியவில்லை", "தெரு விளக்கு எரியாததால் இரவில் நடக்க பயமாக உள்ளது.", 13.0764, 80.2724, "Ward 10", "urban_street", "MEDIUM", "Electricity and streetlights", "Electrical", "SUBMITTED", "CON-01", 0, "/uploads/demo/elec_03.jpg"),
        ("CS-1014", "Road damage near hospital gate", "Broken asphalt edge near hospital emergency gate.", 13.0812, 80.2621, "Ward 13", "hospital_zone", "HIGH", "Road damage and potholes", "Roads", "EVIDENCE_SUBMITTED", "CON-01", 1, "/uploads/demo/road_05.jpg"),
        ("CS-1015", "Public sanitation maintenance", "Public toilet drainage outlet blocked near market.", 13.0851, 80.2640, "Ward 13", "urban_street", "MEDIUM", "Garbage and sanitation", "Sanitation", "IN_PROGRESS", "CON-02", 0, "/uploads/demo/garbage_03.jpg"),
        ("CS-1016", "Recurring pothole Sector 14", "Patched pothole reopened after heavy rain at Sector 14.", 13.0828, 80.2708, "Ward 14", "major_junction", "HIGH", "Road damage and potholes", "Roads", "CITIZEN_VERIFIED", "CON-01", 3, "/uploads/demo/road_06.jpg"),
        ("CS-1017", "Recurring pothole Sector 14 (Prior)", "Same pothole patched two months ago — surface cracked again.", 13.0829, 80.2706, "Ward 14", "major_junction", "HIGH", "Road damage and potholes", "Roads", "CITIZEN_VERIFIED", "CON-01", 2, "/uploads/demo/road_07.jpg"),
        ("CS-1018", "सड़क किनारे कचरे का ढेर", "कूड़ेदान कई दिनों से साफ नहीं हुआ है।", 13.0798, 80.2660, "Ward 11", "urban_street", "MEDIUM", "Garbage and sanitation", "Sanitation", "SUBMITTED", "CON-02", 0, "/uploads/demo/garbage_04.jpg"),
        ("CS-1019", "जल आपूर्ति पाइप रिसाव", "पीने के पानी की पाइपलाइन फट गई है और पानी बह रहा है।", 13.0885, 80.2772, "Ward 15", "urban_street", "HIGH", "Water supply and leakage", "Water Supply", "ASSIGNED", "CON-03", 1, "/uploads/demo/water_03.jpg"),
        ("CS-1020", "स्ट्रीट लाइट बंद है", "स्ट्रीट लाइट खराब है और रात में सड़क पर अंधेरा रहता है।", 13.0768, 80.2728, "Ward 10", "urban_street", "LOW", "Electricity and streetlights", "Electrical", "CITIZEN_VERIFIED", "CON-01", 0, "/uploads/demo/elec_04.jpg"),
        ("CS-1021", "Damaged footpath tiles on 2nd Main", "Broken concrete footpath slabs along pedestrian walkway.", 13.0745, 80.2690, "Ward 10", "urban_street", "LOW", "Public infrastructure", "Public Works", "SUBMITTED", "CON-01", 0, "/uploads/demo/infra_01.jpg"),
        ("CS-1022", "Market lane sewage backflow", "Drainage manhole overflowing near vegetable stalls.", 13.0844, 80.2683, "Ward 14", "urban_street", "HIGH", "Drainage and sewage", "Sanitation", "REOPENED", "CON-02", 2, "/uploads/demo/drain_03.jpg"),
        ("CS-1023", "Valve leak on East Cross", "Continuous clean water seepage from junction valve.", 13.0902, 80.2712, "Ward 15", "urban_street", "MEDIUM", "Water supply and leakage", "Water Supply", "CITIZEN_VERIFIED", "CON-03", 0, "/uploads/demo/water_04.jpg"),
        ("CS-1024", "Waste dumping near park", "Construction debris and household waste dumped by park wall.", 13.0781, 80.2642, "Ward 11", "urban_street", "MEDIUM", "Garbage and sanitation", "Sanitation", "CITIZEN_VERIFIED", "CON-02", 0, "/uploads/demo/garbage_05.jpg"),
        ("CS-1025", "Cracked road near bus bay", "Asphalt rutting causing bus braking skid.", 13.0815, 80.2752, "Ward 12", "major_junction", "HIGH", "Road damage and potholes", "Roads", "IN_PROGRESS", "CON-01", 1, "/uploads/demo/road_08.jpg"),
        ("CS-1026", "Exposed junction box", "Streetlight junction box cover missing near pedestrian crossing.", 13.0858, 80.2740, "Ward 12", "school_zone", "CRITICAL", "Electricity and streetlights", "Electrical", "ASSIGNED", "CON-01", 0, "/uploads/demo/elec_05.jpg"),
        ("CS-1027", "Blocked grate at Subramania St", "Stormwater inlet blocked with plastic waste.", 13.0838, 80.2675, "Ward 14", "urban_street", "MEDIUM", "Drainage and sewage", "Sanitation", "CITIZEN_VERIFIED", "CON-02", 0, "/uploads/demo/drain_04.jpg"),
        ("CS-1028", "Low pressure & pipe leak", "Underground supply pipe leaking into roadside trench.", 13.0895, 80.2768, "Ward 15", "urban_street", "HIGH", "Water supply and leakage", "Water Supply", "MANUAL_REVIEW", "CON-03", 1, "/uploads/demo/water_05.jpg"),
        ("CS-1029", "Damaged bus shelter roof", "Corroded roof panel on commuter bus shelter.", 13.0755, 80.2702, "Ward 10", "urban_street", "LOW", "Public infrastructure", "Public Works", "CITIZEN_VERIFIED", "CON-01", 0, "/uploads/demo/infra_02.jpg"),
        ("CS-1030", "Sanitation bin replacement", "Damaged public dustbin needs replacement.", 13.0802, 80.2671, "Ward 11", "urban_street", "LOW", "Garbage and sanitation", "Sanitation", "CITIZEN_VERIFIED", "CON-02", 0, "/uploads/demo/garbage_06.jpg"),
        ("CS-1031", "Pothole near railway bridge", "Deep asphalt depression at bridge approach.", 13.0870, 80.2692, "Ward 12", "major_junction", "HIGH", "Road damage and potholes", "Roads", "PENDING_CITIZEN_VERIFICATION", "CON-01", 1, "/uploads/demo/road_09.jpg"),
        ("CS-1032", "Waterlogging at 5th Cross", "Standing water after light shower due to blocked culvert.", 13.0840, 80.2686, "Ward 14", "urban_street", "MEDIUM", "Drainage and sewage", "Sanitation", "ASSIGNED", "CON-02", 1, "/uploads/demo/drain_05.jpg"),
    ]

    complaints_docs = []
    master_docs = {}
    evidence_docs = []

    for idx, row in enumerate(raw_cases):
        cid, title, desc, lat, lng, ward, ctx, sev, cat, dept, st, con_id, rec, img_url = row
        created = (now - timedelta(days=max(0, 32 - idx), hours=idx % 12)).isoformat()
        ai = nlp_service.analyze(desc, location_context=ctx, has_photo=True, recurrence_count=rec)
        ai["severity"] = sev
        ai["category"] = cat
        ai["recommended_department"] = dept

        if cid in ("CS-1002", "CS-1003", "CS-1004"):
            mt_id = "MT-WARD14-POTHOLE"
        elif cid in ("CS-1006", "CS-1007", "CS-1022", "CS-1032"):
            mt_id = "MT-WARD14-DRAIN"
        else:
            mt_id = f"MT-{cid}"

        has_after = st in ("PENDING_CITIZEN_VERIFICATION", "CITIZEN_VERIFIED", "DISPUTED", "ESCALATED", "MANUAL_REVIEW", "EVIDENCE_SUBMITTED")
        after_url = "/uploads/demo/after_repaired.jpg" if has_after else None

        doc = {
            "id": cid,
            "master_ticket_id": mt_id,
            "title": title,
            "description": desc,
            "language": ai["language"],
            "category": cat,
            "department": dept,
            "severity": sev,
            "risk_score": ai["risk_score"],
            "model_confidence": ai["model_confidence"],
            "status": st,
            "ward": ward,
            "address": f"{ward} · Demo Civic Zone",
            "location_context": ctx,
            "location": {"type": "Point", "coordinates": [lng, lat]},
            "lat": lat,
            "lng": lng,
            "citizen_id": "USR-CIT-01" if idx % 2 == 0 else "USR-CIT-02",
            "citizen_name": "Demo Citizen (Account 1)" if idx % 2 == 0 else "Demo Citizen (Account 2)",
            "citizen_email": "citizen@civicsense.ai" if idx % 2 == 0 else "resident2@civicsense.ai",
            "officer_id": "USR-OFF-01",
            "contractor_id": con_id,
            "before_image_urls": [img_url],
            "before_image_url": img_url,
            "after_image_url": after_url,
            "ai_analysis": ai,
            "recurrence_count": rec,
            "is_demo": True,
            "created_at": created,
            "updated_at": created,
            "timeline": [
                {"time": created, "actor": "Demo Citizen", "action": f"Submitted ({ai['language']})", "note": title},
                {"time": created, "actor": "CivicSense AI", "action": f"Classified {cat} · Risk {sev}", "note": ai["risk_explanation"]},
            ],
        }
        complaints_docs.append(doc)

        if mt_id not in master_docs:
            master_docs[mt_id] = {
                "id": mt_id,
                "primary_complaint_id": cid,
                "linked_complaint_ids": [cid],
                "title": title,
                "category": cat,
                "department": dept,
                "severity": sev,
                "ward": ward,
                "location": {"type": "Point", "coordinates": [lng, lat]},
                "lat": lat,
                "lng": lng,
                "status": st,
                "is_demo": True,
                "created_at": created,
            }
        else:
            master_docs[mt_id]["linked_complaint_ids"].append(cid)

        if after_url:
            evidence_docs.append({
                "id": f"EV-{cid}",
                "complaint_id": cid,
                "type": "photo",
                "before_image_url": img_url,
                "after_image_url": after_url,
                "cv_verdict": "MANUAL_REVIEW_REQUIRED" if st == "MANUAL_REVIEW" else "LIKELY_RESOLVED",
                "ssim_roi": 0.42 if st == "MANUAL_REVIEW" else 0.31,
                "roi_change_ratio": 0.11 if st == "MANUAL_REVIEW" else 0.28,
                "gps_consistent": True,
                "gps_distance_m": 12.4,
                "submitted_by": "USR-OFF-01",
                "submitted_at": created,
                "is_demo": True,
            })

    db.complaints.insert_many(complaints_docs)
    db.master_tickets.insert_many(list(master_docs.values()))
    if evidence_docs:
        db.evidence_records.insert_many(evidence_docs)

    db.community_verifications.insert_one({
        "id": "CV-CS-1002",
        "complaint_id": "CS-1002",
        "eligible_participants": 18,
        "votes": [
            {"user_id": "USR-CIT-02", "vote": "FIXED", "comment": "Patch looks flush now.", "lat": 13.0831, "lng": 80.2711, "created_at": now.isoformat()},
            {"user_id": "USR-DEMO-03", "vote": "FIXED", "comment": "Cleared for two-wheelers.", "lat": 13.0829, "lng": 80.2708, "created_at": now.isoformat()},
            {"user_id": "USR-DEMO-04", "vote": "NOT_FIXED", "comment": "Edge still holds water.", "lat": 13.0832, "lng": 80.2712, "created_at": now.isoformat()},
        ],
        "conflicting_feedback": True,
        "verification_status": "CONFLICT_FLAGGED_FOR_REVIEW",
        "is_demo": True,
    })

    db.disputes.insert_many([
        {
            "id": "DSP-1006",
            "complaint_id": "CS-1006",
            "citizen_id": "USR-CIT-02",
            "explanation": "Drainage water still overflowing after officer marked repaired.",
            "escalation_level": "SENIOR_WARD_ENGINEER",
            "status": "OPEN_ESCALATION",
            "created_at": (now - timedelta(hours=6)).isoformat(),
            "is_demo": True,
        },
        {
            "id": "DSP-1001",
            "complaint_id": "CS-1001",
            "citizen_id": "USR-CIT-01",
            "explanation": "Third recurrence outside school gate — requires permanent resurfacing.",
            "escalation_level": "MUNICIPAL_COMMISSIONER",
            "status": "ESCALATED",
            "created_at": (now - timedelta(hours=14)).isoformat(),
            "is_demo": True,
        },
    ])

    db.escalations.insert_many([
        {"id": "ESC-1001", "complaint_id": "CS-1001", "level": "LEVEL_2_SENIOR_OFFICER", "reason": "Critical school-zone recurrence (3x)", "status": "ACTIVE", "created_at": now.isoformat(), "is_demo": True},
        {"id": "ESC-1006", "complaint_id": "CS-1006", "level": "LEVEL_2_SENIOR_OFFICER", "reason": "Citizen disputed drainage closure", "status": "ACTIVE", "created_at": now.isoformat(), "is_demo": True},
    ])

    db.notifications.insert_many([
        {"id": "NTF-1", "user_id": "USR-CIT-01", "complaint_id": "CS-1002", "message": "Your complaint #CS-1002 has been marked as resolved. Is the problem actually fixed?", "read": False, "created_at": now.isoformat()},
        {"id": "NTF-2", "user_id": "USR-CIT-02", "complaint_id": "CS-1006", "message": "Dispute recorded on #CS-1006 and escalated to Senior Ward Officer.", "read": False, "created_at": now.isoformat()},
    ])

    db.audit_logs.insert_one({
        "id": "AUD-INIT",
        "actor_id": "SYSTEM",
        "action": "SEED_DEMO_DATA",
        "target_id": "ALL",
        "details": "Seeded 32 DEMO DATA civic complaints with unique category-specific images.",
        "timestamp": now.isoformat(),
    })

    save_snapshot()
