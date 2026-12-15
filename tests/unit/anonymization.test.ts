import { describe, expect, it } from "vitest";
import {
  anonymizeDemographicCells,
  formatDemographicCellValue,
  maskSmallCount,
  MIN_ANONYMIZATION_GROUP,
  scopeDemographicCellsForRole,
} from "@/lib/security/anonymization";
import type { Checkin, UserRole } from "@/types/domain";

function buildCheckins(
  ageGroup: Checkin["ageGroup"],
  gender: Checkin["gender"],
  count: number,
): Array<Pick<Checkin, "ageGroup" | "gender">> {
  return Array.from({ length: count }, () => ({ ageGroup, gender }));
}

describe("anonymisation démographique (seuil < 5)", () => {
  it("supprime strictement tout sous-groupe inférieur à 5 personnes", () => {
    expect(MIN_ANONYMIZATION_GROUP).toBe(5);

    for (const count of [0, 1, 2, 3, 4]) {
      const masked = maskSmallCount(count);
      expect(masked.isSuppressed).toBe(true);
      expect(masked.safeCount).toBeNull();
    }

    for (const count of [5, 6, 12, 40]) {
      const visible = maskSmallCount(count);
      expect(visible.isSuppressed).toBe(false);
      expect(visible.safeCount).toBe(count);
    }
  });

  it("agrège les check-ins et masque uniquement les cellules < 5", () => {
    const checkins = [
      ...buildCheckins("15_24", "female", 12),
      ...buildCheckins("25_30", "male", 5),
      ...buildCheckins("under_15", "female", 4),
      ...buildCheckins("over_30", "non_binary", 1),
    ];

    const cells = anonymizeDemographicCells(checkins);
    expect(cells).toHaveLength(4);

    const under15 = cells.find((c) => c.ageGroup === "under_15" && c.gender === "female");
    expect(under15).toMatchObject({ isSuppressed: true, safeCount: null, rawCount: 4 });
    expect(formatDemographicCellValue(under15!)).toContain("< 5");

    const over30 = cells.find((c) => c.ageGroup === "over_30" && c.gender === "non_binary");
    expect(over30).toMatchObject({ isSuppressed: true, safeCount: null, rawCount: 1 });

    const exactFive = cells.find((c) => c.ageGroup === "25_30" && c.gender === "male");
    expect(exactFive).toMatchObject({ isSuppressed: false, safeCount: 5, rawCount: 5 });
    expect(formatDemographicCellValue(exactFive!)).toBe("5");

    const twelve = cells.find((c) => c.ageGroup === "15_24" && c.gender === "female");
    expect(twelve).toMatchObject({ isSuppressed: false, safeCount: 12, rawCount: 12 });
  });

  it("ne divulgue jamais rawCount des cellules < 5 aux profils public, member ou direction", () => {
    const rawCells = anonymizeDemographicCells([
      ...buildCheckins("under_15", "female", 3),
      ...buildCheckins("15_24", "male", 8),
    ]);

    const restrictedRoles: UserRole[] = ["public", "member", "direction"];
    for (const role of restrictedRoles) {
      const scoped = scopeDemographicCellsForRole(rawCells, role);
      const suppressed = scoped.find((c) => c.ageGroup === "under_15");
      expect(suppressed).toBeDefined();
      expect(suppressed?.isSuppressed).toBe(true);
      expect(suppressed?.safeCount).toBeNull();
      expect(suppressed?.rawCount).toBe(0);

      const visible = scoped.find((c) => c.ageGroup === "15_24");
      expect(visible).toMatchObject({
        isSuppressed: false,
        safeCount: 8,
        rawCount: 8,
      });
    }

    const adminScoped = scopeDemographicCellsForRole(rawCells, "admin");
    const adminSuppressed = adminScoped.find((c) => c.ageGroup === "under_15");
    expect(adminSuppressed?.isSuppressed).toBe(true);
    expect(adminSuppressed?.safeCount).toBeNull();
    expect(adminSuppressed?.rawCount).toBe(3);
  });
});
