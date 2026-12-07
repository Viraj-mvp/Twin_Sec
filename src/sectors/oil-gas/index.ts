import type { SectorModule } from "@/sectors/types";
import { getOilGasExercise, getOilGasScenarioData } from "./scenario";
import { OilGasTelemetryCards } from "./TelemetryCards";
import { OilGasBenchmarkPanel } from "./BenchmarkPanel";

export const oilGasSectorModule: SectorModule = {
  id: "oil-gas",
  label: "Oil & Gas",
  benchmarkTabLabel: "[03] REFINERY SIL-3 & SURGE DRIFT",
  getScenarioData: getOilGasScenarioData,
  getExercise: getOilGasExercise,
  TelemetryCards: OilGasTelemetryCards,
  BenchmarkPanel: OilGasBenchmarkPanel,
};

export default oilGasSectorModule;
