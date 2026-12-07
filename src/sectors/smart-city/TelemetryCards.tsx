import type { SectorTelemetryProps } from "@/sectors/types";
import { SectorTelemetryView } from "@/components/simulation/SectorTelemetryView";
import { SMART_CITY_ATTACK_LIBRARY } from "./sector-engine";

export function SmartCityTelemetryCards({
  graphState,
  onSelectSectorAttack,
}: SectorTelemetryProps) {
  return (
    <SectorTelemetryView
      telemetry={graphState.sectorTelemetry}
      attacks={SMART_CITY_ATTACK_LIBRARY}
      selectorLabel="CITY ATTACK"
      onSelectAttack={onSelectSectorAttack}
    />
  );
}
