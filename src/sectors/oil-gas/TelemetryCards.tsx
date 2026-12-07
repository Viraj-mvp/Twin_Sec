import type { SectorTelemetryProps } from "@/sectors/types";
import { SectorTelemetryView } from "@/components/simulation/SectorTelemetryView";
import { OIL_GAS_ATTACK_LIBRARY } from "./sector-engine";

export function OilGasTelemetryCards({ graphState, onSelectSectorAttack }: SectorTelemetryProps) {
  return (
    <SectorTelemetryView
      telemetry={graphState.sectorTelemetry}
      attacks={OIL_GAS_ATTACK_LIBRARY}
      selectorLabel="REFINERY ATTACK"
      onSelectAttack={onSelectSectorAttack}
    />
  );
}
