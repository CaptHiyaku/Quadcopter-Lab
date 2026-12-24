interface BrandProps {
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
  href?: string;
  asLink?: boolean;
  className?: string;
}

const SIZE_STYLES = {
  sm: {
    icon: "h-7 w-7",
    title: "text-base",
    subtitle: "text-[10px]",
    gap: "gap-2",
  },
  md: {
    icon: "h-9 w-9",
    title: "text-lg",
    subtitle: "text-[11px]",
    gap: "gap-2.5",
  },
  lg: {
    icon: "h-11 w-11",
    title: "text-2xl",
    subtitle: "text-xs",
    gap: "gap-3",
  },
} as const;

export function Brand({
  size = "md",
  showSubtitle = false,
  href = "#/",
  asLink = true,
  className = "",
}: BrandProps) {
  const styles = SIZE_STYLES[size];

  const content = (
    <>
      <span
        className={`relative flex shrink-0 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-400 shadow-sm shadow-sky-950/40 ${styles.icon}`}
      >
        <svg
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className="h-4/5 w-4/5"
        >
          {/* Lengan X-frame */}
          <path
            d="M9 9L27 27M27 9L9 27"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* Rotor */}
          <circle cx="9" cy="9" r="4.2" stroke="currentColor" strokeWidth="1.6" strokeOpacity="0.85" />
          <circle cx="27" cy="9" r="4.2" stroke="currentColor" strokeWidth="1.6" strokeOpacity="0.85" />
          <circle cx="9" cy="27" r="4.2" stroke="currentColor" strokeWidth="1.6" strokeOpacity="0.85" />
          <circle cx="27" cy="27" r="4.2" stroke="currentColor" strokeWidth="1.6" strokeOpacity="0.85" />
          {/* Flight controller body */}
          <rect
            x="13.5"
            y="13.5"
            width="9"
            height="9"
            rx="2.5"
            fill="#0f172a"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <circle cx="18" cy="18" r="1.6" fill="currentColor" />
        </svg>
      </span>

      <span className="flex flex-col leading-none">
        <span
          className={`font-semibold tracking-tight text-slate-100 ${styles.title}`}
        >
          Aero<span className="text-sky-400">Lab</span>
        </span>
        {showSubtitle && (
          <span
            className={`mt-0.5 font-medium uppercase tracking-[0.16em] text-slate-400 ${styles.subtitle}`}
          >
            Quadcopter Lab
          </span>
        )}
      </span>
    </>
  );

  const baseClass = `inline-flex items-center select-none ${styles.gap} ${className}`;

  if (!asLink) {
    return <div className={baseClass}>{content}</div>;
  }

  return (
    <a
      href={href}
      className={`${baseClass} rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400`}
      aria-label="AeroLab - Kembali ke beranda"
    >
      {content}
    </a>
  );
}