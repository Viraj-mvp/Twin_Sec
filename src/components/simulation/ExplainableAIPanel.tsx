/**
 * ExplainableAIPanel.tsx
 *
 * Human-Centric Explainable AI Incident Narrator & Causal Reasoner.
 * Translates complex cyber-physical telemetry into plain English for non-technical
 * stakeholders (plant managers, executives, public) while preserving deep Purdue Model
 * traversal diagnostics for technical engineers.
 */

import React, { useState, useEffect } from "react";
import type { SimEventRecord } from "../../lib/simulation/event-store";
import { explainIncidentAnomaly } from "../../lib/api/adaptive-engine.functions";
import {
  getInstantCausalDiagnosis,
  type CausalExplanation,
} from "../../lib/simulation/causal-diagnosis";
import {
  ShieldCheck,
  AlertTriangle,
  Key,
  EyeOff,
  Flame,
  Zap,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

interface ExplainableAIPanelProps {
  sector: string;
  activeEvent: SimEventRecord | null;
  onRunCommand?: (cmd: string) => void;
}

export function ExplainableAIPanel({ sector, activeEvent, onRunCommand }: ExplainableAIPanelProps) {
  const activeEventKey = activeEvent
    ? `${activeEvent.eventId || "evt"}_${activeEvent.timestamp}`
    : null;
  const [explanation, setExplanation] = useState<CausalExplanation | null>(() =>
    getInstantCausalDiagnosis(sector, activeEvent),
  );
  const [isLlmEnriching, setIsLlmEnriching] = useState<boolean>(false);
  const [showTechnicalDetails, setShowTechnicalDetails] = useState<boolean>(false);

  useEffect(() => {
    if (!activeEvent) {
      setExplanation(null);
      setIsLlmEnriching(false);
      return;
    }

    // Instantly provide deterministic diagnosis in <0.1ms
    const instant = getInstantCausalDiagnosis(sector, activeEvent);
    setExplanation(instant);
    setIsLlmEnriching(true);

    let cancelled = false;

    explainIncidentAnomaly({
      data: {
        sector,
        targetAssetId: activeEvent.sourceAssetId,
        eventTitle: activeEvent.title,
        eventDesc: activeEvent.description,
      },
    })
      .then((res) => {
        if (!cancelled && res?.success && res?.explanation) {
          const llm = res.explanation as {
            summary: string;
            rootCauseNodeId: string;
            causalChainSteps: string[];
            recommendedAction: string;
          };
          setExplanation((prev) => {
            if (!prev) return null;
            return {
              ...prev,
              summary: llm.summary || prev.summary,
              rootCauseNodeId: llm.rootCauseNodeId || prev.rootCauseNodeId,
              causalChainSteps: llm.causalChainSteps?.length
                ? llm.causalChainSteps
                : prev.causalChainSteps,
              recommendedAction: llm.recommendedAction || prev.recommendedAction,
              source: "llm-enriched",
            };
          });
        }
      })
      .catch(() => {
        // Fallback already rendered seamlessly
      })
      .finally(() => {
        if (!cancelled) setIsLlmEnriching(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sector, activeEventKey]);

  return (
    <div className="w-full border-2 border-rule bg-card font-mono rounded-none p-5 sm:p-6 space-y-6 shadow-comic">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between border-b-2 border-rule pb-4 gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="size-2.5 bg-accent animate-ping" />
            <span className="mono-label text-xs text-accent font-bold tracking-widest uppercase">
              EXPLAINABLE AI // INCIDENT STORY & ROOT CAUSE
            </span>
          </div>
          <h4 className="text-base sm:text-lg font-bold font-sans text-foreground">
            Plain-English Incident Breakdown & Causal Investigation
          </h4>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 border border-rule bg-background text-foreground/60">
            {isLlmEnriching
              ? "ENRICHING..."
              : explanation?.source === "llm-enriched"
                ? "AI ENRICHED (LLAMA-3)"
                : "CAUSAL VERIFIED"}
          </span>
          <span className="text-[10px] text-accent font-bold uppercase bg-accent/10 border border-accent/40 px-2 py-0.5">
            ROOT TARGET: {explanation?.rootCauseNodeId || "SUPERVISORY BUS"}
          </span>
        </div>
      </div>

      {!activeEvent && (
        <div className="py-10 text-center border-2 border-dashed border-rule/60 bg-background/50 space-y-2">
          <p className="text-sm font-sans font-medium text-foreground">
            Awaiting Active Incident Telemetry
          </p>
          <p className="text-xs text-foreground/50 max-w-md mx-auto">
            Play the simulation or click any event milestone on the timeline to generate a
            real-time, plain-language incident explanation.
          </p>
        </div>
      )}

      {activeEvent && explanation && (
        <div className="space-y-6">
          {/* 1. THE HUMAN STORY HEADLINE & SUMMARY */}
          <div className="border-2 border-rule bg-[#0d0e14] p-5 space-y-3 shadow-comic-sm">
            <div className="flex items-center justify-between border-b border-rule/40 pb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-accent flex items-center gap-2">
                <AlertTriangle className="size-4 text-warn" />
                WHAT IS HAPPENING RIGHT NOW?
              </span>
              <span className="text-[10px] text-foreground/50">
                FRAME T+{activeEvent.timestamp}s // SECTOR: {sector.toUpperCase()}
              </span>
            </div>

            <h3 className="text-lg sm:text-xl font-sans font-bold text-foreground leading-snug">
              {explanation.humanStory.headline}
            </h3>

            <p className="text-sm sm:text-base font-sans text-foreground/90 leading-relaxed">
              {explanation.humanStory.whatHappened}
            </p>
          </div>

          {/* 2. THE 4-STAGE STORY BREAKDOWN (ACCESSIBLE TO ANY NON-TECHNICAL PERSON) */}
          <div className="space-y-3">
            <span className="mono-label text-[11px] text-foreground/60 uppercase font-bold tracking-wider">
              HOW THE ATTACK UNFOLDED (4-STAGE BREAKDOWN)
            </span>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Stage 1: The Break-In */}
              <div className="border border-rule bg-background p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-warn flex items-center gap-1.5 uppercase">
                    <Key className="size-3.5" />
                    1. The Break-In
                  </span>
                  <span className="text-[10px] text-foreground/40">Infiltration</span>
                </div>
                <p className="text-xs font-sans text-foreground/80 leading-relaxed">
                  {explanation.humanStory.theBreakIn}
                </p>
              </div>

              {/* Stage 2: The Deception */}
              <div className="border border-rule bg-background p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-cyan-400 flex items-center gap-1.5 uppercase">
                    <EyeOff className="size-3.5" />
                    2. The Deception
                  </span>
                  <span className="text-[10px] text-foreground/40">Concealment</span>
                </div>
                <p className="text-xs font-sans text-foreground/80 leading-relaxed">
                  {explanation.humanStory.theDeception}
                </p>
              </div>

              {/* Stage 3: The Physical Hazard */}
              <div className="border border-rule bg-background p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-danger flex items-center gap-1.5 uppercase">
                    <Flame className="size-3.5" />
                    3. The Physical Hazard
                  </span>
                  <span className="text-[10px] text-danger/80">Real Damage</span>
                </div>
                <p className="text-xs font-sans text-foreground/80 leading-relaxed">
                  {explanation.humanStory.thePhysicalDanger}
                </p>
              </div>

              {/* Stage 4: The Defense Move */}
              <div className="border border-rule bg-background p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-accent flex items-center gap-1.5 uppercase">
                    <ShieldCheck className="size-3.5" />
                    4. The Defense Move
                  </span>
                  <span className="text-[10px] text-accent/80">Containment</span>
                </div>
                <p className="text-xs font-sans text-foreground/80 leading-relaxed">
                  {explanation.humanStory.theDefenseMove}
                </p>
              </div>
            </div>
          </div>

          {/* 3. COMMUNITY & REAL-WORLD IMPACT */}
          <div className="border border-rule bg-muted/20 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="space-y-1 max-w-2xl">
              <span className="mono-label text-[10px] text-foreground/60 uppercase font-bold tracking-wider">
                REAL-WORLD COMMUNITY IMPACT & HUMAN SAFETY
              </span>
              <p className="font-sans text-foreground/90 leading-relaxed">
                {explanation.humanStory.communityImpact}
              </p>
            </div>

            {explanation.suggestedCmd && onRunCommand && (
              <button
                type="button"
                onClick={() => onRunCommand(explanation.suggestedCmd!)}
                className="bg-accent text-accent-foreground px-4 py-2.5 font-mono text-xs uppercase font-black hover:bg-white transition-all border-2 border-black shadow-comic-sm cursor-pointer whitespace-nowrap active:translate-x-0.5 active:translate-y-0.5 flex items-center gap-2"
              >
                <Zap className="size-3.5" />
                <span>EXECUTE COUNTERMEASURE [{explanation.suggestedCmd}]</span>
              </button>
            )}
          </div>

          {/* 4. TECHNICAL DETAILS TOGGLE (FOR ENGINEERS & AUDITORS) */}
          <div className="border border-rule bg-background/50">
            <button
              type="button"
              onClick={() => setShowTechnicalDetails(!showTechnicalDetails)}
              className="w-full px-4 py-3 flex items-center justify-between text-xs text-foreground/70 hover:text-foreground hover:bg-card transition-colors cursor-pointer"
            >
              <span className="font-bold uppercase tracking-wider flex items-center gap-2">
                {showTechnicalDetails ? (
                  <ChevronUp className="size-4 text-accent" />
                ) : (
                  <ChevronDown className="size-4" />
                )}
                TECHNICAL DEEP-DIVE: PURDUE MODEL PROPAGATION TRAVERSAL & PROTOCOL APDUS
              </span>
              <span className="text-[10px] text-foreground/40 font-mono">
                {showTechnicalDetails ? "HIDE TECHNICAL DETAILS" : "EXPAND FOR ENGINEERS"}
              </span>
            </button>

            {showTechnicalDetails && (
              <div className="p-4 border-t border-rule space-y-3 text-xs font-mono animate-fade-in">
                <div className="grid grid-cols-1 gap-2">
                  {explanation.causalChainSteps.map((step, idx) => (
                    <div
                      key={idx}
                      className="bg-card border border-rule px-3 py-2 text-foreground/90 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="text-accent font-bold text-xs">0{idx + 1}.</span>
                        <span>{step}</span>
                      </div>
                      <span className="text-[10px] text-foreground/40 hidden sm:inline">
                        Purdue Level {Math.max(0, 4 - idx)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="text-[11px] text-muted-foreground pt-1 flex justify-between">
                  <span>ROOT CAUSE NODE: {explanation.rootCauseNodeId}</span>
                  <span>SOURCE: {explanation.source}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
