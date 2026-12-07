import type { SectorTelemetryProps } from "@/sectors/types";
import { SectorTelemetryView } from "@/components/simulation/SectorTelemetryView";
import { PORT_ATTACK_LIBRARY } from "./sector-engine";

export function PortTelemetryCards({ graphState, onSelectSectorAttack }: SectorTelemetryProps) {
  return (
    <SectorTelemetryView
      telemetry={graphState.sectorTelemetry}
      attacks={PORT_ATTACK_LIBRARY}
      selectorLabel="PORT ATTACK"
      onSelectAttack={onSelectSectorAttack}
    />
  );
}
