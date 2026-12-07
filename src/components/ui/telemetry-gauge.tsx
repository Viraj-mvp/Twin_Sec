export interface TelemetryGaugeProps {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  crit: number;
  invert?: boolean;
  decimals?: number;
}

export function TelemetryGauge({
  label,
  unit,
  value,
  min,
  max,
  crit,
  invert = false,
  decimals = 2,
}: TelemetryGaugeProps) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  const alarm = invert ? value <= crit : value >= crit;
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between font-mono text-[10px]">
        <span className="text-foreground/60">{label}</span>
        <span
          className={`text-xs sm:text-sm font-bold tabular-nums ${
            alarm ? "text-danger" : "text-foreground"
          }`}
        >
          {value.toFixed(decimals)}
          <span className="text-[10px] text-foreground/50 ml-0.5">{unit}</span>
        </span>
      </div>
      <div className="h-2 bg-muted overflow-hidden relative border border-rule">
        <div
          className={`h-full transition-all duration-150 ${alarm ? "bg-danger" : "bg-accent"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
