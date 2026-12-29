import React from "react";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  subtle?: boolean;
}

export function Card({
  interactive = false,
  subtle = false,
  className = "",
  ...props
}: CardProps) {
  const base = subtle
    ? "clinical-panel-subtle"
    : interactive
    ? "clinical-card-interactive"
    : "clinical-card";
  return <div className={`${base} ${className}`.trim()} {...props} />;
}

export function CardTitle({
  className = "",
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={`text-base font-bold tracking-tight text-ink ${className}`.trim()}
      {...props}
    />
  );
}

export function CardDescription({
  className = "",
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={`text-sm leading-relaxed text-ink-muted ${className}`.trim()}
      {...props}
    />
  );
}
