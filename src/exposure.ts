import type {
  Dataset,
  Exposure,
  FundView,
  LookThrough,
  OverlapPair,
  Issue,
  AssetClass,
  ExposurePath,
} from "./types.js";
import { day, validateDataset } from "./validate.js";
/** Single-layer fund look-through. Unreported weights are never scaled up to 100%. */
export function lookThrough(input: Dataset): LookThrough {
  return exposureFromValidated(validateDataset(input));
}
export function exposureFromValidated(data: Dataset): LookThrough {
  const asOf = data.positions[0].asOf,
    total = data.positions.reduce((s, p) => s + p.value, 0),
    issues: Issue[] = [],
    fundMap = new Map<string, FundView>();
  for (const p of data.positions.filter(
    (p) => p.kind === "fund" || p.kind === "etf",
  )) {
    const existing = fundMap.get(p.instrumentId);
    if (existing) {
      existing.value += p.value;
      continue;
    }
    const eligible = data.fundHoldings.filter(
        (h) => h.fundId === p.instrumentId && h.asOf <= asOf,
      ),
      date = eligible.reduce<string | null>(
        (latest, h) => (!latest || h.asOf > latest ? h.asOf : latest),
        null,
      ),
      holdings = eligible.filter((h) => h.asOf === date),
      coverage = Math.min(
        1,
        holdings.reduce((s, h) => s + h.weight, 0),
      ),
      equityCoverage = holdings
        .filter((h) => h.assetClass === "equity")
        .reduce((s, h) => s + h.weight, 0);
    fundMap.set(p.instrumentId, {
      id: p.instrumentId,
      name: p.name,
      value: p.value,
      snapshotDate: date,
      coverage,
      equityCoverage,
      holdings,
    });
    if (!date)
      issues.push({
        code: "missing-holdings",
        severity: "warning",
        title: "A fund has no usable holdings snapshot",
        detail: `${p.name}: its entire value remains unreported. Future-dated snapshots are not used.`,
        source: p.instrumentId,
      });
    else {
      const age = day(asOf) - day(date);
      if (age > 45)
        issues.push({
          code: "stale-holdings",
          severity: "warning",
          title: "A holdings snapshot is more than 45 days old",
          detail: `${p.name}: ${date}, ${age} days before the portfolio date. Weights may have changed.`,
          source: p.instrumentId,
        });
      if (coverage < 1 - 1e-8)
        issues.push({
          code: "partial-holdings",
          severity: "warning",
          title: "A fund snapshot is incomplete",
          detail: `${p.name}: ${(coverage * 100).toFixed(1)}% disclosed. The remainder stays unreported.`,
          source: p.instrumentId,
        });
    }
  }
  const exposureMap = new Map<string, Exposure>(),
    metadata = new Map<string, Set<string>>();
  let unreportedValue = 0;
  const add = (
    id: string,
    name: string,
    sector: string,
    assetClass: AssetClass,
    value: number,
    path: ExposurePath,
  ) => {
    if (!value) return;
    let e = exposureMap.get(id);
    if (!e) {
      e = { id, name, sector, assetClass, value: 0, weight: 0, paths: [] };
      exposureMap.set(id, e);
    }
    const meta = metadata.get(id) ?? new Set<string>();
    meta.add(JSON.stringify([sector, assetClass]));
    metadata.set(id, meta);
    e.value += value;
    const old = e.paths.find((p) => p.sourceId === path.sourceId);
    if (old) {
      old.value += value;
      old.positionIds.push(...path.positionIds);
    } else e.paths.push(path);
  };
  for (const p of data.positions) {
    if (p.kind === "stock" || p.kind === "cash") {
      add(
        p.instrumentId,
        p.name,
        p.kind === "cash" ? "Cash" : (p.sector ?? "Unclassified"),
        p.kind === "cash" ? "cash" : "equity",
        p.value,
        {
          sourceId: p.instrumentId,
          sourceName: p.name,
          value: p.value,
          positionIds: [p.positionId],
          snapshotDate: null,
        },
      );
    } else {
      const fund = fundMap.get(p.instrumentId)!;
      for (const h of fund.holdings)
        add(
          h.underlyingId,
          h.name,
          h.sector,
          h.assetClass,
          p.value * h.weight,
          {
            sourceId: p.instrumentId,
            sourceName: p.name,
            value: p.value * h.weight,
            positionIds: [p.positionId],
            snapshotDate: fund.snapshotDate,
          },
        );
      unreportedValue += p.value * Math.max(0, 1 - fund.coverage);
    }
  }
  for (const e of exposureMap.values()) {
    if (metadata.get(e.id)!.size > 1) {
      e.sector = "Unclassified";
      const classes = new Set(
        [...metadata.get(e.id)!].map((value) => JSON.parse(value)[1]),
      );
      if (classes.size > 1) e.assetClass = "other";
      issues.push({
        code: "classification-conflict",
        severity: "warning",
        title: "An underlying has conflicting classifications",
        detail: `${e.name}: kept as one exposure; conflicting metadata is not guessed; a common asset class is preserved.`,
        source: e.id,
      });
    }
    e.weight = e.value / total;
    e.paths.sort((a, b) => b.value - a.value);
    if (e.sector === "Unclassified")
      issues.push({
        code: "unclassified-sector",
        severity: "warning",
        title: "An exposure has no reliable sector",
        detail: `${e.name}: its issuer exposure is known, but its sector is not.`,
        source: e.id,
      });
  }
  const exposures = [...exposureMap.values()].sort(
      (a, b) => b.value - a.value || a.id.localeCompare(b.id),
    ),
    funds = [...fundMap.values()].sort((a, b) => b.value - a.value),
    overlaps: OverlapPair[] = [];
  for (let i = 0; i < funds.length; i++)
    for (let j = i + 1; j < funds.length; j++) {
      const left = funds[i],
        right = funds[j],
        map = new Map(
          right.holdings
            .filter((h) => h.assetClass === "equity")
            .map((h) => [h.underlyingId, h]),
        );
      const shared = left.holdings
        .filter((h) => h.assetClass === "equity" && map.has(h.underlyingId))
        .map((h) => ({
          id: h.underlyingId,
          name: h.name,
          leftWeight: h.weight,
          rightWeight: map.get(h.underlyingId)!.weight,
          overlap: Math.min(h.weight, map.get(h.underlyingId)!.weight),
        }))
        .sort((a, b) => b.overlap - a.overlap);
      overlaps.push({
        left: left.id,
        right: right.id,
        knownOverlap:
          left.snapshotDate && right.snapshotDate
            ? shared.reduce((s, h) => s + h.overlap, 0)
            : null,
        leftCoverage: left.coverage,
        rightCoverage: right.coverage,
        shared,
      });
    }
  const group = (by: "sector" | "assetClass") => {
    const map = new Map<string, number>();
    for (const e of exposures) {
      const key =
        by === "sector"
          ? e.sector
          : e.assetClass === "equity"
            ? "Equity"
            : e.assetClass === "cash"
              ? "Cash"
              : "Other";
      map.set(key, (map.get(key) ?? 0) + e.value);
    }
    if (unreportedValue > 0) map.set("Unreported", unreportedValue);
    return [...map]
      .map(([name, value]) => ({ name, value, weight: value / total }))
      .sort((a, b) => b.value - a.value);
  };
  const knownValue = exposures.reduce((s, e) => s + e.value, 0),
    repeatedValue = exposures
      .filter((e) => e.assetClass === "equity" && e.paths.length > 1)
      .reduce((s, e) => s + e.value, 0);
  return {
    asOf,
    total,
    knownValue,
    unreportedValue,
    coverage: knownValue / total,
    exposures,
    funds,
    overlaps,
    sectors: group("sector"),
    assetMix: group("assetClass"),
    repeatedValue,
    issues,
  };
}
