"""Load the Ovoo ontology and purpose catalog from YAML."""
from dataclasses import dataclass, field
from pathlib import Path

import yaml


@dataclass(frozen=True)
class Purpose:
    id: str
    sensitive: bool
    label_en: str
    label_mn: str


@dataclass(frozen=True)
class Property:
    api_name: str
    column: str
    type: str
    nullable: bool = False
    personal: bool = False
    reveal_purposes: list[str] = field(default_factory=list)
    enum: list[str] | None = None


@dataclass(frozen=True)
class ObjectType:
    api_name: str
    display_name: dict[str, str]
    primary_key: str
    backing_dataset: str
    allowed_purposes: list[str]
    properties: dict[str, Property]


@dataclass(frozen=True)
class LinkType:
    from_type: str
    to_type: str
    from_property: str
    to_property: str
    many: bool = False
    when: dict[str, str] | None = None


@dataclass(frozen=True)
class Ontology:
    object_types: dict[str, ObjectType]
    link_types: list[LinkType]
    action_types: list[dict]


def load_purposes(path: Path) -> dict[str, Purpose]:
    raw = yaml.safe_load(Path(path).read_text(encoding="utf-8"))
    return {p["id"]: Purpose(**p) for p in raw["purposes"]}


def load_ontology(path: Path) -> Ontology:
    raw = yaml.safe_load(Path(path).read_text(encoding="utf-8"))
    types = {}
    for t in raw["objectTypes"]:
        props = {
            n: Property(
                api_name=n, column=p["column"], type=p["type"],
                nullable=p.get("nullable", False), personal=p.get("personal", False),
                reveal_purposes=p.get("revealPurposes", []), enum=p.get("enum"),
            )
            for n, p in t["properties"].items()
        }
        types[t["apiName"]] = ObjectType(
            t["apiName"], t["displayName"], t["primaryKey"], t["backingDataset"],
            t["allowedPurposes"], props,
        )
    links = [LinkType(l["from"], l["to"], l["fromProperty"], l["toProperty"], l.get("many", False), l.get("when")) for l in raw["linkTypes"]]
    return Ontology(types, links, raw.get("actionTypes", []))
