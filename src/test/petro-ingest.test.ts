import { describe, expect, it } from "vitest";
import { cleanRows, plateKey, safeEqual } from "@/lib/petro/ingest";
import { petroLoginWarning } from "@/components/darb/PetroLoginAlert";

const at = "2026-11-29T06:00:00.000Z";

describe("PetroApp extension push", () => {
  it("accepts only the exact shared secret", () => {
    expect(safeEqual("abc123", "abc123")).toBe(true);
    expect(safeEqual("abc124", "abc123")).toBe(false);
    expect(safeEqual("", "")).toBe(false);
  });

  it("keeps only known columns, coerces numbers and drops rows without their key", () => {
    const rows = cleanRows("fuel_bills", [
      { id: "15", liters: "3,787.620", cost_inc_vat: 120, hacker: "x", raw: { a: 1 } },
      { liters: 10 },
    ], at);
    expect(rows).toEqual([{ id: 15, liters: 3787.62, cost_inc_vat: 120, raw: { a: 1 }, synced_at: at }]);
  });

  it("needs both month and vehicle for the odometer report", () => {
    expect(cleanRows("odometer", [{ month: "2026-11", vehicle_id: 7 }, { month: "2026-11" }], at)).toHaveLength(1);
  });

  it("stores balances as one dated row", () => {
    expect(cleanRows("balances", { total_balance: "1,000" }, at)).toEqual([{ total_balance: 1000, captured_at: at }]);
  });

  it("ignores unknown data keys", () => {
    expect(cleanRows("secrets", [{ id: 1 }], at)).toEqual([]);
  });

  it("builds the plate key used to match Darb vehicles", () => {
    expect(plateKey("7064 - bhd")).toBe("7064BHD");
  });

  it("warns only when the PetroApp login ends within two days", () => {
    const now = Date.parse(at);
    expect(petroLoginWarning(new Date(now + 3 * 86400000).toISOString(), now)).toBeNull();
    expect(petroLoginWarning(new Date(now + 86400000).toISOString(), now)).toBe(86400000);
    expect(petroLoginWarning(new Date(now - 1000).toISOString(), now)).toBeLessThan(0);
    expect(petroLoginWarning(null, now)).toBeNull();
  });
});

import { arPlateKey } from "@/lib/petro/ingest";
describe("arPlateKey links Darb and PetroApp plates", () => {
  it("matches Latin/Arabic-Indic digits and hamza forms", () => {
    expect(arPlateKey("4208 - أ ط م")).toBe(arPlateKey("٤ ٢ ٠ ٨ - ا ط م"));
    expect(arPlateKey("4208 - أ ط م")).not.toBe(arPlateKey("٤ ٢ ٠ ٧ - ا ط م"));
  });
});
