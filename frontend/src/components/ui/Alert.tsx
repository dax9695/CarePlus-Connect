import React from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
} from "lucide-react";

export type SemanticTone = "ok" | "warn" | "err" | "info";

const TONE_MAP: Record<
  SemanticTone,
  { cls: string; icon: typeof CheckCircle2; role: "status" | "alert" }
> = {
  ok: { cls: "pill-ok", icon: CheckCircle2, role: "status" },
  warn: { cls: "pill-warn", icon: AlertTriangle, role: "status" },
  err: { cls: "pill-err", icon: AlertCircle, role: "alert" },
  info: { cls: "pill-info", icon: Info, role: "status" },
};

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: SemanticTone;
  title?: string;
}

export function Alert({
  tone = "info",
  title,
  children,
  className = "",
  ...props
}: AlertProps) {
  const cfg = TONE_MAP[tone];
  const Icon = cfg.icon;
  return (
    <div
      role={cfg.role}
      className={`${cfg.cls} flex items-start gap-3 rounded-xl px-4 py-3 text-sm ${className}`.trim()}
      {...props}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-0.5">
        {title && <p className="font-semibold">{title}</p>}
        <div className="text-xs leading-relaxed sm:text-sm">{children}</div>
      </div>
    </div>
  );
}

export interface StatusBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: SemanticTone;
  label: string;
  showIcon?: boolean;
}

export function StatusBadge({
  tone = "info",
  label,
  showIcon = true,
  className = "",
  ...props
}: StatusBadgeProps) {
  const cfg = TONE_MAP[tone];
  const Icon = cfg.icon;
  return (
    <span
      className={`${cfg.cls} inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${className}`.trim()}
      {...props}
    >
      {showIcon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      <span>{label}</span>
    </span>
  );
}
