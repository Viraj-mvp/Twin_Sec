import type { SectorTelemetryProps } from "@/sectors/types";
import { SectorTelemetryView } from "@/components/simulation/SectorTelemetryView";
import { MANUFACTURING_ATTACK_LIBRARY } from "./sector-engine";

export function ManufacturingTelemetryCards({
  graphState,
  onSelectSectorAttack,
}: SectorTelemetryProps) {
  return (
    <SectorTelemetryView
      telemetry={graphState.sectorTelemetry}
      attacks={MANUFACTURING_ATTACK_LIBRARY}
      selectorLabel="LINE ATTACK"
      onSelectAttack={onSelectSectorAttack}
    />
  );
}
