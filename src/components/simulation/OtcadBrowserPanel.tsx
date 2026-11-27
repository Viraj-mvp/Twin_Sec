import React, { useState, useEffect, useMemo } from "react";
import { searchOtcadIncidentsFn, getOtcadSummaryFn } from "@/lib/api/otcad.functions";
import type { OtcadAttackRecord, OtcadSummary } from "@/lib/data/otcad/types";
import {
  Database,
  Search,
  Shield,
  ExternalLink,
  Filter,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  History,
} from "lucide-react";

interface OtcadBrowserPanelProps {
  onClose?: () => void;
  onSelectIncident?: (incident: OtcadAttackRecord) => void;
  initialIndustry?: string;
  sector?: string;
  exercise?: any;
  t?: number;
  activeIdx?: number;
  isolatedNodes?: Set<string>;
}

interface ScenarioHistoricalAnalog {
  sector: string;
  incidentName: string;
  year: number;
  industry: string;
  incidentCode: string;
  actor: string;
  attackVector: string;
  targetComponent: string;
  realWorldImpact: string;
  drillComparison: string;
  realWorldResolution: string;
  searchFilterTerm: string;
}

const HISTORICAL_BENCHMARKS: Record<string, ScenarioHistoricalAnalog> = {
  water: {
    sector: "water",
    incidentName: "Oldsmar Water Treatment Facility Cyberattack",
    year: 2021,
    industry: "Water/Waste Water",
    incidentCode: "OTCAD-CASE-084 / OLDSMAR-2021",
    actor: "Unknown Remote Adversary",
    attackVector: "Stale TeamViewer / Remote Access VPN credential reuse",
    targetComponent: "Allen-Bradley CompactLogix PLC & Sodium Hydroxide (Lye) Dosing Loop",
    realWorldImpact:
      "Adversary remotely opened SCADA HMI and modified sodium hydroxide setpoint from 100 ppm to 11,100 ppm (111× increase).",
    realWorldResolution:
      "An attentive plant operator physically observed the mouse cursor moving across the screen and immediately restored the setpoint to 100 ppm. Zero caustic water reached municipal distribution mains.",
    drillComparison:
      "Your active drill models Basin-3 chlorine/lye feed control loops. Air-gap isolation of PLC-DOSE stops the automated feed manipulation before public mains contamination.",
    searchFilterTerm: "Water",
  },
  power: {
    sector: "power",
    incidentName: "Industroyer / CRASHOVERRIDE Ukraine Power Grid Cyberattack",
    year: 2016,
    industry: "Power and Utilities",
    incidentCode: "OTCAD-CASE-042 / INDUSTROYER-2016",
    actor: "Sandworm (Russian GRU Unit 74455)",
    attackVector:
      "Spearphishing, credential theft, and native industrial protocols (IEC 60870-5-104 & IEC 61850)",
    targetComponent: "High-Voltage Substation Transmission Breakers & RTU Telecontrol Loops",
    realWorldImpact:
      "First malware specifically engineered to manipulate electric substation switchgear via native protocols. Forced open transmission breakers across northern Kyiv.",
    realWorldResolution:
      "Blacked out 200 MW of power for ~1 hour. Utility engineers were forced to disconnect WAN links and switch substations into manual mechanical control.",
    drillComparison:
      "Your active drill simulates automated breaker trip cascades. Isolating communication switches severs adversary IEC-104 command packets and contains the grid blackout.",
    searchFilterTerm: "Industroyer",
  },
  "oil-gas": {
    sector: "oil-gas",
    incidentName: "TRITON / TRISIS Petrochemical Safety System Attack",
    year: 2017,
    industry: "Petroleum",
    incidentCode: "OTCAD-CASE-058 / TRITON-2017",
    actor: "Central Scientific Research Institute of Chemistry and Mechanics (CNIIHM)",
    attackVector: "TriStation proprietary protocol exploitation and memory injection",
    targetComponent: "Schneider Electric Triconex Safety Instrumented System (SIS) MP3008",
    realWorldImpact:
      "Nation-state malware designed to overwrite Safety Instrumented Systems logic to disable emergency shutdown (ESD) protections in a petrochemical complex.",
    realWorldResolution:
      "A bug in the adversary's shellcode triggered an inadvertent fail-safe trip, shutting down the plant and alerting engineers before physical damage occurred.",
    drillComparison:
      "Your drill tests reactor vessel pressure limits. Physical air-gap of safety controller communication blocks memory injection and keeps safety trip logic intact.",
    searchFilterTerm: "TRITON",
  },
  manufacturing: {
    sector: "manufacturing",
    incidentName: "Stuxnet Natanz Centrifuge Sabotage",
    year: 2010,
    industry: "Electronic Manufacturing",
    incidentCode: "OTCAD-CASE-001 / STUXNET-2010",
    actor: "Operation Olympic Games (US / Israel)",
    attackVector:
      "Infected USB flash drives bridging physical air-gap, 4 zero-days, Step 7 rootkit",
    targetComponent:
      "Siemens S7-315 and S7-417 PLCs controlling Fararo Paya variable frequency drives",
    realWorldImpact:
      "Secretly accelerated uranium centrifuges to 1,410 Hz then decelerated to 2 Hz while replaying 21 seconds of normal telemetry to SCADA monitors.",
    realWorldResolution:
      "Physically destroyed approximately 1,000 centrifuges via resonance fatigue over 12 months, delaying enrichment capability by 2 years.",
    drillComparison:
      "Your drill tests centrifuge vibration and speed anomalies. Out-of-band physical isolation terminates the malicious frequency cycling.",
    searchFilterTerm: "Stuxnet",
  },
  port: {
    sector: "port",
    incidentName: "Maersk NotPetya Global Logistics Wiper Cyberattack",
    year: 2017,
    industry: "Transportation",
    incidentCode: "OTCAD-CASE-053 / NOTPETYA-2017",
    actor: "Sandworm (Russian GRU Unit 74455)",
    attackVector: "Compromised MeDoc accounting software update, EternalBlue SMB traversal",
    targetComponent: "Terminal Operating System (TOS), Active Directory, Port Gate RFID Servers",
    realWorldImpact:
      "Destructive wiper encrypted 76 port terminals and 4,000 servers within 7 minutes, halting global shipping logistics.",
    realWorldResolution:
      "Maersk reconstructed their entire Active Directory domain from a single offline domain controller in Ghana that was disconnected during a power outage.",
    drillComparison:
      "Your drill tests port gate and crane automation systems. Network segregation prevents lateral wiper traversal from admin networks to container handling PLCs.",
    searchFilterTerm: "Maersk",
  },
  "smart-building": {
    sector: "smart-building",
    incidentName: "Target Corporate HVAC Supply Chain Data Breach",
    year: 2013,
    industry: "Commercial Facility",
    incidentCode: "OTCAD-CASE-029 / TARGET-2013",
    actor: "FIN6 / Cybercrime Syndicate",
    attackVector: "Stolen vendor portal credentials from refrigeration contractor Fazio Mechanical",
    targetComponent: "Facilities Management HVAC Gateway & Enterprise Active Directory Bridge",
    realWorldImpact:
      "Adversary compromised refrigeration vendor laptop, then pivoted through unsegmented corporate facilities network to compromise point-of-sale systems.",
    realWorldResolution:
      "Resulted in theft of 40 million credit card numbers and $202M in cleanup costs; catalyzed mandatory OT/IT network segmentation standards.",
    drillComparison:
      "Your drill tests HVAC chiller and air handling loops. Segmenting building automation controls from IT enterprise prevents lateral infection pivot.",
    searchFilterTerm: "Target",
  },
};

export const OtcadBrowserPanel: React.FC<OtcadBrowserPanelProps> = ({
  onClose,
  onSelectIncident,
  initialIndustry,
  sector = "water",
  exercise,
  t = 0,
  activeIdx = -1,
  isolatedNodes,
}) => {
  const [summary, setSummary] = useState<OtcadSummary | null>(null);
  const [incidents, setIncidents] = useState<OtcadAttackRecord[]>([]);
  const [selectedIncident, setSelectedIncident] = useState<OtcadAttackRecord | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedIndustry, setSelectedIndustry] = useState<string>(initialIndustry || "ALL");
  const [selectedAttackType, setSelectedAttackType] = useState<string>("ALL");
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Active scenario historical precedent benchmark
  const activeBenchmark = useMemo(() => {
    return HISTORICAL_BENCHMARKS[sector] || HISTORICAL_BENCHMARKS["water"];
  }, [sector]);

  // Check if operator intervened in the current simulation
  const hasIntervened = isolatedNodes ? isolatedNodes.size > 0 : false;

  useEffect(() => {
    getOtcadSummaryFn()
      .then((res) => {
        if (res) setSummary(res);
      })
      .catch((err) => console.error("Failed to load OTCAD summary:", err));
  }, []);

  useEffect(() => {
    let mounted = true;
    const delayMs = searchQuery ? 250 : 0;
    const timer = setTimeout(() => {
      if (!mounted) return;
      setIsLoading(true);

      searchOtcadIncidentsFn({
        data: {
          query: searchQuery,
          industry: selectedIndustry === "ALL" ? undefined : selectedIndustry,
          attackType: selectedAttackType === "ALL" ? undefined : selectedAttackType,
        },
      })
        .then((res) => {
          if (mounted && res) {
            setIncidents(res.incidents);
            setIsLoading(false);
            if (res.incidents.length > 0) {
              setSelectedIncident((prev) => prev || res.incidents[0]);
            }
          }
        })
        .catch((err) => {
          console.error("Failed to query OTCAD incidents:", err);
          if (mounted) setIsLoading(false);
        });
    }, delayMs);

    return () => {
      mounted = false;
      clearTimeout(timer);
    };
  }, [searchQuery, selectedIndustry, selectedAttackType]);

  const getSevBadge = (sev?: string) => {
    if (sev === "CRITICAL") return "bg-danger text-black border-black font-bold";
    if (sev === "HIGH") return "bg-warn text-black border-black font-bold";
    return "bg-accent text-black border-black font-bold";
  };

  return (
    <div className="w-full border-2 border-rule bg-[#09090B] text-foreground font-mono text-xs shadow-comic p-4 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between border-b-2 border-rule pb-3 gap-3">
        <div className="flex items-center gap-2.5">
          <span className="size-3 bg-accent inline-block" />
          <div>
            <h3 className="font-display font-bold uppercase tracking-wider text-accent text-base sm:text-lg">
              [02 // OTCAD HISTORICAL ICS/OT CYBERATTACK INCIDENT DOSSIERS]
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Peer-reviewed repository of 127 declassified industrial cyber-physical attacks
              (1982–2024)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {summary && (
            <span className="px-2.5 py-1 bg-card border-2 border-rule text-[10px] text-accent font-bold uppercase">
              {summary.totalIncidents} HISTORIC INCIDENTS ({summary.yearRange.min}–
              {summary.yearRange.max})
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

      {/* SECTION 1: CURRENT SCENARIO HISTORICAL BENCHMARK ANALOG */}
      <div className="border-2 border-accent bg-[#0d0d12] p-4 sm:p-5 space-y-4 shadow-comic-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-2.5">
          <div className="flex items-center gap-2">
            <span className="size-2.5 bg-accent inline-block animate-pulse" />
            <span className="font-display font-bold text-accent text-sm uppercase tracking-wider">
              [CURRENT SCENARIO HISTORICAL BENCHMARK ANALOG //{" "}
              {activeBenchmark.sector.toUpperCase()} RANGE]
            </span>
            <span className="text-[10px] bg-black/60 px-2 py-0.5 border border-rule text-foreground font-bold uppercase">
              {activeBenchmark.incidentCode}
            </span>
          </div>
          <span className="text-[10px] font-mono text-muted-foreground">
            1:1 REAL-WORLD INDUSTRIAL PRECEDENT BENCHMARK
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Precedent Overview */}
          <div className="lg:col-span-7 space-y-2.5">
            <div>
              <div className="text-[10px] text-muted-foreground uppercase font-bold flex items-center gap-2">
                <span>
                  {activeBenchmark.year} · {activeBenchmark.industry}
                </span>
                <span>·</span>
                <span className="text-warn font-semibold">ATTRIBUTED: {activeBenchmark.actor}</span>
              </div>
              <h4 className="font-display font-bold text-base sm:text-lg text-foreground uppercase mt-0.5">
                {activeBenchmark.incidentName}
              </h4>
            </div>

            <div className="bg-black/50 p-3 border border-rule space-y-2 text-xs">
              <div>
                <strong className="text-accent uppercase text-[10px] block font-mono">
                  [ATTACK VECTOR & TARGET]:
                </strong>
                <p className="text-foreground/90 mt-0.5 leading-snug">
                  <span className="text-warn">{activeBenchmark.attackVector}</span> targeting{" "}
                  <span className="text-accent">{activeBenchmark.targetComponent}</span>.
                </p>
              </div>
              <div>
                <strong className="text-accent uppercase text-[10px] block font-mono">
                  [REAL-WORLD KINETIC CONSEQUENCE]:
                </strong>
                <p className="text-foreground/90 mt-0.5 leading-snug">
                  {activeBenchmark.realWorldImpact}
                </p>
              </div>
              <div>
                <strong className="text-accent uppercase text-[10px] block font-mono">
                  [HISTORICAL MITIGATION & LESSON]:
                </strong>
                <p className="text-foreground/80 mt-0.5 leading-snug">
                  {activeBenchmark.realWorldResolution}
                </p>
              </div>
            </div>
          </div>

          {/* Real-World vs Current Drill Comparison Card */}
          <div className="lg:col-span-5 flex flex-col justify-between border-2 border-rule bg-black/60 p-3.5 space-y-3">
            <div className="space-y-2">
              <span className="text-[10px] text-accent uppercase font-bold tracking-wider block border-b border-rule pb-1">
                [DRILL VS REAL-WORLD BENCHMARK]
              </span>
              <p className="text-xs text-foreground/90 leading-relaxed">
                {activeBenchmark.drillComparison}
              </p>
              <div className="p-2.5 border border-rule bg-black/80 font-mono text-xs">
                <span className="text-[9px] text-muted-foreground uppercase block font-bold">
                  OPERATOR DRILL PERFORMANCE
                </span>
                <span
                  className={`font-bold block mt-1 ${hasIntervened ? "text-accent" : "text-warn"}`}
                >
                  {hasIntervened
                    ? `[✓] AIR-GAP INTERVENTION APPLIED (${isolatedNodes?.size ?? 1} ASSET ISOLATED)`
                    : "[!] ACTIVE DRIFT (PARALLELING REAL-WORLD UNMITIGATED CRISIS)"}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setSearchQuery(activeBenchmark.searchFilterTerm);
                const found = incidents.find((i) =>
                  i.name.toLowerCase().includes(activeBenchmark.searchFilterTerm.toLowerCase()),
                );
                if (found) {
                  setSelectedIncident(found);
                  if (onSelectIncident) onSelectIncident(found);
                }
              }}
              className="w-full py-2 bg-accent text-black font-bold text-xs uppercase border-2 border-black shadow-comic-sm hover:bg-white transition-all cursor-pointer flex items-center justify-center gap-1.5 btn-neo-push"
            >
              <span>FILTER OTCAD DOSSIER FOR THIS PRECEDENT</span>
              <ChevronRight className="size-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* SECTION 2: ALL DECLASSIFIED OTCAD INCIDENT DOSSIERS (127 CASES) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t-2 border-rule">
        <div className="flex items-center gap-2">
          <span className="size-2 bg-muted-foreground inline-block" />
          <span className="font-display font-bold text-foreground text-sm uppercase tracking-wider">
            [ALL DECLASSIFIED OTCAD INCIDENT DOSSIERS // 127 CASES]
          </span>
        </div>
        <span className="text-[10px] text-muted-foreground font-mono">
          SEARCH, FILTER AND ANALYZE 4 DECADES OF PEER-REVIEWED OT ATTACKS
        </span>
      </div>

      {/* Filter and Search Bar */}
      <div className="space-y-2.5 bg-[#111114] border-2 border-rule p-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search incident name, targeted PLC/RTU, adversary group, or physical consequence..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#18181c] border-2 border-rule pl-9 pr-3 py-2 text-xs text-foreground font-mono focus:border-accent outline-none placeholder:text-muted-foreground/60"
          />
        </div>

        {/* Industry chips */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[10px] text-muted-foreground uppercase font-bold mr-1 flex items-center gap-1">
            <Filter className="size-3" /> SECTOR:
          </span>
          {[
            "ALL",
            "Power and Utilities",
            "Water/Waste Water",
            "Petroleum",
            "Transportation",
            "Electronic Manufacturing",
            "Chemical",
            "Automotive",
          ].map((ind) => (
            <button
              key={ind}
              type="button"
              onClick={() => setSelectedIndustry(ind)}
              className={`px-2.5 py-1 text-[10px] border uppercase transition-colors cursor-pointer ${
                selectedIndustry === ind
                  ? "border-black bg-accent text-black font-bold shadow-comic-sm"
                  : "border-rule bg-[#18181c] text-muted-foreground hover:text-foreground hover:border-accent"
              }`}
            >
              {ind}
            </button>
          ))}
        </div>
      </div>

      {/* Expansive Full-Width Master-Detail Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Tabular Incident Ledger (lg:col-span-7) */}
        <div className="lg:col-span-7 border-2 border-rule bg-[#050508] flex flex-col h-[520px]">
          <div className="border-b-2 border-rule bg-[#121216] px-3 py-2 flex items-center justify-between text-[11px] font-bold text-accent uppercase">
            <span>INCIDENT ARCHIVE ({incidents.length} MATCHES)</span>
            <span className="text-muted-foreground text-[10px]">CLICK ROW TO INSPECT DOSSIER</span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-rule/60">
            {isLoading ? (
              <div className="p-8 text-center text-muted-foreground text-xs animate-pulse">
                [LOADING OTCAD HISTORICAL RECORDS...]
              </div>
            ) : incidents.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground text-xs">
                [NO MATCHING OT CYBER INCIDENTS FOUND]
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-[#16161b] text-[10px] text-muted-foreground uppercase border-b-2 border-rule">
                  <tr>
                    <th className="py-2 px-3">YEAR</th>
                    <th className="py-2 px-3">SECTOR</th>
                    <th className="py-2 px-3">INCIDENT / TARGET</th>
                    <th className="py-2 px-3">SEVERITY</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule/40 font-mono text-xs">
                  {incidents.map((inc) => {
                    const isSelected = selectedIncident?.guid === inc.guid;
                    return (
                      <tr
                        key={inc.guid}
                        onClick={() => setSelectedIncident(inc)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-accent/15 text-foreground font-bold"
                            : "hover:bg-white/5 text-foreground/80"
                        }`}
                      >
                        <td className="py-2.5 px-3 text-accent font-bold tabular-nums whitespace-nowrap">
                          {inc.year}
                        </td>
                        <td className="py-2.5 px-3 text-muted-foreground text-[11px] whitespace-nowrap">
                          {inc.industry}
                        </td>
                        <td className="py-2.5 px-3 font-semibold">
                          <div className="truncate max-w-[260px] text-foreground">{inc.name}</div>
                          <div className="text-[10px] text-muted-foreground truncate max-w-[260px]">
                            {inc.attackType}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 text-[9px] border uppercase ${getSevBadge(inc.severity)}`}
                          >
                            {inc.severity || "HIGH"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Right: Technical Dossier Inspector (lg:col-span-5) */}
        <div className="lg:col-span-5 border-2 border-rule bg-[#111114] p-4 sm:p-5 flex flex-col justify-between h-[520px] overflow-y-auto space-y-4">
          {selectedIncident ? (
            <>
              <div className="space-y-3">
                <div className="flex items-start justify-between border-b-2 border-rule pb-3 gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-accent text-xs">
                        {selectedIncident.year} // {selectedIncident.industry.toUpperCase()}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[9px] border uppercase ${getSevBadge(selectedIncident.severity)}`}
                      >
                        {selectedIncident.severity || "HIGH"}
                      </span>
                    </div>
                    <h4 className="font-display font-bold text-base sm:text-lg text-foreground uppercase mt-1">
                      {selectedIncident.name}
                    </h4>
                  </div>

                  {onSelectIncident && (
                    <button
                      onClick={() => onSelectIncident(selectedIncident)}
                      className="px-3 py-1.5 bg-accent text-black font-bold text-xs uppercase border-2 border-black shadow-comic-sm hover:bg-white transition-all cursor-pointer whitespace-nowrap btn-neo-push"
                    >
                      LOAD CASE →
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs border-b border-rule pb-3 font-mono">
                  <div className="bg-black/40 p-2 border border-rule">
                    <span className="text-[9px] text-muted-foreground uppercase block font-bold">
                      ATTACK VECTOR
                    </span>
                    <span className="text-foreground font-semibold">
                      {selectedIncident.attackType}
                    </span>
                  </div>
                  <div className="bg-black/40 p-2 border border-rule">
                    <span className="text-[9px] text-muted-foreground uppercase block font-bold">
                      TARGET COMPONENT
                    </span>
                    <span className="text-accent font-semibold">
                      {selectedIncident.targetComponent || "SCADA / PLC / RTU"}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[10px] text-accent uppercase font-bold tracking-wider block">
                    [PHYSICAL & OPERATIONAL CONSEQUENCE]:
                  </span>
                  <p className="text-xs text-foreground/90 leading-relaxed bg-black/50 p-3 border-2 border-rule">
                    {selectedIncident.consequence}
                  </p>
                </div>

                {selectedIncident.mitreTechniques &&
                  selectedIncident.mitreTechniques.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">
                        CORRELATED MITRE ICS TTPS:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedIncident.mitreTechniques.map((tid) => (
                          <span
                            key={tid}
                            className="px-2 py-0.5 border border-accent bg-accent/10 text-accent font-mono text-[10px] font-bold"
                          >
                            {tid}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
              </div>

              {selectedIncident.sources && selectedIncident.sources.length > 0 && (
                <div className="pt-3 border-t border-rule text-[11px] space-y-1">
                  <span className="text-[9px] text-muted-foreground uppercase block font-bold">
                    VERIFIED RESEARCH SOURCES:
                  </span>
                  <ul className="space-y-1 text-muted-foreground font-mono">
                    {selectedIncident.sources.slice(0, 3).map((src, i) => (
                      <li key={i} className="truncate">
                        {src.startsWith("http") ? (
                          <a
                            href={src}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-accent hover:underline flex items-center gap-1"
                          >
                            <ExternalLink className="size-3 shrink-0" />
                            <span className="truncate">{src}</span>
                          </a>
                        ) : (
                          <span>{src}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : (
            <div className="m-auto text-center text-muted-foreground text-xs">
              [SELECT AN INCIDENT ROW TO INSPECT TECHNICAL DOSSIER]
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
