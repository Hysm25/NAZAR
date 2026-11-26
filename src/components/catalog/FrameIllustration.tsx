import type { FrameShape } from "@/lib/optical/types";

interface FrameIllustrationProps {
  shape: FrameShape;
  colorHex: string;
  className?: string;
  mode?: "preview" | "vto";
}

/**
 * Crisp geometric SVG preview per frame silhouette so every catalog variant
 * renders cleanly without relying on external studio assets.
 * In "vto" mode, hides side temples and uses translucent tinted lenses aligned to x=26..234 (0.80 span).
 */
export function FrameIllustration({
  shape,
  colorHex,
  className = "h-28 w-full",
  mode = "preview",
}: FrameIllustrationProps) {
  const strokeWidth = shape === "round" || shape === "oval" ? 3.5 : 4.5;
  const lensFill =
    mode === "vto" ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.65)";

  return (
    <svg
      viewBox="0 0 260 90"
      width="260"
      height="90"
      className={className}
      role="img"
      aria-label={`${shape} eyewear frame silhouette`}
    >
      {mode === "preview" && (
        <>
          <line
            x1="14"
            y1="34"
            x2="32"
            y2="34"
            stroke={colorHex}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <line
            x1="228"
            y1="34"
            x2="246"
            y2="34"
            stroke={colorHex}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </>
      )}

      {shape === "round" || shape === "oval" ? (
        <>
          <ellipse
            cx="78"
            cy="45"
            rx={shape === "round" ? 33 : 37}
            ry={shape === "round" ? 31 : 25}
            fill={lensFill}
            stroke={colorHex}
            strokeWidth={strokeWidth}
          />
          <ellipse
            cx="182"
            cy="45"
            rx={shape === "round" ? 33 : 37}
            ry={shape === "round" ? 31 : 25}
            fill={lensFill}
            stroke={colorHex}
            strokeWidth={strokeWidth}
          />
          <path
            d="M 111 40 Q 130 30 149 40"
            fill="none"
            stroke={colorHex}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </>
      ) : shape === "aviator" ? (
        <>
          <path
            d="M 32 28 Q 76 22 115 32 Q 112 72 74 72 Q 36 72 32 28 Z"
            fill={lensFill}
            stroke={colorHex}
            strokeWidth="3.5"
          />
          <path
            d="M 228 28 Q 184 22 145 32 Q 148 72 186 72 Q 224 72 228 28 Z"
            fill={lensFill}
            stroke={colorHex}
            strokeWidth="3.5"
          />
          <line
            x1="108"
            y1="26"
            x2="152"
            y2="26"
            stroke={colorHex}
            strokeWidth="3"
          />
          <path
            d="M 115 34 Q 130 28 145 34"
            fill="none"
            stroke={colorHex}
            strokeWidth="3"
          />
        </>
      ) : shape === "cat_eye" ? (
        <>
          <path
            d="M 26 24 L 114 34 Q 112 70 72 68 Q 34 66 26 24 Z"
            fill={lensFill}
            stroke={colorHex}
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <path
            d="M 234 24 L 146 34 Q 148 70 188 68 Q 226 66 234 24 Z"
            fill={lensFill}
            stroke={colorHex}
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <path
            d="M 114 36 Q 130 29 146 36"
            fill="none"
            stroke={colorHex}
            strokeWidth="4"
          />
        </>
      ) : shape === "geometric" ? (
        <>
          <polygon
            points="44,24 106,24 118,45 104,68 46,68 32,45"
            fill={lensFill}
            stroke={colorHex}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <polygon
            points="154,24 216,24 228,45 214,68 156,68 142,45"
            fill={lensFill}
            stroke={colorHex}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <line
            x1="117"
            y1="38"
            x2="143"
            y2="38"
            stroke={colorHex}
            strokeWidth="3.5"
          />
        </>
      ) : shape === "browline" ? (
        <>
          <rect
            x="32"
            y="24"
            width="84"
            height="46"
            rx="12"
            fill={lensFill}
            stroke="#71717a"
            strokeWidth="2.5"
          />
          <rect
            x="144"
            y="24"
            width="84"
            height="46"
            rx="12"
            fill={lensFill}
            stroke="#71717a"
            strokeWidth="2.5"
          />
          <path
            d="M 30 30 Q 74 18 117 28"
            fill="none"
            stroke={colorHex}
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            d="M 143 28 Q 186 18 230 30"
            fill="none"
            stroke={colorHex}
            strokeWidth="7"
            strokeLinecap="round"
          />
          <line
            x1="116"
            y1="35"
            x2="144"
            y2="35"
            stroke="#71717a"
            strokeWidth="3"
          />
        </>
      ) : (
        /* rectangular & square */
        <>
          <rect
            x="32"
            y={shape === "square" ? 20 : 24}
            width="84"
            height={shape === "square" ? 50 : 40}
            rx="10"
            fill={lensFill}
            stroke={colorHex}
            strokeWidth="5.5"
          />
          <rect
            x="144"
            y={shape === "square" ? 20 : 24}
            width="84"
            height={shape === "square" ? 50 : 40}
            rx="10"
            fill={lensFill}
            stroke={colorHex}
            strokeWidth="5.5"
          />
          <path
            d="M 116 36 Q 130 31 144 36"
            fill="none"
            stroke={colorHex}
            strokeWidth="5"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}
