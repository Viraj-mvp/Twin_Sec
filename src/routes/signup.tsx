import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import React, { useRef, useState } from "react";
import {
  ArrowLeft,
  AlertCircle,
  Key,
  FolderLock,
  Stamp,
  Shuffle,
  CheckCircle2,
  Eye,
  EyeOff,
} from "lucide-react";
import { generateUniqueCallsign, registerOperator } from "@/lib/api/auth.functions";
import { syncGuestTrainingRuns } from "@/lib/api/training.functions";
import { getGuestRuns, clearGuestRuns } from "@/lib/guest-store";
import { saveLocalSession } from "@/lib/auth-store";
import { useOperator } from "@/contexts/OperatorContext";
import { TwinSecLogo } from "@/components/branding/TwinSecLogo";
import { CyberNetworkCanvas } from "@/components/canvas/CyberNetworkCanvas";
import { log } from "@/lib/logger";
import { CyberRadarCanvas } from "@/components/canvas/CyberRadarCanvas";

export const Route = createFileRoute("/signup")({
  validateSearch: (search: Record<string, unknown>): { from?: string } => ({
    from: typeof search.from === "string" ? search.from : undefined,
  }),
  head: () => ({
    meta: [
      { title: "TwinSec — Classified Operator Dossier Registration" },
      {
        name: "description",
        content:
          "Initialize a new encrypted TwinSec operator dossier and assign security clearance level.",
      },
    ],
  }),
  component: SignupPage,
});

function SignupPage() {
  const navigate = useNavigate();
  const searchParams = useSearch({ from: "/signup" });
  const { from } = searchParams;
  const { refresh } = useOperator();

  // Dossier Registration Form State
  const [callsign, setCallsign] = useState("");
  const [fullName, setFullName] = useState("");
  const [organization, setOrganization] = useState("");
  const [operatorTrack, setOperatorTrack] = useState<"blue-team" | "red-team" | "ot-researcher">(
    "blue-team",
  );
  const [email, setEmail] = useState("");
  const [clearance] = useState("RESTRICTED · OPERATOR LEVEL");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [isGeneratingCallsign, setIsGeneratingCallsign] = useState(false);
  const [callsignGenerated, setCallsignGenerated] = useState(false);
  const usedCallsignsRef = useRef<Set<string>>(new Set());

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const buildLocalFallbackCallsign = (): string => {
    const prefixes = [
      "APEX",
      "ATLAS",
      "CIPHER",
      "COBALT",
      "CYBER",
      "DELTA",
      "ECHO",
      "FALCON",
      "GHOST",
      "GRID",
      "HELIX",
      "IRON",
      "KINETIC",
      "NEXUS",
      "NOVA",
      "ONYX",
      "ORION",
      "PHANTOM",
      "PULSE",
      "SCADA",
      "SHADOW",
      "SPECTER",
      "VECTOR",
      "VORTEX",
    ];
    const roots = ["ARC", "CORE", "EDGE", "FLUX", "GATE", "NODE", "RELAY", "SENTRY", "VIPER"];
    for (let i = 0; i < 20; i++) {
      const p = prefixes[Math.floor(Math.random() * prefixes.length)];
      const r = roots[Math.floor(Math.random() * roots.length)];
      const randBytes = crypto.getRandomValues(new Uint8Array(2));
      const hex = Array.from(randBytes, (b) => b.toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase();
      const candidate = `${p}_${r}_${hex}`.slice(0, 20);
      if (!usedCallsignsRef.current.has(candidate)) {
        return candidate;
      }
    }
    return `OP_${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  };

  // Generate DB-verified, non-repeating Tactical Callsign
  const handleGenerateCallsign = async () => {
    setIsGeneratingCallsign(true);
    setErrorMsg(null);
    try {
      const res = await generateUniqueCallsign({
        data: { exclude: Array.from(usedCallsignsRef.current) },
      });
      const generated = res.callsign.toUpperCase();
      usedCallsignsRef.current.add(generated);
      setCallsign(generated);
      setCallsignGenerated(true);
    } catch {
      const fallback = buildLocalFallbackCallsign();
      usedCallsignsRef.current.add(fallback);
      setCallsign(fallback);
      setCallsignGenerated(true);
    } finally {
      setIsGeneratingCallsign(false);
    }
  };

  const passwordRules = [
    { label: "12+ CHARS", met: password.length >= 12 },
    { label: "UPPERCASE", met: /[A-Z]/.test(password) },
    { label: "LOWERCASE", met: /[a-z]/.test(password) },
    { label: "DIGIT", met: /[0-9]/.test(password) },
    { label: "SYMBOL", met: /[^A-Za-z0-9]/.test(password) },
  ];
  const passwordRulesMet = passwordRules.filter((r) => r.met).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanCallsign = callsign.trim();
    const cleanFullName = fullName.trim();
    const cleanOrganization = organization.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (!cleanCallsign) {
      setErrorMsg("Callsign is required for dossier initialization.");
      return;
    }
    if (cleanFullName.length < 2) {
      setErrorMsg("Operator full name (at least 2 characters) is required.");
      return;
    }
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setErrorMsg("A valid operator email address is required.");
      return;
    }
    if (cleanPassword.length < 12) {
      setErrorMsg("Password sequence key must be at least 12 characters.");
      return;
    }
    if (
      !/[A-Z]/.test(cleanPassword) ||
      !/[a-z]/.test(cleanPassword) ||
      !/[0-9]/.test(cleanPassword) ||
      !/[^A-Za-z0-9]/.test(cleanPassword)
    ) {
      setErrorMsg("Password must include uppercase, lowercase, digit, and special character.");
      return;
    }
    if (confirmPassword.trim() !== cleanPassword) {
      setErrorMsg("Sequence key confirmation mismatch. Verify keys.");
      return;
    }
    if (!acceptedTerms) {
      setErrorMsg("You must acknowledge the authorized cyber-physical range terms.");
      return;
    }

    setIsSubmitting(true);
    try {
      const assignedBadge = `OP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      const regRes = await registerOperator({
        data: {
          callsign: cleanCallsign,
          fullName: cleanFullName,
          organization: cleanOrganization,
          operatorTrack,
          acceptedTerms: true,
          email: cleanEmail,
          badgeId: assignedBadge,
          clearance,
          password: cleanPassword,
        },
      });

      saveLocalSession({
        callsign: regRes.operator.callsign,
        badgeId: regRes.operator.badgeId || "OP-0000",
        clearance: regRes.operator.clearance || "RESTRICTED · OPERATOR LEVEL",
        loggedIn: true,
      });

      // Claim & sync any existing local guest runs to the newly registered operator
      try {
        const localRuns = getGuestRuns();
        if (localRuns.length > 0) {
          await syncGuestTrainingRuns({ data: { runs: localRuns } });
          clearGuestRuns();
        }
      } catch (e) {
        log.error("Failed to sync guest runs on operator registration:", e);
      }

      await refresh();
      const dest =
        from && typeof from === "string" && !from.includes("/login") && !from.includes("/signup")
          ? from
          : "/dashboard";
      navigate({ to: dest as never });
    } catch (err: unknown) {
      log.error("Dossier registration failed:", err);
      setErrorMsg(err instanceof Error ? err.message : "Operator dossier registration failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="h-screen w-screen bg-[#09090B] text-black flex items-center justify-center relative p-3 sm:p-4 lg:p-6 select-none overflow-hidden font-mono">
      {/* Interactive 60fps SCADA Cyber Radar Background (0 KB download) */}
      <CyberRadarCanvas className="opacity-60" />
      <CyberNetworkCanvas className="opacity-30" />
      <div className="absolute inset-0 grid-bg opacity-30 pointer-events-none z-0" />
      <div className="absolute inset-0 scanline opacity-30 pointer-events-none z-0" />

      {/* CLASSIFIED DOSSIER FOLDER CARD */}
      <main className="relative z-10 w-full max-w-4xl max-h-[92vh] bg-[#F5F3E7] border-4 border-black shadow-[12px_12px_0px_0px_#000000] p-4 sm:p-5 lg:p-8 space-y-4 overflow-y-auto flex flex-col justify-between">
        {/* Top Folder Tab Header & Stamped Badges */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-3 border-black pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate({ to: "/login", search: { from } as never })}
              className="bg-black text-[#F5F3E7] hover:bg-[#BFFF2E] hover:text-black transition-colors px-3 py-1.5 font-mono text-[11px] font-black uppercase border-2 border-black flex items-center gap-2 shadow-[2px_2px_0px_0px_#000000] cursor-pointer"
            >
              <ArrowLeft className="size-3.5" />
              <span>SIGN-IN HERE →</span>
            </button>
          </div>

          {/* Rotated Stamped Security Badge */}
          <div className="flex items-center gap-2">
            <span className="bg-[#F59E0B] text-black font-black text-[10px] uppercase px-2.5 py-0.5 border border-black shadow-[2px_2px_0px_0px_#000000] transform -rotate-1">
              ★ CLASSIFIED DOSSIER FILE
            </span>
            <span className="bg-red-500 text-white font-black text-[10px] uppercase px-2.5 py-0.5 border border-black shadow-[2px_2px_0px_0px_#000000] transform rotate-1">
              RESTRICTED // LEVEL 4
            </span>
          </div>
        </div>

        {/* Dossier Header & Prominent Logo */}
        <div className="space-y-1.5">
          <div>
            <TwinSecLogo showWordmark variant="light" size={38} />
          </div>
          <div className="flex items-center gap-2 pt-1">
            <FolderLock className="size-7 text-black shrink-0" />
            <h1 className="display text-2xl sm:text-3xl lg:text-4xl text-black uppercase tracking-wide leading-none">
              INITIALIZE OPERATOR DOSSIER
            </h1>
          </div>
        </div>

        {/* Registration Error Notification */}
        {errorMsg && (
          <div className="border-3 border-black bg-red-500/20 p-4 font-mono text-xs text-red-900 font-bold flex items-start gap-3 shadow-[4px_4px_0px_0px_#EF4444]">
            <AlertCircle className="size-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <span className="block font-black text-xs uppercase tracking-wider">
                DOSSIER REGISTRATION ERROR
              </span>
              <span className="text-[11px] font-bold">{errorMsg}</span>
            </div>
          </div>
        )}

        {/* CLASSIFIED DOSSIER FORM */}
        <form onSubmit={handleSubmit} className="space-y-4 font-mono text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Left Column: Operator Credentials */}
            <div className="space-y-3 bg-white border-3 border-black p-4 shadow-[4px_4px_0px_0px_#000000]">
              <div className="flex items-center justify-between border-b-2 border-black pb-2">
                <span className="bg-black text-[#F5F3E7] font-black text-[10px] uppercase tracking-widest px-2 py-0.5 border border-black shadow-[1px_1px_0px_0px_#000000]">
                  01 // CREDENTIAL SPECIFICATIONS
                </span>
                <Stamp className="size-3.5 text-black" />
              </div>

              {/* Callsign Input with DB-Verified Non-Repeating Generator */}
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="signup-cs"
                    className="mono-label block text-[9px] font-black text-black uppercase"
                  >
                    OPERATOR CALLSIGN *
                  </label>
                  <div className="flex items-center gap-1.5">
                    {callsignGenerated && callsign && (
                      <span className="font-mono text-[8px] font-black bg-emerald-200 text-emerald-950 px-1.5 py-0.5 border border-black uppercase">
                        UNIQUE
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={handleGenerateCallsign}
                      disabled={isGeneratingCallsign || isSubmitting}
                      className="font-mono text-[9px] font-black bg-[#BFFF2E] text-black px-1.5 py-0.5 border border-black uppercase shadow-[1px_1px_0px_0px_#000000] hover:bg-lime-400 cursor-pointer flex items-center gap-1 disabled:opacity-50"
                    >
                      <Shuffle className="size-2.5" />
                      {isGeneratingCallsign ? "GENERATING..." : "GENERATE"}
                    </button>
                  </div>
                </div>
                <input
                  id="signup-cs"
                  type="text"
                  value={callsign}
                  onChange={(e) => {
                    setCallsign(e.target.value);
                    setCallsignGenerated(false);
                  }}
                  placeholder="e.g. CYBER_VIPER_7A4F"
                  required
                  minLength={3}
                  maxLength={20}
                  disabled={isSubmitting}
                  className="w-full border-3 border-black bg-[#F5F3E7] px-3 py-2 font-mono text-xs text-black font-extrabold placeholder:text-zinc-500 outline-none focus:border-black focus:bg-amber-100/50 transition-colors shadow-[2px_2px_0px_0px_#000000] disabled:opacity-50"
                />
              </div>

              {/* Operator Full Name */}
              <div className="space-y-1">
                <label
                  htmlFor="signup-fullname"
                  className="mono-label block text-[9px] font-black text-black uppercase"
                >
                  OPERATOR FULL NAME *
                </label>
                <input
                  id="signup-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Alex Mercer"
                  required
                  minLength={2}
                  maxLength={80}
                  disabled={isSubmitting}
                  className="w-full border-3 border-black bg-[#F5F3E7] px-3 py-2 font-mono text-xs text-black font-extrabold placeholder:text-zinc-500 outline-none focus:border-black focus:bg-amber-100/50 transition-colors shadow-[2px_2px_0px_0px_#000000] disabled:opacity-50"
                />
              </div>

              {/* Organization / Unit */}
              <div className="space-y-1">
                <label
                  htmlFor="signup-org"
                  className="mono-label block text-[9px] font-black text-black uppercase"
                >
                  ORGANIZATION / LAB / UNIT
                </label>
                <input
                  id="signup-org"
                  type="text"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  placeholder="e.g. Purdue OT Security Lab (Optional)"
                  maxLength={100}
                  disabled={isSubmitting}
                  className="w-full border-3 border-black bg-[#F5F3E7] px-3 py-2 font-mono text-xs text-black font-extrabold placeholder:text-zinc-500 outline-none focus:border-black focus:bg-amber-100/50 transition-colors shadow-[2px_2px_0px_0px_#000000] disabled:opacity-50"
                />
              </div>

              {/* Email Address */}
              <div className="space-y-1">
                <label
                  htmlFor="signup-email"
                  className="mono-label block text-[9px] font-black text-black uppercase"
                >
                  REGISTRAR EMAIL ADDRESS *
                </label>
                <input
                  id="signup-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@twinsec.io"
                  required
                  disabled={isSubmitting}
                  className="w-full border-3 border-black bg-[#F5F3E7] px-3 py-2 font-mono text-xs text-black font-extrabold placeholder:text-zinc-500 outline-none focus:border-black focus:bg-amber-100/50 transition-colors shadow-[2px_2px_0px_0px_#000000] disabled:opacity-50"
                />
              </div>

              {/* Operational Track */}
              <div className="space-y-1">
                <label
                  htmlFor="signup-track"
                  className="mono-label block text-[9px] font-black text-black uppercase"
                >
                  OPERATIONAL TRACK *
                </label>
                <select
                  id="signup-track"
                  value={operatorTrack}
                  onChange={(e) =>
                    setOperatorTrack(e.target.value as "blue-team" | "red-team" | "ot-researcher")
                  }
                  disabled={isSubmitting}
                  className="w-full border-3 border-black bg-[#F5F3E7] px-3 py-2 font-mono text-xs text-black font-extrabold outline-none focus:border-black focus:bg-amber-100/50 transition-colors shadow-[2px_2px_0px_0px_#000000] disabled:opacity-50 cursor-pointer"
                >
                  <option value="blue-team">BLUE TEAM (OT DEFENDER / SOC)</option>
                  <option value="red-team">RED TEAM (ICS ADVERSARY EMULATION)</option>
                  <option value="ot-researcher">OT ENGINEER / ACADEMIC RESEARCHER</option>
                </select>
              </div>
            </div>

            {/* Right Column: Key Hardening & Clearance */}
            <div className="space-y-3 bg-white border-3 border-black p-4 shadow-[4px_4px_0px_0px_#000000]">
              <div className="flex items-center justify-between border-b-2 border-black pb-2">
                <span className="bg-[#F59E0B] text-black font-black text-[10px] uppercase tracking-widest px-2 py-0.5 border border-black shadow-[1px_1px_0px_0px_#000000]">
                  02 // KEY HARDENING &amp; CLEARANCE
                </span>
                <Key className="size-3.5 text-black" />
              </div>

              {/* Security Clearance Provisioning */}
              <div className="space-y-1">
                <label
                  htmlFor="signup-clearance"
                  className="mono-label block text-[9px] font-black text-black uppercase"
                >
                  SECURITY CLEARANCE TIER
                </label>
                <div
                  id="signup-clearance"
                  className="w-full border-3 border-black bg-stone-100 px-3 py-2 font-mono text-xs text-black font-extrabold flex items-center justify-between shadow-[2px_2px_0px_0px_#000000]"
                >
                  <span className="tracking-wider">RESTRICTED · OPERATOR LEVEL</span>
                  <span className="bg-[#BFFF2E] text-black text-[9px] px-1.5 py-0.5 border border-black font-black uppercase shadow-[1px_1px_0px_0px_#000000]">
                    INITIAL TIER
                  </span>
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="signup-pwd"
                    className="mono-label block text-[9px] font-black text-black uppercase"
                  >
                    SEQUENCE KEY (PASSWORD) *
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="font-mono text-[9px] font-black text-zinc-700 hover:text-black uppercase flex items-center gap-1 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="size-3" /> : <Eye className="size-3" />}
                    <span>{showPassword ? "HIDE" : "SHOW"}</span>
                  </button>
                </div>
                <input
                  id="signup-pwd"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  required
                  minLength={12}
                  disabled={isSubmitting}
                  className="w-full border-3 border-black bg-[#F5F3E7] px-3 py-2 font-mono text-xs text-black font-extrabold placeholder:text-zinc-500 outline-none focus:border-black focus:bg-amber-100/50 transition-colors shadow-[2px_2px_0px_0px_#000000] disabled:opacity-50"
                />
              </div>

              {/* Confirm Password */}
              <div className="space-y-1">
                <label
                  htmlFor="signup-confirm"
                  className="mono-label block text-[9px] font-black text-black uppercase"
                >
                  CONFIRM SEQUENCE KEY *
                </label>
                <input
                  id="signup-confirm"
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••••"
                  required
                  minLength={12}
                  disabled={isSubmitting}
                  className="w-full border-3 border-black bg-[#F5F3E7] px-3 py-2 font-mono text-xs text-black font-extrabold placeholder:text-zinc-500 outline-none focus:border-black focus:bg-amber-100/50 transition-colors shadow-[2px_2px_0px_0px_#000000] disabled:opacity-50"
                />
              </div>

              {/* Key Entropy & Rule Checklist (aligned with backend Zod rules) */}
              <div className="bg-[#F5F3E7] border-2 border-black p-2.5 space-y-2">
                <div className="flex items-center justify-between text-[9px] font-black uppercase">
                  <span>KEY ENTROPY SCORE</span>
                  <span
                    className={
                      passwordRulesMet === 5
                        ? "text-emerald-700 font-extrabold"
                        : "text-amber-700 font-extrabold"
                    }
                  >
                    {passwordRulesMet === 5
                      ? "OPTIMAL HARDENING"
                      : `${passwordRulesMet}/5 REQUIREMENTS MET`}
                  </span>
                </div>
                <div className="h-1.5 bg-white border border-black overflow-hidden flex">
                  <div
                    className={`h-full transition-all duration-300 ${
                      passwordRulesMet === 5
                        ? "w-full bg-emerald-500"
                        : passwordRulesMet >= 3
                          ? "w-2/3 bg-amber-400"
                          : "w-1/3 bg-red-400"
                    }`}
                  />
                </div>
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {passwordRules.map((rule) => (
                    <span
                      key={rule.label}
                      className={`text-[8px] font-black px-1.5 py-0.5 border border-black ${
                        rule.met ? "bg-[#BFFF2E] text-black" : "bg-white text-zinc-500"
                      }`}
                    >
                      {rule.met ? "✓ " : "· "}
                      {rule.label}
                    </span>
                  ))}
                </div>
              </div>

              {/* Authorized Range Terms */}
              <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  disabled={isSubmitting}
                  className="mt-0.5 size-4 accent-black border-2 border-black cursor-pointer shrink-0"
                />
                <span className="text-[10px] font-mono font-bold text-zinc-800 leading-snug">
                  I acknowledge TwinSec is an authorized cyber-physical training range and agree to
                  operate strictly within simulated environments. *
                </span>
              </label>
            </div>
          </div>

          {/* High-Contrast Warning Amber Submit Button */}
          <div className="pt-1">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-[#F59E0B] text-black border-3 border-black py-3 font-mono text-xs font-black uppercase tracking-widest shadow-[6px_6px_0px_0px_#000000] hover:-translate-x-1 hover:-translate-y-1 hover:shadow-[8px_8px_0px_0px_#000000] active:translate-x-0 active:translate-y-0 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <span className="size-3 bg-black animate-ping" />
                  <span>COMMITTING DOSSIER TRANSACTION...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="size-4 text-black" />
                  <span>INITIALIZE OPERATOR DOSSIER &amp; GRANT CLEARANCE →</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Footer */}
        <footer className="flex items-center justify-between border-t-3 border-black pt-4 font-mono text-[10px] text-zinc-700 font-bold">
          <button
            type="button"
            onClick={() => navigate({ to: "/" })}
            className="hover:text-black uppercase tracking-wider transition-colors font-black flex items-center gap-1"
          >
            ← RETURN TO LANDING
          </button>
          <span className="bg-black text-[#F5F3E7] px-2 py-0.5 border border-black font-black">
            CLASSIFIED // TWINSEC v1.0.0
          </span>
        </footer>
      </main>
    </div>
  );
}
