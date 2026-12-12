from pathlib import Path

from naro_data.ontology import load_ontology, load_purposes

ROOT = Path(__file__).resolve().parents[2] / "ontology"
ont = load_ontology(ROOT / "ovoo.yaml")
purposes = load_purposes(ROOT / "purposes.yaml")

TYPES = {
    "Site", "Zone", "Equipment", "SensorReading", "Shift", "Contractor", "Worker",
    "ShiftAssignment", "Incident", "GroundEvent", "NearMiss", "ConsentRecord",
    "SafetyRisk", "Recommendation",
}
PERSONAL = {
    ("Worker", "fullName"), ("Worker", "registerNumber"), ("Worker", "phone"),
    ("ShiftAssignment", "hoursWorked"), ("NearMiss", "reporterWorkerId"),
    ("Incident", "workers"),
}


def test_all_types_present():
    assert set(ont.object_types) == TYPES and len(ont.object_types) == 14


def test_purpose_catalog():
    assert {p.id: p.sensitive for p in purposes.values()} == {
        "mine_safety": False, "operations": False,
        "environmental_compliance": False, "incident_investigation": True,
    }
    assert all(p.label_en and p.label_mn for p in purposes.values())


def test_no_risk_scope_worker():
    prop = ont.object_types["SafetyRisk"].properties["scopeType"]
    assert prop.enum == ["Equipment", "Zone", "Shift"]


def test_personal_fields_exact():
    got = {(t.api_name, p.api_name) for t in ont.object_types.values()
           for p in t.properties.values() if p.personal}
    assert got == PERSONAL


def test_every_allowed_purpose_in_catalog():
    for t in ont.object_types.values():
        assert t.allowed_purposes and set(t.allowed_purposes) <= set(purposes)


def test_reveal_purposes_subset_of_allowed():
    for t in ont.object_types.values():
        for p in t.properties.values():
            assert set(p.reveal_purposes) <= set(t.allowed_purposes), (t.api_name, p.api_name)
            assert bool(p.reveal_purposes) == p.personal


def test_primary_keys_and_links_resolve():
    for t in ont.object_types.values():
        assert t.primary_key in t.properties
    for l in ont.link_types:
        assert l.from_type in TYPES and l.to_type in TYPES


TYPE_SET = {"string", "integer", "long", "double", "boolean", "timestamp", "date", "string[]"}
RESERVED = {"end", "start", "user", "order", "group", "select", "from", "to", "table", "check", "default", "primary"}


def test_link_properties_exist():
    for l in ont.link_types:
        assert l.from_property in ont.object_types[l.from_type].properties, l
        assert l.to_property in ont.object_types[l.to_type].properties, l
        if l.when:
            (k, v), = l.when.items()
            assert k in ont.object_types[l.from_type].properties
            assert v in ont.object_types[l.from_type].properties[k].enum
        assert l.many == (ont.object_types[l.from_type].properties[l.from_property].type == "string[]")


def test_risk_links_have_discriminator():
    risk = [l for l in ont.link_types if l.from_type == "SafetyRisk"]
    assert {l.to_type: l.when for l in risk} == {
        t: {"scopeType": t} for t in ("Equipment", "Zone", "Shift")}


def test_required_links_present():
    pairs = {(l.from_type, l.to_type) for l in ont.link_types}
    assert {("SensorReading", "Zone"), ("Worker", "Site"), ("Worker", "Contractor"),
            ("Contractor", "Site"), ("Incident", "Contractor"), ("NearMiss", "Contractor")} <= pairs


def test_types_keys_and_names():
    for t in ont.object_types.values():
        assert not t.properties[t.primary_key].nullable
        for p in t.properties.values():
            assert p.type in TYPE_SET
            assert p.column not in RESERVED and p.api_name not in RESERVED, (t.api_name, p.api_name)
