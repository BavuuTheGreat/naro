import type { Pt } from "@/lib/geo";

export type NodeKind = "hub" | "city" | "mine" | "border";
export interface NetNode { id: string; name: string; kind: NodeKind; at: Pt; label?: boolean; off?: Pt }

// [lng, lat]. Approximate, for an illustrative network visual only. Border posts are snapped to the outline at render time.
export const NODES: NetNode[] = [
  { id: "ub", name: "Ulaanbaatar", kind: "hub", at: [106.92, 47.92], label: true },
  { id: "darkhan", name: "Darkhan", kind: "city", at: [105.92, 49.49] },
  { id: "erdenet", name: "Erdenet", kind: "city", at: [104.08, 49.03], label: true, off: [-20, -14] },
  { id: "choibalsan", name: "Choibalsan", kind: "city", at: [114.53, 48.07] },
  { id: "khovd", name: "Khovd", kind: "city", at: [91.64, 48.01], label: true, off: [-18, 18] },
  { id: "ulgii", name: "Ölgii", kind: "city", at: [89.96, 48.97] },
  { id: "moron", name: "Mörön", kind: "city", at: [100.16, 49.64] },
  { id: "sainshand", name: "Sainshand", kind: "city", at: [110.12, 44.89] },
  { id: "dalanzadgad", name: "Dalanzadgad", kind: "city", at: [104.42, 43.57] },
  { id: "ulaangom", name: "Ulaangom", kind: "city", at: [92.07, 49.98] },
  { id: "arvaikheer", name: "Arvaikheer", kind: "city", at: [102.78, 46.26] },
  { id: "altai", name: "Altai", kind: "city", at: [96.26, 46.37] },
  { id: "bayankhongor", name: "Bayankhongor", kind: "city", at: [100.72, 46.19] },
  { id: "baruun", name: "Baruun-Urt", kind: "city", at: [113.28, 46.68] },
  { id: "tsetserleg", name: "Tsetserleg", kind: "city", at: [101.45, 47.47] },
  { id: "tosontsengel", name: "Tosontsengel", kind: "city", at: [98.27, 48.75] },
  { id: "ondorkhaan", name: "Öndörkhaan", kind: "city", at: [110.65, 47.32] },
  { id: "tt", name: "Tavan Tolgoi", kind: "mine", at: [105.5, 43.65], label: true, off: [-22, -16] },
  { id: "ot", name: "Oyu Tolgoi", kind: "mine", at: [106.87, 43.0] },
  { id: "ns", name: "Nariin Sukhait", kind: "mine", at: [101.4, 43.05] },
  { id: "baganuur", name: "Baganuur", kind: "mine", at: [108.37, 47.75] },
  { id: "erdenetmine", name: "Erdenet mine", kind: "mine", at: [104.2, 49.1] },
  { id: "shivee", name: "Shivee Ovoo", kind: "mine", at: [108.9, 46.0] },
  { id: "zamyn", name: "Zamyn-Uud", kind: "border", at: [111.9, 43.72], label: true, off: [18, 20] },
  { id: "gashuun", name: "Gashuunsukhait", kind: "border", at: [101.1, 42.72], label: true, off: [-16, 18] },
  { id: "altanbulag", name: "Altanbulag", kind: "border", at: [106.5, 50.31], label: true },
  { id: "tsagaannuur", name: "Tsagaannuur", kind: "border", at: [90.8, 50.5] },
  { id: "bichigt", name: "Bichigt", kind: "border", at: [118.5, 47.0] },
  { id: "ereentsav", name: "Ereentsav", kind: "border", at: [115.6, 49.9] },
];

export const LINKS: [string, string][] = [
  // regional spokes into the hub
  ["ub", "darkhan"], ["ub", "erdenet"], ["ub", "choibalsan"], ["ub", "sainshand"], ["ub", "arvaikheer"], ["ub", "ondorkhaan"], ["ub", "baruun"], ["ub", "tsetserleg"], ["ub", "baganuur"],
  ["erdenet", "moron"], ["moron", "ulaangom"], ["ulaangom", "ulgii"], ["ulgii", "khovd"], ["khovd", "altai"], ["altai", "bayankhongor"], ["bayankhongor", "arvaikheer"], ["moron", "tosontsengel"], ["tosontsengel", "altai"],
  ["arvaikheer", "dalanzadgad"], ["dalanzadgad", "tt"], ["dalanzadgad", "ot"],
  // export corridors
  ["tt", "gashuun"], ["ns", "gashuun"], ["tt", "sainshand"], ["sainshand", "zamyn"], ["ot", "gashuun"],
  ["darkhan", "altanbulag"], ["erdenetmine", "erdenet"], ["shivee", "sainshand"], ["choibalsan", "bichigt"], ["choibalsan", "ereentsav"], ["ulgii", "tsagaannuur"],
];

/** Links that carry export freight: drawn in the accent colour with a travelling pulse. */
export const FREIGHT = new Set(["tt|gashuun", "ns|gashuun", "tt|sainshand", "sainshand|zamyn", "ot|gashuun", "darkhan|altanbulag", "shivee|sainshand"]);
