import type {
  AgeGroup,
  Checkin,
  DemographicCell,
  Gender,
  UserRole,
} from "@/types/domain";

export const MIN_ANONYMIZATION_GROUP = 5;

const AGE_GROUP_ORDER: readonly AgeGroup[] = [
  "under_15",
  "15_24",
  "25_30",
  "over_30",
];

const GENDER_ORDER: readonly Gender[] = [
  "female",
  "male",
  "non_binary",
  "prefer_not_to_say",
];

export function maskSmallCount(count: number): {
  safeCount: number | null;
  isSuppressed: boolean;
} {
  if (count < MIN_ANONYMIZATION_GROUP) {
    return { safeCount: null, isSuppressed: true };
  }
  return { safeCount: count, isSuppressed: false };
}

export function anonymizeDemographicCells(
  checkins: ReadonlyArray<Pick<Checkin, "ageGroup" | "gender">>,
): DemographicCell[] {
  const counts = new Map<string, { ageGroup: AgeGroup; gender: Gender; count: number }>();

  for (const item of checkins) {
    const key = `${item.ageGroup}::${item.gender}`;
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(key, {
        ageGroup: item.ageGroup,
        gender: item.gender,
        count: 1,
      });
    }
  }

  const cells: DemographicCell[] = [];
  for (const ageGroup of AGE_GROUP_ORDER) {
    for (const gender of GENDER_ORDER) {
      const entry = counts.get(`${ageGroup}::${gender}`);
      if (!entry || entry.count === 0) {
        continue;
      }
      const { safeCount, isSuppressed } = maskSmallCount(entry.count);
      cells.push({
        ageGroup,
        gender,
        rawCount: entry.count,
        isSuppressed,
        safeCount,
      });
    }
  }

  return cells;
}

export function scopeDemographicCellsForRole(
  cells: readonly DemographicCell[],
  role: UserRole,
): DemographicCell[] {
  const canSeeRaw = role === "admin";
  return cells.map((cell) => {
    const isSuppressed = cell.rawCount < MIN_ANONYMIZATION_GROUP || cell.isSuppressed;
    return {
      ageGroup: cell.ageGroup,
      gender: cell.gender,
      // Jamais de fuite de petits effectifs (< 5) vers public, member ou direction
      rawCount: canSeeRaw || !isSuppressed ? cell.rawCount : 0,
      isSuppressed,
      safeCount: isSuppressed ? null : (cell.safeCount ?? cell.rawCount),
    };
  });
}

export function formatDemographicCellValue(cell: DemographicCell): string {
  if (cell.isSuppressed || cell.safeCount === null) {
    return `< ${MIN_ANONYMIZATION_GROUP} (anonymisé)`;
  }
  return String(cell.safeCount);
}
