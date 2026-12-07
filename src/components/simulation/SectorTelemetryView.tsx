import { TelemetryGauge } from "@/components/ui/telemetry-gauge";
import type { SectorAttackSpec, SectorDomainTelemetry } from "@/sectors/types";

export function SectorTelemetryView({
  telemetry,
  attacks,
  selectorLabel,
  onSelectAttack,
}: {
  telemetry?: SectorDomainTelemetry;
  attacks: SectorAttackSpec[];
  selectorLabel: string;
  onSelectAttack?: (attackId: string) => void;
}) {
  if (!telemetry) return null;

  return (
    <div className="md:col-span-5 space-y-2.5 border-r-0 md:border-r border-rule pr-0 md:pr-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-rule/60 font-mono text-[10px]">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <span className="text-accent font-bold shrink-0">{selectorLabel}:</span>
          <select
            aria-label={`Select ${selectorLabel} Scenario`}
            value={telemetry.attackId}
            onChange={(e) => onSelectAttack?.(e.target.value)}
            className="bg-background border border-rule px-2 py-1 text-[10px] font-mono text-foreground truncate max-w-[230px] focus:border-accent outline-none"
          >
            {attacks.map((atk) => (
              <option key={atk.id} value={atk.id}>
                [{atk.code}] {atk.title}
              </option>
            ))}
          </select>
        </div>
        <span className="text-[9px] text-foreground/60 shrink-0">{telemetry.attackSource}</span>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {telemetry.gauges.map((g) => (
          <TelemetryGauge
            key={g.label}
            label={g.label}
            unit={g.unit}
            value={g.value}
            min={g.min}
            max={g.max}
            crit={g.crit}
            invert={g.invert}
            decimals={g.decimals ?? 1}
          />
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-2 border-t border-rule/60 font-mono text-[10px]">
        {telemetry.subKpis.map((kpi) => (
          <div key={kpi.label} className="bg-card/60 border border-rule px-2 py-1">
            <span className="text-foreground/50 block text-[8px]">{kpi.label}</span>
            <span
              className={`font-bold tabular-nums ${
                kpi.alarm ? "text-danger animate-pulse" : "text-foreground"
              }`}
            >
              {kpi.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
