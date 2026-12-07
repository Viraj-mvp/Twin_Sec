import type { SectorModule } from "@/sectors/types";
import { getPortExercise, getPortScenarioData } from "./scenario";
import { PortTelemetryCards } from "./TelemetryCards";
import { PortBenchmarkPanel } from "./BenchmarkPanel";

export const portSectorModule: SectorModule = {
  id: "port",
  label: "Port Logistics",
  benchmarkTabLabel: "[03] PORT TOS & CRANE TELEMETRY",
  getScenarioData: getPortScenarioData,
  getExercise: getPortExercise,
  TelemetryCards: PortTelemetryCards,
  BenchmarkPanel: PortBenchmarkPanel,
};

export default portSectorModule;
