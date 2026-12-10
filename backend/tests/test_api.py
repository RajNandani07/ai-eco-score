from tests.conftest import raw_payload


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_config_lists_all_indicators(client):
    data = client.get("/api/config").json()
    assert len(data["indicators"]) == 8
    assert abs(sum(i["weight"] for i in data["indicators"]) - 1.0) < 1e-9


def test_quick_score_matches_readme_example(client):
    body = {
        "electricity_score": 80, "renewable_energy_score": 60, "water_score": 70,
        "waste_score": 50, "recycling_score": 90, "carbon_score": 75,
        "paper_score": 65, "green_cover_score": 85,
    }
    r = client.post("/api/score", json=body)
    assert r.status_code == 200
    data = r.json()
    # .15*80 + .15*60 + .15*70 + .10*50 + .15*90 + .15*75 + .05*65 + .10*85 = 73.0
    assert data["eco_score"] == 73.0
    assert data["category"] == "Good"
    assert data["saved"] is False


def test_quick_score_rejects_out_of_range(client):
    body = {k: 50 for k in [
        "electricity_score", "renewable_energy_score", "water_score", "waste_score",
        "recycling_score", "paper_score", "green_cover_score", "carbon_score"]}
    body["water_score"] = 101
    assert client.post("/api/score", json=body).status_code == 422


def test_assess_returns_full_result_and_saves(client):
    r = client.post("/api/assess", json=raw_payload())
    assert r.status_code == 200
    data = r.json()
    assert 0 <= data["eco_score"] <= 100
    assert data["saved"] is True and data["id"] is not None
    assert len(data["indicators"]) == 8
    assert data["carbon_estimated"] is True
    assert data["scoring_method"] == "xgboost-v1-synthetic"
    assert all(i["contribution"] is None for i in data["indicators"])
    loaded = client.get(f"/api/assessments/{data['id']}")
    assert loaded.status_code == 200
    assert loaded.json()["eco_score"] == data["eco_score"]
    assert loaded.json()["scoring_method"] == data["scoring_method"]
    assert loaded.json()["indicators"] == data["indicators"]


def test_demo_session_protects_assessments(client):
    client.post("/api/auth/logout")
    assert client.get("/api/institutions").status_code == 401
    assert client.post("/api/auth/demo-login", json={"username": "demo@ecoscore.local", "password": "wrong"}).status_code == 401
    assert client.get("/api/assessments/999").status_code == 401
    assert client.post("/api/auth/demo-login", json={"username": "demo@ecoscore.local", "password": "demo123"}).status_code == 200
    assert client.get("/api/assessments/999").status_code == 404


def test_invalid_session_cookie_is_rejected(client):
    client.cookies.set("eco_session", "%%%%.bad")
    assert client.get("/api/institutions").status_code == 401


def test_assess_save_false_does_not_store(client):
    client.post("/api/assess", json=raw_payload(save=False))
    assert client.get("/api/institutions").json() == []


def test_same_period_is_upserted(client):
    client.post("/api/assess", json=raw_payload())
    client.post("/api/assess", json=raw_payload(electricity_kwh=10000, renewable_kwh=2000))
    hist = client.get("/api/history", params={"institution": "Test College"}).json()
    assert len(hist["records"]) == 1


def test_history_and_forecast(client):
    for month in ("2026-01", "2026-02", "2026-03", "2026-04"):
        client.post("/api/assess", json=raw_payload(period=month))
    hist = client.get("/api/history", params={"institution": "Test College"}).json()
    assert [r["period"] for r in hist["records"]] == ["2026-01", "2026-02", "2026-03", "2026-04"]
    assert hist["forecast"]["projected"][0]["period"] == "2026-05"


def test_csv_upload_saves_assessments_for_history(client):
    csv_data = (
        "institution,period,occupants,electricity_kwh,renewable_kwh,water_kl,"
        "waste_kg,recycled_kg,paper_reams,green_cover_pct,carbon_tco2e\n"
        "Test College,2026-01,1000,20000,5000,2400,3000,1500,100,20,\n"
        "Test College,2026-02,1000,19000,6000,2300,2900,1600,95,21,\n"
        "Test College,2026-03,1000,18000,7000,2200,2800,1700,90,22,\n"
    )
    response = client.post(
        "/api/assessments/upload",
        content=csv_data,
        headers={"Content-Type": "text/csv"},
    )

    assert response.status_code == 200
    assert response.json() == {"imported": 3, "institutions": ["Test College"]}
    history = client.get("/api/history", params={"institution": "Test College"}).json()
    assert [record["period"] for record in history["records"]] == [
        "2026-01",
        "2026-02",
        "2026-03",
    ]
    assert history["forecast"] is not None
    from app.ml_scoring import campus_features, predict_eco_score
    from app.schemas import RawAssessment
    from app.scoring import derive_metrics

    first_raw = RawAssessment(**raw_payload())
    expected = predict_eco_score(campus_features(first_raw, derive_metrics(first_raw)[0]))
    assert history["records"][0]["eco_score"] == expected
    saved = client.get(f"/api/assessments/{history['records'][0]['id']}").json()
    assert saved["scoring_method"] == "xgboost-v1-synthetic"


def test_csv_upload_rejects_invalid_rows_without_saving(client):
    csv_data = (
        "institution,period,occupants,electricity_kwh,renewable_kwh,water_kl,"
        "waste_kg,recycled_kg,paper_reams,green_cover_pct\n"
        "Test College,2026-01,1000,20000,5000,2400,3000,1500,100,20\n"
        "Test College,2026-02,1000,20000,25000,2400,3000,1500,100,20\n"
    )
    response = client.post(
        "/api/assessments/upload",
        content=csv_data,
        headers={"Content-Type": "text/csv"},
    )

    assert response.status_code == 422
    assert response.json()["detail"]["message"] == "Invalid data in CSV row 3."
    assert client.get("/api/institutions").json() == []


def test_csv_upload_rejects_missing_columns(client):
    response = client.post(
        "/api/assessments/upload",
        content="institution,period\nTest College,2026-01\n",
        headers={"Content-Type": "text/csv"},
    )

    assert response.status_code == 422
    assert "Missing required columns" in response.json()["detail"]


def test_anomaly_flagged_after_enough_history(client):
    for i in range(1, 9):
        client.post("/api/assess", json=raw_payload(
            period=f"2026-{i:02d}", electricity_kwh=20000 + i * 100))
    r = client.post("/api/assess", json=raw_payload(period="2026-09", electricity_kwh=60000))
    flagged = [a["indicator"] for a in r.json()["anomalies"]]
    assert "electricity" in flagged


def test_delete_history(client):
    rid = client.post("/api/assess", json=raw_payload()).json()["id"]
    assert client.delete(f"/api/history/{rid}").status_code == 204
    assert client.delete(f"/api/history/{rid}").status_code == 404


def test_validation_errors(client):
    bad_cases = [
        raw_payload(period="2026-13"),
        raw_payload(period="Jan 2026"),
        raw_payload(occupants=0),
        raw_payload(institution="   "),
        raw_payload(renewable_kwh=999999),          # exceeds total electricity
        raw_payload(recycled_kg=999999),            # exceeds total waste
        raw_payload(green_cover_pct=120),
        raw_payload(weights={"nonsense": 1}),
        raw_payload(weights={"electricity": -1}),
    ]
    for payload in bad_cases:
        assert client.post("/api/assess", json=payload).status_code == 422, payload


def test_history_requires_institution(client):
    assert client.get("/api/history").status_code == 422
