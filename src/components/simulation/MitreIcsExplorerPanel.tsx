import React, { useState, useEffect, useMemo } from "react";
import { searchMitreTechniquesFn, getMitreSummaryFn } from "@/lib/api/mitre.functions";
import type { MitreTechnique, MitreCatalogSummary } from "@/lib/data/mitre/types";
import {
  Search,
  Shield,
  Filter,
  ExternalLink,
  Terminal,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Zap,
} from "lucide-react";

interface MitreIcsExplorerPanelProps {
  onClose?: () => void;
  onSelectTechnique?: (technique: MitreTechnique) => void;
  initialTechniqueId?: string;
  sector?: string;
  exercise?: any;
  activeEvents?: any[];
  activeIdx?: number;
  isolatedNodes?: Set<string>;
}

interface ScenarioTtpDefinition {
  techniqueId: string;
  name: string;
  tactic: string;
  targetAsset: string;
  triggerEvent: string;
  nodeId: string;
  impactDescription: string;
}

const SECTOR_SCENARIO_TTPS: Record<string, ScenarioTtpDefinition[]> = {
  water: [
    {
      techniqueId: "T0855",
      name: "Unauthorized Command Message",
      tactic: "Impair Process Control",
      targetAsset: "PLC-DOSE (Allen-Bradley)",
      nodeId: "plc-3",
      triggerEvent: "Chlorine / Lye Dosing Loop Override",
      impactDescription:
        "Spoofed command packets walk sodium hydroxide dosing setpoint from 100ppm to 11,100ppm.",
    },
    {
      techniqueId: "T0836",
      name: "Modify Parameter",
      tactic: "Impair Process Control",
      targetAsset: "DOSE-A (Grundfos Injector)",
      nodeId: "cent",
      triggerEvent: "Chemical Feed Rate Manipulation",
      impactDescription:
        "Alters chemical injection pump setpoint to drive alkalinity past potable safety limits.",
    },
    {
      techniqueId: "T0812",
      name: "Default Credentials / Remote Services",
      tactic: "Initial Access",
      targetAsset: "EWS-04 (Engineering Workstation)",
      nodeId: "ews-04",
      triggerEvent: "Contractor VPN Token Replay",
      impactDescription:
        "Stale contractor credentials replayed over perimeter VPN to bridge IT to OT SCADA subnet.",
    },
    {
      techniqueId: "T0807",
      name: "Command-Line Interface",
      tactic: "Execution",
      targetAsset: "HMI-11 (Operator Workstation)",
      nodeId: "hmi-11",
      triggerEvent: "Shift-Change Operator Console Hijack",
      impactDescription:
        "Unauthorized RDP session suppresses console alarms during shift handover.",
    },
    {
      techniqueId: "T0831",
      name: "Manipulation of Control",
      tactic: "Impair Process Control",
      targetAsset: "SIS-CL2 (Triconex Safety Logic)",
      nodeId: "sis",
      triggerEvent: "Emergency Chemical Interlock Suppression",
      impactDescription:
        "Overdose safety interlocks suppressed from commanding emergency inlet valve shutoff.",
    },
  ],
  power: [
    {
      techniqueId: "T0855",
      name: "Unauthorized Command Message",
      tactic: "Impair Process Control",
      targetAsset: "RTU-501 / Breaker BRK-01",
      nodeId: "brk",
      triggerEvent: "IEC 60870-5-104 Breaker Trip Command",
      impactDescription:
        "Sends forged telecontrol command sequences to trip transmission substation feeder breakers.",
    },
    {
      techniqueId: "T0809",
      name: "Data Destruction",
      tactic: "Impact",
      targetAsset: "Historian / Substation Master",
      nodeId: "hist",
      triggerEvent: "KillDisk Wiper Execution",
      impactDescription:
        "Overwrites master boot records and configuration files across substation automation servers.",
    },
    {
      techniqueId: "T0843",
      name: "Program Download",
      tactic: "Execution",
      targetAsset: "Substation RTU Logic",
      nodeId: "plc-3",
      triggerEvent: "Rogue IEC-104 Payload Injected",
      impactDescription:
        "Uploads malicious firmware directly into RTU flash memory to hijack automatic protection loops.",
    },
    {
      techniqueId: "T0814",
      name: "Denial of Service",
      tactic: "Impact",
      targetAsset: "SCADA Telemetry Gateway",
      nodeId: "gw",
      triggerEvent: "Frequency Telemetry Blackout",
      impactDescription:
        "Floods serial communication bus to blind operators from detecting grid frequency deviations.",
    },
    {
      techniqueId: "T0831",
      name: "Manipulation of Control",
      tactic: "Impair Process Control",
      targetAsset: "Turbine Speed Governor",
      nodeId: "cent",
      triggerEvent: "Over-frequency Generator Excitation",
      impactDescription:
        "Forces turbine excitation loop into unsynchronized oscillation, threatening mechanical rotor trip.",
    },
  ],
  "oil-gas": [
    {
      techniqueId: "T0843",
      name: "Program Download",
      tactic: "Execution",
      targetAsset: "SIS-01 (Triconex Safety System)",
      nodeId: "sis",
      triggerEvent: "TriStation Protocol Memory Injection",
      impactDescription:
        "Injects shellcode into Triconex safety instrumented system firmware via proprietary TriStation protocol.",
    },
    {
      techniqueId: "T0839",
      name: "Module Firmware",
      tactic: "Persistence",
      targetAsset: "Main Processor Module",
      nodeId: "plc-3",
      triggerEvent: "Safety Controller Logic Overwrite",
      impactDescription:
        "Overwrites safety logic in RAM to prevent the SIS from commanding emergency depressurization valves.",
    },
    {
      techniqueId: "T0831",
      name: "Manipulation of Control",
      tactic: "Impair Process Control",
      targetAsset: "Flare Burner Control Valve",
      nodeId: "brk",
      triggerEvent: "Cracker Tower Overpressure Loop",
      impactDescription:
        "Closes pressure relief blowdown valves while catalytic reaction feeds reactor tower.",
    },
    {
      techniqueId: "T0879",
      name: "Damage to Property",
      tactic: "Impact",
      targetAsset: "Catalytic Cracker Tower",
      nodeId: "cent",
      triggerEvent: "High Pressure Flaring Hazard",
      impactDescription:
        "Vessel overpressure breaches physical containment envelope, risking catastrophic explosion.",
    },
  ],
  manufacturing: [
    {
      techniqueId: "T0889",
      name: "Modify Controller Tasking",
      tactic: "Impair Process Control",
      targetAsset: "PLC-CENT (Siemens S7-300)",
      nodeId: "plc-3",
      triggerEvent: "Centrifuge Frequency Cycling",
      impactDescription:
        "Cycles variable frequency drive speeds from 1,410 Hz to 2 Hz to tear aluminum centrifuge rotors via resonance fatigue.",
    },
    {
      techniqueId: "T0849",
      name: "Masquerading",
      tactic: "Evasion",
      targetAsset: "SCADA Historian",
      nodeId: "hist",
      triggerEvent: "21-Second Normal Telemetry Replay",
      impactDescription:
        "Replays recorded nominal sensor readings to operators while centrifuges physically destruct.",
    },
    {
      techniqueId: "T0857",
      name: "System Firmware",
      tactic: "Persistence",
      targetAsset: "Siemens S7-315 PLC",
      nodeId: "cent",
      triggerEvent: "Rootkit Injected into Block DB89",
      impactDescription:
        "Hides injected malicious ladder logic from Step 7 engineering software during code readbacks.",
    },
  ],
  port: [
    {
      techniqueId: "T0855",
      name: "Unauthorized Command Message",
      tactic: "Impair Process Control",
      targetAsset: "Quay Crane Automation PLC",
      nodeId: "plc-3",
      triggerEvent: "Container Spreader Lock Override",
      impactDescription: "Overrides safety interlocks on ship-to-shore gantry crane spreader pins.",
    },
    {
      techniqueId: "T0809",
      name: "Data Destruction",
      tactic: "Impact",
      targetAsset: "Terminal TOS Database",
      nodeId: "hist",
      triggerEvent: "NotPetya Wiper Traversal",
      impactDescription:
        "Wipes terminal operating databases and active directory controllers across 76 port terminals.",
    },
    {
      techniqueId: "T0814",
      name: "Denial of Service",
      tactic: "Impact",
      targetAsset: "Gate Access Substation",
      nodeId: "gw",
      triggerEvent: "Truck Dispatch Terminal Blackout",
      impactDescription:
        "Disables automated gate RFID systems, halting all container ingress and egress.",
    },
  ],
  "smart-building": [
    {
      techniqueId: "T0812",
      name: "Default Credentials / Remote Services",
      tactic: "Initial Access",
      targetAsset: "HVAC Management Portal",
      nodeId: "ews-04",
      triggerEvent: "Refrigeration Contractor Bridge",
      impactDescription:
        "Exploits external HVAC maintenance credentials to traverse from facilities subnet into corporate domain.",
    },
    {
      techniqueId: "T0836",
      name: "Modify Parameter",
      tactic: "Impair Process Control",
      targetAsset: "Chiller Plant Controller",
      nodeId: "plc-3",
      triggerEvent: "Data Center Temperature Setpoint Override",
      impactDescription:
        "Forces chilled water loops into high-temperature setpoint, threatening server shutdown.",
    },
    {
      techniqueId: "T0831",
      name: "Manipulation of Control",
      tactic: "Impair Process Control",
      targetAsset: "Air Handling Damper Logic",
      nodeId: "cent",
      triggerEvent: "Emergency Smoke Evacuation Override",
      impactDescription:
        "Locks air dampers closed to trap heat in sensitive server colocation suites.",
    },
  ],
};

export const MitreIcsExplorerPanel: React.FC<MitreIcsExplorerPanelProps> = ({
  onClose,
  onSelectTechnique,
  initialTechniqueId,
  sector = "water",
  exercise,
  activeEvents = [],
  activeIdx = -1,
  isolatedNodes,
}) => {
  const [summary, setSummary] = useState<MitreCatalogSummary | null>(null);
  const [techniques, setTechniques] = useState<MitreTechnique[]>([]);
  const [selectedTechnique, setSelectedTechnique] = useState<MitreTechnique | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedTactic, setSelectedTactic] = useState<string>("ALL");
  const [includeRevoked, setIncludeRevoked] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Sector-specific active scenario TTPs with live execution status
  const scenarioTtps = useMemo(() => {
    const list = SECTOR_SCENARIO_TTPS[sector] || SECTOR_SCENARIO_TTPS["water"];
    return list.map((def, idx) => {
      const isIsolated = isolatedNodes ? isolatedNodes.has(def.nodeId) : false;
      const isEventActive = activeIdx >= idx;
      let status: "ACTIVE" | "CONTAINED" | "UPCOMING" | "STANDBY" = "STANDBY";
      if (activeIdx < 0) {
        status = "STANDBY";
      } else if (isIsolated) {
        status = "CONTAINED";
      } else if (isEventActive) {
        status = "ACTIVE";
      } else {
        status = "UPCOMING";
      }
      return {
        ...def,
        status,
        isIsolated,
      };
    });
  }, [sector, activeIdx, isolatedNodes]);

  // Load summary on mount
  useEffect(() => {
    getMitreSummaryFn()
      .then((res) => {
        if (res) setSummary(res);
      })
      .catch((err) => console.error("Failed to load MITRE summary:", err));
  }, []);

  // Search/Filter techniques (debounced for typing to avoid ECONNRESET aborts)
  useEffect(() => {
    let mounted = true;
    const delayMs = searchQuery ? 250 : 0;
    const timer = setTimeout(() => {
      if (!mounted) return;
      setIsLoading(true);

      searchMitreTechniquesFn({
        data: {
          query: searchQuery,
          tactic: selectedTactic === "ALL" ? undefined : selectedTactic,
          includeRevoked,
        },
      })
        .then((res) => {
          if (mounted && res) {
            setTechniques(res.techniques);
            setIsLoading(false);
            // Auto-select first or initial technique
            if (initialTechniqueId) {
              const found = res.techniques.find(
                (t) =>
                  t.externalId.toLowerCase() === initialTechniqueId.toLowerCase() ||
                  t.id === initialTechniqueId,
              );
              if (found) setSelectedTechnique(found);
              else if (res.techniques.length > 0) {
                setSelectedTechnique((prev) => prev || res.techniques[0]);
              }
            } else if (res.techniques.length > 0) {
              setSelectedTechnique((prev) => prev || res.techniques[0]);
            }
          }
        })
        .catch((err) => {
          console.error("Failed to search MITRE techniques:", err);
          if (mounted) setIsLoading(false);
        });
    }, delayMs);

    return () => {
      mounted = false;
      clearTimeout(timer);
    };
  }, [searchQuery, selectedTactic, includeRevoked, initialTechniqueId]);

  return (
    <div className="w-full border-2 border-rule bg-[#09090B] text-foreground font-mono text-xs shadow-comic p-4 sm:p-6 space-y-5">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between border-b-2 border-rule pb-3 gap-3">
        <div className="flex items-center gap-2.5">
          <span className="size-3 bg-accent inline-block" />
          <div>
            <h3 className="font-display font-bold uppercase tracking-wider text-accent text-base sm:text-lg">
              [03 // MITRE ATT&CK FOR ICS // STIX 2.1 KNOWLEDGE BASE]
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Official catalog of adversary Tactics, Techniques, and Procedures (TTPs) targeting OT
              control loops
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {summary && (
            <span className="px-2.5 py-1 bg-card border-2 border-rule text-[10px] text-accent font-bold uppercase">
              {summary.totalTechniques} ACTIVE TECHNIQUES · {summary.totalMitigations} MITIGATIONS
            </span>
          )}
          {onClose && (
            <button
              onClick={onClose}
              className="px-2.5 py-1 border-2 border-rule hover:border-danger text-muted-foreground hover:text-danger font-bold cursor-pointer"
            >
              [CLOSE]
            </button>
          )}
        </div>
      </div>

      {/* SECTION 1: CURRENT SCENARIO ACTIVE TTPs & THREAT ATTACK CHAIN */}
      <div className="border-2 border-accent bg-[#0d0d12] p-4 space-y-3 shadow-comic-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-2.5">
          <div className="flex items-center gap-2">
            <span className="size-2.5 bg-accent inline-block animate-pulse" />
            <span className="font-display font-bold text-accent text-sm uppercase tracking-wider">
              [CURRENT SCENARIO ACTIVE TTPs // {sector.toUpperCase()} RANGE]
            </span>
            <span className="text-[10px] bg-black/60 px-2 py-0.5 border border-rule text-muted-foreground uppercase font-bold">
              {scenarioTtps.length} ATTACK VECTORS MAPPED TO ACTIVE RANGE
            </span>
          </div>
          <span className="text-[10px] font-mono text-muted-foreground">
            PRIORITIZING ACTIVE DRILL TTPs (CLICK TO INSPECT FULL STIX MITIGATION)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {scenarioTtps.map((ttp) => {
            const isSelected =
              selectedTechnique?.externalId.toLowerCase() === ttp.techniqueId.toLowerCase();
            return (
              <button
                key={ttp.techniqueId}
                type="button"
                onClick={() => {
                  const found = techniques.find(
                    (t) => t.externalId.toLowerCase() === ttp.techniqueId.toLowerCase(),
                  );
                  if (found) {
                    setSelectedTechnique(found);
                    if (onSelectTechnique) onSelectTechnique(found);
                  } else {
                    setSearchQuery(ttp.techniqueId);
                  }
                }}
                className={`text-left p-3 border-2 transition-all cursor-pointer flex flex-col justify-between space-y-2 ${
                  isSelected
                    ? "border-accent bg-accent/15 shadow-comic-sm"
                    : ttp.status === "ACTIVE"
                      ? "border-danger/70 bg-danger/5 hover:border-danger"
                      : ttp.status === "CONTAINED"
                        ? "border-accent/60 bg-accent/5 hover:border-accent"
                        : "border-rule bg-black/40 hover:border-rule/80 text-muted-foreground"
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-accent text-xs">
                      {ttp.techniqueId}
                    </span>
                    <span
                      className={`px-1.5 py-0.2 text-[9px] uppercase font-bold border ${
                        ttp.status === "ACTIVE"
                          ? "bg-danger text-black border-black animate-pulse"
                          : ttp.status === "CONTAINED"
                            ? "bg-accent text-black border-black"
                            : "bg-black/60 text-muted-foreground border-rule"
                      }`}
                    >
                      {ttp.status === "ACTIVE"
                        ? "[!] ACTIVE ATTACK"
                        : ttp.status === "CONTAINED"
                          ? "[✓] CONTAINED"
                          : ttp.status === "STANDBY"
                            ? "STANDBY"
                            : "UPCOMING"}
                    </span>
                  </div>
                  <div className="font-display font-bold text-foreground text-xs uppercase line-clamp-1">
                    {ttp.name}
                  </div>
                  <div className="text-[10px] text-muted-foreground font-mono">
                    TACTIC: <span className="text-foreground">{ttp.tactic}</span> · ASSET:{" "}
                    <span className="text-accent">{ttp.targetAsset}</span>
                  </div>
                </div>
                <p className="text-[11px] text-foreground/80 line-clamp-2 leading-tight">
                  {ttp.impactDescription}
                </p>
                <div className="text-[9px] text-accent uppercase font-bold flex items-center gap-1 pt-1 border-t border-rule/50">
                  <span>INSPECT STIX MITIGATIONS</span>
                  <ChevronRight className="size-3" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 2: GLOBAL MITRE ATT&CK FOR ICS CATALOG (118 TECHNIQUES) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t-2 border-rule">
        <div className="flex items-center gap-2">
          <span className="size-2 bg-muted-foreground inline-block" />
          <span className="font-display font-bold text-foreground text-sm uppercase tracking-wider">
            [GLOBAL ICS ATT&CK CATALOG // 118 TECHNIQUES]
          </span>
        </div>
        <span className="text-[10px] text-muted-foreground font-mono">
          SEARCH ALL ICS TACTICS, TECHNIQUES & DEFENSIVE COURSES OF ACTION
        </span>
      </div>

      {/* Filters and Search */}
      <div className="space-y-2.5 bg-[#111114] border-2 border-rule p-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[280px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search technique ID (e.g. T0855, T0831, T0814), name, or industrial keyword..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#18181c] border-2 border-rule pl-9 pr-3 py-2 text-xs text-foreground font-mono focus:border-accent outline-none placeholder:text-muted-foreground/60"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none bg-[#18181c] border-2 border-rule px-3 py-2">
            <input
              type="checkbox"
              checked={includeRevoked}
              onChange={(e) => setIncludeRevoked(e.target.checked)}
              className="accent-[#bfff2e] size-3.5"
            />
            <span className="text-[11px] font-bold uppercase">Include Superseded TTPs</span>
          </label>
        </div>

        {/* Tactics buttons */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[10px] text-muted-foreground uppercase font-bold mr-1 flex items-center gap-1">
            <Filter className="size-3" /> TACTIC:
          </span>
          {[
            "ALL",
            "Initial Access",
            "Execution",
            "Persistence",
            "Evasion",
            "Discovery",
            "Lateral Movement",
            "Collection",
            "Impair Process Control",
            "Inhibit Response Function",
            "Impact",
          ].map((tac) => (
            <button
              key={tac}
              type="button"
              onClick={() => setSelectedTactic(tac)}
              className={`px-2 py-1 text-[10px] border uppercase transition-colors cursor-pointer ${
                selectedTactic === tac
                  ? "border-black bg-accent text-black font-bold shadow-comic-sm"
                  : "border-rule bg-[#18181c] text-muted-foreground hover:text-foreground hover:border-accent"
              }`}
            >
              {tac}
            </button>
          ))}
        </div>
      </div>

      {/* Main Expansive 2-Column Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Techniques Tabular List (lg:col-span-6) */}
        <div className="lg:col-span-6 border-2 border-rule bg-[#050508] flex flex-col h-[520px]">
          <div className="border-b-2 border-rule bg-[#121216] px-3 py-2 flex items-center justify-between text-[11px] font-bold text-accent uppercase">
            <span>ICS TECHNIQUE REPOSITORY ({techniques.length} ENTRIES)</span>
            <span className="text-muted-foreground text-[10px]">SELECT TO ANALYZE</span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-rule/60">
            {isLoading ? (
              <div className="p-8 text-center text-muted-foreground text-xs animate-pulse">
                [QUERYING STIX 2.1 CATALOG...]
              </div>
            ) : techniques.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground text-xs">
                [NO MATCHING ICS TECHNIQUES FOUND]
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-[#16161b] text-[10px] text-muted-foreground uppercase border-b-2 border-rule">
                  <tr>
                    <th className="py-2 px-3">TTP ID</th>
                    <th className="py-2 px-3">TECHNIQUE NAME</th>
                    <th className="py-2 px-3">PRIMARY TACTIC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule/40 font-mono text-xs">
                  {techniques.map((tech) => {
                    const isSelected = selectedTechnique?.id === tech.id;
                    return (
                      <tr
                        key={tech.id}
                        onClick={() => setSelectedTechnique(tech)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-accent/15 text-foreground font-bold"
                            : "hover:bg-white/5 text-foreground/80"
                        }`}
                      >
                        <td className="py-2.5 px-3 text-accent font-bold tabular-nums whitespace-nowrap">
                          {tech.externalId || "T0800"}
                          {tech.isRevoked && (
                            <span className="ml-1.5 px-1 py-0.2 bg-warn/20 text-warn text-[8px] border border-warn/40 uppercase">
                              LEGACY
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-semibold">
                          <div className="truncate max-w-[240px] text-foreground">{tech.name}</div>
                        </td>
                        <td className="py-2.5 px-3 text-muted-foreground text-[11px] whitespace-nowrap">
                          {tech.tactics[0] || "ICS Impact"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Right: Technical Inspector & Countermeasures (lg:col-span-6) */}
        <div className="lg:col-span-6 border-2 border-rule bg-[#111114] p-4 sm:p-5 flex flex-col justify-between h-[520px] overflow-y-auto space-y-4">
          {selectedTechnique ? (
            <>
              <div className="space-y-3">
                <div className="flex items-start justify-between border-b-2 border-rule pb-3 gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-accent text-sm sm:text-base font-mono">
                        {selectedTechnique.externalId}
                      </span>
                      {selectedTechnique.isRevoked && (
                        <span className="px-2 py-0.5 bg-warn text-black font-bold text-[9px] uppercase border border-black">
                          REVOKED / SUPERSEDED
                        </span>
                      )}
                    </div>
                    <h4 className="font-display font-bold text-base sm:text-lg text-foreground uppercase mt-0.5">
                      {selectedTechnique.name}
                    </h4>
                  </div>

                  {onSelectTechnique && (
                    <button
                      onClick={() => onSelectTechnique(selectedTechnique)}
                      className="px-3 py-1.5 bg-accent text-black font-bold text-xs uppercase border-2 border-black shadow-comic-sm hover:bg-white transition-all cursor-pointer whitespace-nowrap btn-neo-push"
                    >
                      APPLY TTP →
                    </button>
                  )}
                </div>

                {selectedTechnique.isRevoked && selectedTechnique.revokedBy && (
                  <div className="p-2.5 border-2 border-warn/40 bg-warn/10 text-warn text-xs">
                    <strong>SUPERSEDED NOTE:</strong> This technique was restructured in the ICS
                    matrix and replaced by{" "}
                    <button
                      type="button"
                      onClick={() => {
                        const rep = techniques.find(
                          (t) => t.externalId === selectedTechnique.revokedBy,
                        );
                        if (rep) setSelectedTechnique(rep);
                        else setSearchQuery(selectedTechnique.revokedBy || "");
                      }}
                      className="underline font-bold text-accent cursor-pointer"
                    >
                      {selectedTechnique.revokedBy}
                    </button>
                    .
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-xs border-b border-rule pb-3 font-mono">
                  <div className="bg-black/40 p-2 border border-rule">
                    <span className="text-[9px] text-muted-foreground uppercase block font-bold">
                      PURDUE TACTIC
                    </span>
                    <span className="text-foreground font-semibold">
                      {selectedTechnique.tactics.join(", ")}
                    </span>
                  </div>
                  <div className="bg-black/40 p-2 border border-rule">
                    <span className="text-[9px] text-muted-foreground uppercase block font-bold">
                      TARGET PLATFORMS
                    </span>
                    <span className="text-accent font-semibold">
                      {selectedTechnique.platforms.join(", ") || "Control Server, Field Controller"}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[10px] text-accent uppercase font-bold tracking-wider block">
                    [TECHNICAL EXPLOIT MECHANICS]:
                  </span>
                  <p className="text-xs text-foreground/90 leading-relaxed bg-black/50 p-3 border-2 border-rule">
                    {selectedTechnique.description}
                  </p>
                </div>

                {/* Mitigations */}
                <div className="space-y-2 pt-1 border-t border-rule">
                  <span className="text-[10px] text-accent uppercase font-bold tracking-wider block">
                    [STIX DEFENSIVE COURSES OF ACTION / MITIGATIONS]:
                  </span>
                  {selectedTechnique.mitigations && selectedTechnique.mitigations.length > 0 ? (
                    <div className="space-y-2">
                      {selectedTechnique.mitigations.map((mit, i) => (
                        <div key={i} className="p-2.5 border-2 border-rule bg-black/40 text-xs">
                          <div className="font-bold text-accent flex items-center gap-1.5">
                            <Shield className="size-3" />
                            {mit.name}
                          </div>
                          <p className="text-foreground/80 text-[11px] leading-relaxed mt-1">
                            {mit.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-2.5 border border-rule bg-black/30 text-xs text-muted-foreground">
                      Network air-gapping, controller firmware cryptographic signing, and strict
                      Modbus/DNP3 protocol firewalls apply.
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="m-auto text-center text-muted-foreground text-xs">
              [SELECT A MITRE ATT&CK TECHNIQUE TO INSPECT DETAILS]
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
