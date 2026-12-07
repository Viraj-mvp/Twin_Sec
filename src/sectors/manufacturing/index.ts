import type { SectorModule } from "@/sectors/types";
import { getManufacturingExercise, getManufacturingScenarioData } from "./scenario";
import { ManufacturingTelemetryCards } from "./TelemetryCards";
import { ManufacturingBenchmarkPanel } from "./BenchmarkPanel";

export const manufacturingSectorModule: SectorModule = {
  id: "manufacturing",
  label: "Manufacturing",
  benchmarkTabLabel: "[03] LINE-A QA & TORQUE DRIFT",
  getScenarioData: getManufacturingScenarioData,
  getExercise: getManufacturingExercise,
  TelemetryCards: ManufacturingTelemetryCards,
  BenchmarkPanel: ManufacturingBenchmarkPanel,
};

export default manufacturingSectorModule;
