import { describe, it, expect } from "vitest";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generate } from "../bin/naro-gen.ts";
import metadata from "./fixtures/metadata.json" with { type: "json" };

describe("naro-gen", () => {
  it("gen_writes_types_from_fixture_metadata", () => {
    const out = mkdtempSync(join(tmpdir(), "naro-gen-"));
    generate(metadata as never, out);
    const s = readFileSync(join(out, "objects/Shipment.ts"), "utf8");
    expect(s).toContain('export const Shipment = { type: "object", apiName: "Shipment" } as const');
    expect(s).toContain("driverName?: string | null;");
    expect(s).toContain("tonnage: number;");
    const m = readFileSync(join(out, "objects/Mine.ts"), "utf8");
    expect(m).not.toContain("driverName");
    const a = readFileSync(join(out, "actions/resolveAlert.ts"), "utf8");
    expect(a).toContain("target: string;");
    expect(a).toContain("count?: number;");
    expect(readFileSync(join(out, "index.ts"), "utf8")).toContain('export * from "./objects/Shipment.ts";');
    expect(readFileSync(join(out, "metadata.ts"), "utf8")).toContain("expectedSdkVersion");
    expect(existsSync(join(out, "actions/resolveAlert.ts"))).toBe(true);
  });

  it("gen_maps_array_types", () => {
    const out = mkdtempSync(join(tmpdir(), "naro-gen-"));
    generate({ ontology: "t", objectTypes: [{ apiName: "R", properties: { factors: { type: "string[]" }, ids: { type: "integer[]", nullable: true } } }], actionTypes: [] }, out);
    const s = readFileSync(join(out, "objects/R.ts"), "utf8");
    expect(s).toContain("factors: string[];");
    expect(s).toContain("ids?: number[] | null;");
  });
});
