import React, { useId } from "react";

interface CarePlusLogoProps {
  /** Visual size of the square mark */
  size?: "sm" | "md" | "lg";
  /**
   * "brand" -> deep petrol tile with crisp cream cross & mint pulse (for light/standard headers)
   * "mint"  -> soft seafoam mint tile with deep petrol cross & crisp pulse (for dark sidebars/hero)
   */
  variant?: "brand" | "mint";
  className?: string;
}

const SIZE_MAP = {
  sm: "h-8 w-8",
  md: "h-9 w-9",
  lg: "h-11 w-11",
};

export function CarePlusLogo({
  size = "md",
  variant = "brand",
  className = "",
}: CarePlusLogoProps) {
  const isMint = variant === "mint";

  const bgStart = isMint ? "#80E4BC" : "#1B6B4D";
  const bgEnd = isMint ? "#52BA94" : "#0F3A2A";
  const crossFill = isMint ? "#0F3426" : "#EEF6F2";
  const pulseStroke = isMint ? "#80E4BC" : "#14533C";
  const nodeFill = isMint ? "#0F3426" : "#7CE0B9";
  const ringStroke = isMint ? "rgba(15,52,38,0.16)" : "rgba(255,255,255,0.18)";
  const uid = useId().replace(/:/g, "");
  const gradId = `${isMint ? "cp-mint" : "cp-brand"}-${uid}`;

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="CarePlus Connect logo"
      className={`${SIZE_MAP[size]} shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={gradId} x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={bgStart} />
          <stop offset="100%" stopColor={bgEnd} />
        </linearGradient>
      </defs>

      {/* Refined squircle tile */}
      <rect width="40" height="40" rx="11" fill={`url(#${gradId})`} />
      <rect
        x="0.75"
        y="0.75"
        width="38.5"
        height="38.5"
        rx="10.25"
        stroke={ringStroke}
        strokeWidth="1.5"
      />

      {/* Balanced rounded medical plus */}
      <rect x="16" y="7.5" width="8" height="25" rx="4" fill={crossFill} />
      <rect x="7.5" y="16" width="25" height="8" rx="4" fill={crossFill} />

      {/* Continuous "Connect" pulse wave carved through the heart of the plus */}
      <path
        d="M10.5 20.4H14.6L17.1 15.2L20.9 25L23.5 18.8L25.2 20.4H29.5"
        stroke={pulseStroke}
        strokeWidth="2.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Live real-time connection dot */}
      <circle cx="30.5" cy="9.5" r="2.75" fill={nodeFill} />
    </svg>
  );
}
