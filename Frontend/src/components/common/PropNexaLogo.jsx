/**
 * Unified PropNexa Master Brand Logo (SVG geometric mark + wordmark).
 * Modern roofline symbol integrated with a subtle smart-property AI node.
 */
export const PropNexaLogoMark = ({
  size = 36,
  tone = "light",
  className = "",
}) => {
  const gold = tone === "dark" ? "#E2BE68" : "#B59A70";
  const accent = tone === "dark" ? "#FFFFFF" : "#252525";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {/* Subtle architectural frame */}
      <rect
        x="2"
        y="2"
        width="44"
        height="44"
        rx="11"
        stroke={gold}
        strokeWidth="1.6"
        strokeOpacity={tone === "dark" ? "0.6" : "0.45"}
        fill={tone === "dark" ? "#1B1915" : "#F7F5F0"}
      />
      {/* Modern geometric roofline */}
      <path
        d="M9.5 25.5L24 12.5L38.5 25.5"
        stroke={gold}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Structural walls & smart-grid base */}
      <path
        d="M15 24.5V35.5H33V24.5"
        stroke={accent}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Subtle AI smart-node diamond / circuit windows */}
      <path
        d="M24 22.5L26.8 25.3L24 28.1L21.2 25.3L24 22.5Z"
        fill={gold}
      />
      <circle cx="24" cy="12.5" r="2.2" fill={gold} />
      <rect x="21.5" y="30.5" width="5" height="5" rx="1" fill={gold} fillOpacity="0.85" />
    </svg>
  );
};

const PropNexaLogo = ({
  tone = "light", // "light" (on white/cream) | "dark" (on charcoal/black)
  layout = "horizontal", // "horizontal" | "stacked"
  markOnly = false,
  markSize = 36,
  showTagline = false,
  subtitle = "",
  wordmarkClassName = "text-xl sm:text-2xl",
  className = "",
}) => {
  const goldText = tone === "dark" ? "text-[#E2BE68]" : "text-[#B59A70]";
  const primaryText = tone === "dark" ? "text-white" : "text-[#252525]";
  const subText = tone === "dark" ? "text-white/70" : "text-[#777777]";

  if (markOnly) {
    return (
      <PropNexaLogoMark size={markSize} tone={tone} className={className} />
    );
  }

  return (
    <span
      className={`inline-flex ${
        layout === "stacked"
          ? "flex-col items-start gap-2"
          : "items-center gap-2.5"
      } ${className}`}
    >
      <PropNexaLogoMark size={markSize} tone={tone} />
      <span className="flex flex-col leading-none">
        <span
          className={`font-display font-bold tracking-tight ${primaryText} ${wordmarkClassName}`}
        >
          Prop<span className={goldText}>Nexa</span>
        </span>
        {showTagline && (
          <span
            className={`mt-1 text-[11px] font-medium tracking-wide ${subText}`}
          >
            Smart Real Estate. Smarter AI.
          </span>
        )}
        {!showTagline && subtitle && (
          <span
            className={`mt-1 text-[10px] uppercase tracking-[0.16em] ${subText}`}
          >
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
};

export default PropNexaLogo;
