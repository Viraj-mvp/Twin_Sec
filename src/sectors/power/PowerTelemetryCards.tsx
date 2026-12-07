import type { SectorTelemetryProps } from "@/sectors/types";
import { TelemetryGauge } from "@/components/ui/telemetry-gauge";
import { POWER_ATTACK_LIBRARY, getPowerAttackById } from "./attack-library";

export function PowerTelemetryCards({
  graphState,
  powerAttackId,
  onSelectPowerAttack,
}: SectorTelemetryProps) {
  const pp = graphState.powerPhysics;
  const freq = pp ? pp.frequencyHz : graphState.physics.speedHz;
  const bearing = pp ? pp.bearingTemperatureC : graphState.physics.bearingC;
  const activeSpec = getPowerAttackById(powerAttackId);

  return (
    <div className="md:col-span-5 space-y-2.5 border-r-0 md:border-r border-rule pr-0 md:pr-4">
      {/* Power Plant & Substation Attack Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-rule/60 font-mono text-[10px]">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <span className="text-accent font-bold shrink-0">GRID ATTACK:</span>
          <select
            aria-label="Select Power Plant Attack Scenario"
            value={activeSpec.id}
            onChange={(e) => onSelectPowerAttack?.(e.target.value)}
            className="bg-background border border-rule px-2 py-1 text-[10px] font-mono text-foreground truncate max-w-[230px] focus:border-accent outline-none"
          >
            {POWER_ATTACK_LIBRARY.map((atk) => (
              <option key={atk.id} value={atk.id}>
                [{atk.code}] {atk.title}
              </option>
            ))}
          </select>
        </div>
        <span className="text-[9px] text-foreground/60 shrink-0">{activeSpec.source}</span>
      </div>

      {/* Primary Generator & Substation Gauges */}
      <div className="grid grid-cols-3 gap-3">
        <TelemetryGauge label="ROTOR" unit="Hz" value={freq} min={47.5} max={54} crit={52.5} />
        <TelemetryGauge
          label="BEARING"
          unit="°C"
          value={bearing}
          min={50}
          max={120}
          crit={95}
          decimals={1}
        />
        <TelemetryGauge
          label="BUS VOLT"
          unit="kV"
          value={pp ? pp.busVoltageKv : 330}
          min={260}
          max={370}
          crit={297}
          invert
          decimals={1}
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-2 border-t border-rule/60 font-mono text-[10px]">
        <div className="bg-card/60 border border-rule px-2 py-1">
          <span className="text-foreground/50 block text-[8px]">ROCOF df/dt</span>
          <span
            className={`font-bold tabular-nums ${
              pp?.isRocofAlarm ? "text-danger" : "text-foreground"
            }`}
          >
            {(pp?.rocofHzPerSec ?? 0).toFixed(2)} Hz/s
          </span>
        </div>
        <div className="bg-card/60 border border-rule px-2 py-1">
          <span className="text-foreground/50 block text-[8px]">PMU PHASE</span>
          <span
            className={`font-bold tabular-nums ${
              pp?.isPhaseAlarm ? "text-danger" : "text-foreground"
            }`}
          >
            {(pp?.phaseAngleDeg ?? 22.0).toFixed(1)}°
          </span>
        </div>
        <div className="bg-card/60 border border-rule px-2 py-1">
          <span className="text-foreground/50 block text-[8px]">LINE A / Q MVAr</span>
          <span
            className={`font-bold tabular-nums ${
              pp?.isCurrentAlarm ? "text-danger" : "text-foreground"
            }`}
          >
            {(pp?.lineCurrentA ?? 24.5).toFixed(1)}A / {(pp?.reactivePowerMvar ?? 2.4).toFixed(1)}
          </span>
        </div>
        <div className="bg-card/60 border border-rule px-2 py-1">
          <span className="text-foreground/50 block text-[8px]">IED-REL7 / BRK</span>
          <span
            className={`font-bold ${
              pp?.relayTampered || pp?.breakerClosed === false
                ? "text-danger animate-pulse"
                : "text-accent"
            }`}
          >
            {pp?.relayTampered ? "TAMPERED" : pp?.breakerClosed === false ? "TRIPPED" : "ARMED"}
          </span>
        </div>
      </div>
    </div>
  );
}
