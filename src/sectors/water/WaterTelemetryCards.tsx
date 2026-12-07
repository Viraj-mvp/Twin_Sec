import type { SectorTelemetryProps } from "@/sectors/types";
import { TelemetryGauge } from "@/components/ui/telemetry-gauge";
import { downloadBlobFile } from "@/lib/utils";
import { WATER_ATTACK_LIBRARY, getWaterAttackById } from "./attack-library";
import { formatWaterAttackCsv } from "./attack-primitives";
import { buildWaterAttackCsvSeries } from "./physics";

export function WaterTelemetryCards({
  graphState,
  totalTime = 9600,
  compromisedNodes,
  isolatedNodes,
  patchedNodes,
  controllerOverrides,
  waterAttackId,
  onSelectWaterAttack,
}: SectorTelemetryProps) {
  const wp = graphState.waterPhysics;
  const wt = graphState.waterTruths;
  if (!wp) return null;

  const activeSpec = getWaterAttackById(waterAttackId || wt?.attackId);

  const handleExportAttackCsv = () => {
    const rows = buildWaterAttackCsvSeries({
      totalTime,
      compromisedNodes: compromisedNodes || graphState.compromisedNodes,
      isolatedNodes: isolatedNodes || new Set<string>(),
      patchedNodes: patchedNodes || new Set<string>(),
      physicsMul: graphState.physicsMul,
      controllerOverrides: controllerOverrides || {},
      haiBaseline: {
        chlorinePpm: 2.95,
        pressureBar: 1.04,
      },
      waterAttackId: activeSpec.id,
    });
    const csv = formatWaterAttackCsv(rows);
    downloadBlobFile(csv, `twinsec-${activeSpec.id}.csv`, "text/csv;charset=utf-8;");
  };

  return (
    <div className="md:col-span-5 space-y-2.5 border-r-0 md:border-r border-rule pr-0 md:pr-4">
      {/* Water Attack Library Selector + Distinct Attack CSV Export */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-rule/60 font-mono text-[10px]">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <span className="text-accent font-bold shrink-0">ATTACK:</span>
          <select
            aria-label="Select Water Attack Scenario"
            value={activeSpec.id}
            onChange={(e) => onSelectWaterAttack?.(e.target.value)}
            className="bg-background border border-rule px-2 py-1 text-[10px] font-mono text-foreground truncate max-w-[210px] focus:border-accent outline-none"
          >
            {WATER_ATTACK_LIBRARY.map((atk) => (
              <option key={atk.id} value={atk.id}>
                [{atk.code}] {atk.title}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={handleExportAttackCsv}
          className="border border-accent bg-accent/15 text-accent px-2 py-1 text-[9px] font-bold hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer shrink-0"
        >
          EXPORT ATTACK CSV
        </button>
      </div>

      {/* Primary Water Gauges */}
      <div className="grid grid-cols-3 gap-3">
        <TelemetryGauge
          label="CHLORINE"
          unit="ppm"
          value={wp.chlorinePpm}
          min={0}
          max={10}
          crit={4.0}
        />
        <TelemetryGauge
          label="DOSE VALVE"
          unit="%"
          value={wp.dosingValvePct}
          min={0}
          max={100}
          crit={50}
        />
        <TelemetryGauge
          label="DIST PRESS"
          unit="bar"
          value={wp.distributionPressureBar}
          min={1}
          max={7}
          crit={5.5}
        />
      </div>

      {/* Hydraulics & 3-Truths Status Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-2 border-t border-rule/60 font-mono text-[10px]">
        <div className="bg-card/60 border border-rule px-2 py-1">
          <span className="text-foreground/50 block text-[8px]">TANK / PLC / HMI</span>
          <span
            className={`font-bold tabular-nums ${
              wp.isTankAlarm ? "text-danger" : "text-foreground"
            }`}
          >
            {wp.settlingTankPct.toFixed(0)}% /{" "}
            {(wt?.plc.tankLevelPct ?? wp.settlingTankPct).toFixed(0)}% /{" "}
            {(wt?.scada.tankLevelPct ?? wp.settlingTankPct).toFixed(0)}%
          </span>
        </div>
        <div className="bg-card/60 border border-rule px-2 py-1">
          <span className="text-foreground/50 block text-[8px]">PUMP STRESS / pH</span>
          <span
            className={`font-bold tabular-nums ${
              (wt?.physical.pumpStress ?? 0) >= 55 ? "text-danger" : "text-foreground"
            }`}
          >
            {(wt?.physical.pumpStress ?? 0).toFixed(0)}% · pH {(wt?.physical.pH ?? 7.2).toFixed(1)}
          </span>
        </div>
        <div className="bg-card/60 border border-rule px-2 py-1">
          <span className="text-foreground/50 block text-[8px]">LOGIC / COMMS</span>
          <span
            className={`font-bold ${
              wt?.plc.logicIntegrity !== "INTACT" || wt?.plc.commsState !== "NORMAL"
                ? "text-warn"
                : "text-foreground"
            }`}
          >
            {wt?.plc.logicIntegrity === "LOGIC_BOMB_ARMED"
              ? "BOMB"
              : wt?.plc.logicIntegrity === "MODIFIED"
                ? "MOD"
                : "OK"}{" "}
            / {wt?.plc.commsState ?? "NORMAL"}
          </span>
        </div>
        <div className="bg-card/60 border border-rule px-2 py-1">
          <span className="text-foreground/50 block text-[8px]">SIS-CL2 / HIST</span>
          <span
            className={`font-bold ${
              !wp.sisArmed || wt?.historian.tampered ? "text-danger animate-pulse" : "text-accent"
            }`}
          >
            {wp.sisArmed ? "ARMED" : "DISARM"}
            {wt?.historian.tampered ? " · FORGED" : ""}
          </span>
        </div>
      </div>

      {/* 3-Truths Divergence Summary */}
      {wt && (
        <div className="font-mono text-[9px] text-foreground/70 flex items-center justify-between gap-2 pt-1">
          <span className="truncate">
            [{activeSpec.source}] {wt.discrepancies.summary}
          </span>
          <span className="text-accent shrink-0">{activeSpec.basis.toUpperCase()}</span>
        </div>
      )}
    </div>
  );
}
