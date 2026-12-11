import type { CaseFile, Entity, EntityKind, Link, Rel } from "./types";

/** All people, plates and numbers below are fictional. */
const D = 86_400_000;
const BASE = Date.UTC(2026, 10, 20, 12, 0);
const e = (id: string, kind: EntityKind, label: string, props: Record<string, string> = {}, secret?: string): Entity => ({ id, kind, label, props, secret });
const person = (id: string, name: string, nid: string, props: Record<string, string> = {}) => e(id, "person", name, { "National ID": nid, ...props }, name);
const phone = (id: string, num: string, props: Record<string, string> = {}) => e(id, "phone", num, props, num);
const l = (source: string, rel: Rel, target: string): Link => ({ source, rel, target });
const at = (days: number, h: number, m = 0) => BASE + days * D + (h - 12) * 3_600_000 + m * 60_000;

export const CASES: CaseFile[] = [
  {
    id: "CASE-2041", title: "Warehouse burglary series, East market", district: "Bayanzurkh", opened: "2026-11-20",
    entities: [
      person("p1", "Bat-Erdene Ganbold", "УК90112233", { Role: "Person of interest" }),
      person("p2", "Sarnai Dorj", "ЧБ88070455", { Role: "Associate" }),
      person("p3", "Tulga Munkh-Orgil", "РЖ91032210", { Role: "Associate" }),
      person("p4", "Enkhjin Battulga", "УА87119007", { Role: "Registered keeper" }),
      e("v1", "vehicle", "4821 УБА", { Make: "Toyota Prius, grey", Source: "Registry" }),
      e("v2", "vehicle", "7710 УНХ", { Make: "Hyundai Porter, white", Source: "Camera sighting" }),
      phone("ph1", "+976 8800 0421", { Carrier: "Network A" }),
      phone("ph2", "+976 9911 6073", { Carrier: "Network B" }),
      phone("ph3", "+976 9505 2230", { Carrier: "Network B" }),
      e("l1", "location", "Warehouse row 7", { District: "Bayanzurkh", Kind: "Commercial" }),
      e("l2", "location", "Ger plot 14, 26th khoroo", { District: "Bayanzurkh", Kind: "Residential" }),
      e("l3", "location", "Parking lot Zuun 4", { District: "Sukhbaatar", Kind: "Public" }),
      e("l4", "location", "Fuel station, Airport rd", { District: "Bayanzurkh", Kind: "Commercial" }),
      e("ev1", "event", "Burglary INC-3988", { Date: "Nov 21", Loss: "Electronics, est. 14M MNT" }),
      e("ev2", "event", "Burglary INC-4031", { Date: "Nov 28", Loss: "Tools, est. 6M MNT" }),
      e("ev3", "event", "Burglary INC-4077", { Date: "Dec 5", Loss: "Copper cable" }),
    ],
    links: [
      l("p1", "owns", "ph1"), l("p2", "owns", "ph2"), l("p3", "owns", "ph3"), l("p4", "owns", "v1"), l("p1", "drives", "v1"), l("p3", "drives", "v2"),
      l("ph1", "called", "ph2"), l("ph2", "called", "ph3"), l("ph1", "called", "ph3"), l("p1", "lives_at", "l2"), l("p2", "associated", "p1"), l("p3", "associated", "p1"),
      l("v1", "seen_at", "l1"), l("v2", "seen_at", "l1"), l("v1", "seen_at", "l3"), l("v2", "seen_at", "l4"), l("p3", "lives_at", "l2"),
      l("ev1", "involved_in", "l1"), l("ev2", "involved_in", "l1"), l("ev3", "involved_in", "l1"), l("v1", "involved_in", "ev1"), l("v2", "involved_in", "ev2"), l("v2", "involved_in", "ev3"), l("ph3", "seen_at", "l1"),
    ],
    events: [
      { t: at(0, 23, 10), text: "Burglary INC-3988 reported", entities: ["ev1", "l1"] },
      { t: at(0, 22, 40), text: "Prius seen at Warehouse row 7", entities: ["v1", "l1"] },
      { t: at(1, 9, 5), text: "Phones ph1 and ph3 in contact", entities: ["ph1", "ph3"] },
      { t: at(8, 1, 20), text: "Burglary INC-4031 reported", entities: ["ev2", "l1"] },
      { t: at(8, 0, 45), text: "White van seen at Warehouse row 7", entities: ["v2", "l1"] },
      { t: at(11, 14, 0), text: "Van refuelled at Airport rd", entities: ["v2", "l4"] },
      { t: at(15, 2, 30), text: "Burglary INC-4077 reported", entities: ["ev3", "l1"] },
      { t: at(15, 2, 5), text: "Van seen at Warehouse row 7", entities: ["v2", "l1"] },
      { t: at(16, 18, 30), text: "Prius seen at Parking lot Zuun 4", entities: ["v1", "l3"] },
    ],
  },
  {
    id: "CASE-2057", title: "Stolen vehicle ring, southern corridor", district: "Khan-Uul", opened: "2026-11-27",
    entities: [
      person("p1", "Ganzorig Tseveen", "ТЭ85050918", { Role: "Person of interest" }),
      person("p2", "Oyunaa Bayar", "ГА92121402", { Role: "Associate" }),
      person("p3", "Munkhbat Lkhagva", "ШБ89090771", { Role: "Associate" }),
      e("v1", "vehicle", "2203 УБЭ", { Make: "Toyota Land Cruiser, black", Source: "Stolen, Nov 24" }),
      e("v2", "vehicle", "5519 УБК", { Make: "Lexus RX, silver", Source: "Stolen, Nov 29" }),
      e("v3", "vehicle", "3380 УНМ", { Make: "Nissan Note, blue", Source: "Camera sighting" }),
      phone("ph1", "+976 8811 3392"), phone("ph2", "+976 9912 0058"),
      e("l1", "location", "Garage, 3rd micro-district", { District: "Khan-Uul", Kind: "Commercial" }),
      e("l2", "location", "Zaisan overlook lot", { District: "Khan-Uul", Kind: "Public" }),
      e("l3", "location", "South ring checkpoint", { District: "Khan-Uul", Kind: "Road" }),
      e("ev1", "event", "Theft INC-3950", { Date: "Nov 24" }), e("ev2", "event", "Theft INC-4012", { Date: "Nov 29" }),
    ],
    links: [
      l("p1", "owns", "ph1"), l("p2", "owns", "ph2"), l("ph1", "called", "ph2"), l("p3", "associated", "p1"), l("p2", "associated", "p1"),
      l("p1", "drives", "v3"), l("p3", "drives", "v3"), l("v1", "seen_at", "l1"), l("v2", "seen_at", "l1"), l("v3", "seen_at", "l1"), l("v3", "seen_at", "l3"), l("v1", "seen_at", "l2"),
      l("v1", "involved_in", "ev1"), l("v2", "involved_in", "ev2"), l("p3", "lives_at", "l1"), l("ph2", "seen_at", "l2"),
    ],
    events: [
      { t: at(0, 3, 15), text: "Land Cruiser reported stolen", entities: ["v1", "ev1"] },
      { t: at(0, 6, 40), text: "Land Cruiser seen at Zaisan overlook lot", entities: ["v1", "l2"] },
      { t: at(0, 8, 0), text: "Land Cruiser enters Garage, 3rd micro-district", entities: ["v1", "l1"] },
      { t: at(5, 1, 50), text: "Lexus reported stolen", entities: ["v2", "ev2"] },
      { t: at(5, 4, 20), text: "Lexus enters Garage, 3rd micro-district", entities: ["v2", "l1"] },
      { t: at(6, 11, 0), text: "Blue Nissan passes South ring checkpoint", entities: ["v3", "l3"] },
    ],
  },
  {
    id: "CASE-2063", title: "Market pickpocket series, central", district: "Sukhbaatar", opened: "2026-12-02",
    entities: [
      person("p1", "Dolgor Enkh-Amgalan", "ЛО93060344", { Role: "Person of interest" }),
      person("p2", "Zolboo Narantsetseg", "ДЭ94010512", { Role: "Associate" }),
      phone("ph1", "+976 8855 1204"),
      e("l1", "location", "Central market gate B", { District: "Sukhbaatar", Kind: "Public" }),
      e("l2", "location", "Bus terminal east", { District: "Sukhbaatar", Kind: "Transit" }),
      e("l3", "location", "Underpass, Peace Ave", { District: "Sukhbaatar", Kind: "Public" }),
      e("ev1", "event", "Theft INC-4040", { Date: "Dec 2" }), e("ev2", "event", "Theft INC-4066", { Date: "Dec 4" }), e("ev3", "event", "Theft INC-4090", { Date: "Dec 8" }),
    ],
    links: [
      l("p1", "owns", "ph1"), l("p2", "associated", "p1"), l("p1", "seen_at", "l1"), l("p2", "seen_at", "l1"), l("p1", "seen_at", "l2"), l("p2", "seen_at", "l3"),
      l("ev1", "involved_in", "l1"), l("ev2", "involved_in", "l2"), l("ev3", "involved_in", "l1"), l("ph1", "seen_at", "l3"),
    ],
    events: [
      { t: at(0, 13, 5), text: "Theft INC-4040 at gate B", entities: ["ev1", "l1"] },
      { t: at(2, 17, 40), text: "Theft INC-4066 at Bus terminal east", entities: ["ev2", "l2"] },
      { t: at(6, 12, 25), text: "Theft INC-4090 at gate B", entities: ["ev3", "l1"] },
      { t: at(6, 12, 50), text: "Phone ph1 pings near the underpass", entities: ["ph1", "l3"] },
    ],
  },
];

export const findCase = (id: string) => CASES.find((c) => c.id === id.trim().toUpperCase());
