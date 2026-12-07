import type { SectorAttackSpec, SectorDomainTelemetry } from "@/sectors/types";
import { downloadBlobFile } from "@/lib/utils";

export function SectorBenchmarkView({
  title,
  subtitle,
  telemetry,
  attacks,
  t,
  onSelectAttack,
  onClose,
}: {
  title: string;
  subtitle: string;
  telemetry?: SectorDomainTelemetry;
  attacks: SectorAttackSpec[];
  t: number;
  onSelectAttack?: (attackId: string) => void;
  onClose: () => void;
}) {
  if (!telemetry) return null;

  const activeSpec = attacks.find((a) => a.id === telemetry.attackId) || attacks[0];

  const primaryVals = telemetry.series.map((s) => s.primary);
  const pMin = Math.min(...primaryVals, 0);
  const pMax = Math.max(...primaryVals, pMin + 1);

  const secondaryVals = telemetry.series.map((s) => s.secondary);
  const sMin = Math.min(...secondaryVals, 0);
  const sMax = Math.max(...secondaryVals, sMin + 1);

  const primaryPts = telemetry.series
    .map((pt, idx) => {
      const x = (idx / Math.max(1, telemetry.series.length - 1)) * 520;
      const y = 108 - ((pt.primary - pMin) / (pMax - pMin)) * 92;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const secondaryPts = telemetry.series
    .map((pt, idx) => {
      const x = (idx / Math.max(1, telemetry.series.length - 1)) * 520;
      const y = 108 - ((pt.secondary - sMin) / (sMax - sMin)) * 92;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const handleExportCsv = () => {
    const header = [
      "t_sec",
      "sector",
      "attack_id",
      "primary_metric",
      "secondary_metric",
      "anomaly_score",
      "scoping_reason",
    ].join(",");
    const rows = telemetry.series.map((pt) =>
      [
        pt.tSec,
        telemetry.sector,
        telemetry.attackId,
        pt.primary,
        pt.secondary,
        pt.anomalyScore,
        `"${telemetry.scopingReason.replace(/"/g, '""')}"`,
      ].join(","),
    );
    downloadBlobFile(
      [header, ...rows].join("\n"),
      `twinsec-${telemetry.sector}-${telemetry.attackId}.csv`,
      "text/csv;charset=utf-8;",
    );
  };

  return (
    <div className="w-full border-2 border-rule bg-card text-foreground p-4 sm:p-6 space-y-5 shadow-comic">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-rule pb-3">
        <div>
          <p className="mono-label text-[10px] text-accent">{subtitle}</p>
          <h3 className="display text-xl sm:text-2xl mt-1">{title}</h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="border-2 border-accent bg-accent/15 text-accent px-3 py-1.5 min-h-[44px] font-mono text-xs font-bold hover:bg-accent hover:text-accent-foreground cursor-pointer"
          >
            EXPORT SCOPED CSV
          </button>
          <button
            type="button"
            onClick={onClose}
            className="border-2 border-rule px-3 py-1.5 min-h-[44px] font-mono text-xs font-bold hover:border-accent cursor-pointer"
          >
            CLOSE [X]
          </button>
        </div>
      </div>

      <div
        className={`border-2 px-3.5 py-2.5 font-mono text-xs flex flex-wrap items-center justify-between gap-2 ${
          telemetry.isMitigated
            ? "border-accent bg-accent/10 text-accent"
            : telemetry.isAttackActive
              ? "border-danger bg-danger/10 text-danger"
              : "border-rule bg-background text-foreground/90"
        }`}
      >
        <span className="font-bold">{telemetry.scopingReason}</span>
        <span className="text-[10px] opacity-80">
          IMPACT COST ESTIMATE: ${telemetry.costM.toFixed(1)}M
        </span>
      </div>

      <div className="border-2 border-rule bg-background p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
          <span className="text-foreground/70">
            REAL-TIME GRAPH-SCOPED RESPONSE (TIMELINE T+{Math.round(t)}s)
          </span>
          <div className="flex items-center gap-4">
            <span className="text-accent">━━ {telemetry.primarySeriesLabel}</span>
            <span className="text-warn">━━ {telemetry.secondarySeriesLabel}</span>
          </div>
        </div>
        <svg viewBox="0 0 520 120" className="w-full h-32 bg-card/40 border border-rule">
          <line x1="0" y1="60" x2="520" y2="60" stroke="#30363d" strokeDasharray="4 4" />
          <polyline fill="none" stroke="#bfff2e" strokeWidth="2.2" points={primaryPts} />
          <polyline fill="none" stroke="#ffbf2e" strokeWidth="1.8" points={secondaryPts} />
        </svg>
      </div>

      <div className="space-y-2">
        <p className="mono-label text-[10px] text-foreground/60">
          SELECT SECTOR ATTACK SCENARIO ({attacks.length} CANONICAL PROFILES)
        </p>
        <div className="flex flex-wrap gap-2">
          {attacks.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => onSelectAttack?.(sc.id)}
              className={`px-3 py-2 min-h-[44px] border-2 font-mono text-[10px] font-bold cursor-pointer ${
                sc.id === telemetry.attackId
                  ? "bg-accent text-accent-foreground border-black shadow-comic-sm"
                  : "bg-background text-foreground/80 border-rule hover:border-accent"
              }`}
            >
              [{sc.code}] {sc.title}
            </button>
          ))}
        </div>
      </div>

      {activeSpec && (
        <div className="border-2 border-rule bg-background p-3.5 font-mono text-xs space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-accent">
              {activeSpec.code} — {activeSpec.title}
            </span>
            <span className="px-2 py-0.5 border border-rule text-[10px]">
              {activeSpec.source} · MITRE {activeSpec.mitre.join(", ")}
            </span>
          </div>
          <p className="text-foreground/80 text-[11px]">{activeSpec.summary}</p>
          <p className="text-warn text-[11px]">TARGETS: {activeSpec.targets.join(" · ")}</p>
        </div>
      )}
    </div>
  );
}
