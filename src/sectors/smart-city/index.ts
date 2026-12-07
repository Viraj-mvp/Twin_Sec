import type { SectorModule } from "@/sectors/types";
import { getSmartCityExercise, getSmartCityScenarioData } from "./scenario";
import { SmartCityTelemetryCards } from "./TelemetryCards";
import { SmartCityBenchmarkPanel } from "./BenchmarkPanel";

export const smartCitySectorModule: SectorModule = {
  id: "smart-city",
  label: "Smart City",
  benchmarkTabLabel: "[03] CORRIDOR NTCIP & EVP DRIFT",
  getScenarioData: getSmartCityScenarioData,
  getExercise: getSmartCityExercise,
  TelemetryCards: SmartCityTelemetryCards,
  BenchmarkPanel: SmartCityBenchmarkPanel,
};

export default smartCitySectorModule;
