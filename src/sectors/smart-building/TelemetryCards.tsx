import type { SectorTelemetryProps } from "@/sectors/types";
import { SectorTelemetryView } from "@/components/simulation/SectorTelemetryView";
import { SMART_BUILDING_ATTACK_LIBRARY } from "./sector-engine";

export function SmartBuildingTelemetryCards({
  graphState,
  onSelectSectorAttack,
}: SectorTelemetryProps) {
  return (
    <SectorTelemetryView
      telemetry={graphState.sectorTelemetry}
      attacks={SMART_BUILDING_ATTACK_LIBRARY}
      selectorLabel="BMS ATTACK"
      onSelectAttack={onSelectSectorAttack}
    />
  );
}
