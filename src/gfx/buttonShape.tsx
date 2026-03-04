import { useId } from "react";

// ---------------------------------------------------------------------------
// Colour helpers
// ---------------------------------------------------------------------------

type RGB = [number, number, number];

function hexToRGB(hex: string): RGB {
  const h = hex.replace("#", "");
  return [
    parseInt(h.slice(0, 2), 16) / 255,
    parseInt(h.slice(2, 4), 16) / 255,
    parseInt(h.slice(4, 6), 16) / 255,
  ];
}

/** Produces a feColorMatrix `values` string that forces every pixel to (r,g,b). */
function toMatrix(r: number, g: number, b: number): string {
  const f = (n: number) => Math.min(1, Math.max(0, n)).toFixed(6);
  return `0 0 0 0 ${f(r)}  0 0 0 0 ${f(g)}  0 0 0 0 ${f(b)}  0 0 0 1 0`;
}

function darken([r, g, b]: RGB, amount: number): string {
  return toMatrix(r * amount, g * amount, b * amount);
}

function brighten([r, g, b]: RGB, amount: number): string {
  return toMatrix(r * amount, g * amount, b * amount);
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export interface ButtonShapeProps {
  baseColor: string;
  highlightColor: string;
  className?: string;
}

/**
 * Pure SVG shape of the game button, parameterised by colour.
 * Filter IDs are scoped per-instance with useId() to avoid conflicts
 * when multiple buttons are rendered on the same page.
 */
export function ButtonShape({
  baseColor,
  highlightColor,
  className,
}: ButtonShapeProps) {
  const uid = useId();
  const f0 = `bs_f0_${uid}`;
  const f1 = `bs_f1_${uid}`;
  const f2 = `bs_f2_${uid}`;

  const baseRGB = hexToRGB(baseColor);
  const shadowMatrix = darken(baseRGB, 0.77);
  const innerHighlightMatrix = brighten(baseRGB, 1.15);

  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 168 73"
      preserveAspectRatio="none"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <g filter={`url(#${f0})`}>
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M10.9192 4.97456C27.0797 2.34181 140.506 2.34181 156.363 4.97456C161.447 5.87524 164.709 8.92368 165.695 13.5656C168.806 28.1843 168.73 42.803 165.695 57.4909C164.785 62.1329 161.447 65.597 156.363 66.0127C140.506 67.3291 27.0797 67.3291 10.9192 66.0127C5.76003 65.597 2.11823 62.1329 1.51127 57.4909C-0.309626 42.803 -0.688979 28.1843 1.51127 13.5656C2.19411 8.92368 5.8359 5.80595 10.9192 4.97456Z"
          fill="white"
        />
      </g>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M13.4643 4.882C28.9514 2.37267 137.652 2.37267 152.848 4.882C157.72 5.74046 160.846 8.64601 161.791 13.0704C164.772 27.0038 164.7 40.9372 161.791 54.9367C160.919 59.361 157.72 62.6628 152.848 63.059C137.652 64.3137 28.9514 64.3137 13.4643 63.059C8.52002 62.6628 5.02997 59.361 4.4483 54.9367C2.70328 40.9372 2.33973 27.0038 4.4483 13.0704C5.10268 8.64601 8.59273 5.67442 13.4643 4.882Z"
        fill="#E6E6E6"
      />
      <g filter={`url(#${f1})`}>
        <path
          d="M13.745 2.00503C28.1737 -0.62946 139.449 -0.706945 153.651 2.00503C158.108 2.85736 161.129 5.95676 161.96 10.5284C163.245 17.1921 163.924 23.8558 164 30.5195C163.924 37.1832 163.245 42.8079 161.96 49.4716C161.129 54.0432 158.108 57.1426 153.651 57.995C139.449 60.7069 28.1737 60.6295 13.745 57.995C9.21247 57.2201 5.96412 54.1207 5.35977 49.4716C4.5288 42.8079 4.07554 36.9507 4 30.3645C4.07554 23.7783 4.5288 17.1921 5.35977 10.5284C5.96412 5.87927 9.21247 2.77988 13.745 2.00503Z"
          fill={baseColor}
        />
      </g>
      <g filter={`url(#${f2})`}>
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M153.651 2.00503C139.449 -0.706944 28.1737 -0.62946 13.745 2.00503C9.21246 2.77988 5.96412 5.87927 5.35977 10.5284C4.5288 17.1921 4.07554 23.7783 4 30.3645C16.8333 32.5893 50.7 35.7351 83.5 30.5195C116.3 25.3039 150.833 28.3463 164 30.5195C163.924 23.8558 163.245 17.1921 161.96 10.5284C161.129 5.95676 158.108 2.85736 153.651 2.00503Z"
          fill={highlightColor}
        />
      </g>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M8.70394 9.09093C10.7375 5.1979 15.5868 2.61587 17.0801 3.3959C18.5472 4.16224 17.0557 8.97589 15.0221 12.8689C12.9885 16.7619 9.1392 21.344 7.67212 20.5776C6.17885 19.7976 6.67037 12.984 8.70394 9.09093Z"
        fill="white"
      />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M158.647 50.8505C156.613 54.7435 151.764 57.3255 150.271 56.5455C148.804 55.7792 150.295 50.9655 152.329 47.0725C154.362 43.1795 158.212 38.5974 159.679 39.3638C161.172 40.1438 160.68 46.9575 158.647 50.8505Z"
        fill="white"
      />
      <defs>
        <filter
          id={f0}
          x="0"
          y="3"
          width="168"
          height="70"
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feColorMatrix
            in="SourceAlpha"
            type="matrix"
            values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"
            result="hardAlpha"
          />
          <feOffset dy="6" />
          <feComposite in2="hardAlpha" operator="out" />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.25 0"
          />
          <feBlend
            mode="normal"
            in2="BackgroundImageFix"
            result="effect1_dropShadow"
          />
          <feColorMatrix
            in="SourceAlpha"
            type="matrix"
            values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"
            result="hardAlpha"
          />
          <feOffset dy="2" />
          <feComposite in2="hardAlpha" operator="out" />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0.901961 0 0 0 0 0.901961 0 0 0 0 0.901961 0 0 0 1 0"
          />
          <feBlend
            mode="normal"
            in2="effect1_dropShadow"
            result="effect2_dropShadow"
          />
          <feBlend
            mode="normal"
            in="SourceGraphic"
            in2="effect2_dropShadow"
            result="shape"
          />
        </filter>
        <filter
          id={f1}
          x="4"
          y="-2"
          width="160"
          height="66"
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feColorMatrix
            in="SourceAlpha"
            type="matrix"
            values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"
            result="hardAlpha"
          />
          <feOffset dy="4" />
          <feComposite in2="hardAlpha" operator="out" />
          <feColorMatrix type="matrix" values={shadowMatrix} />
          <feBlend
            mode="normal"
            in2="BackgroundImageFix"
            result="effect1_dropShadow"
          />
          <feBlend
            mode="normal"
            in="SourceGraphic"
            in2="effect1_dropShadow"
            result="shape"
          />
          <feColorMatrix
            in="SourceAlpha"
            type="matrix"
            values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"
            result="hardAlpha"
          />
          <feOffset dy="-2" />
          <feGaussianBlur stdDeviation="5.5" />
          <feComposite in2="hardAlpha" operator="arithmetic" k2="-1" k3="1" />
          <feColorMatrix type="matrix" values={innerHighlightMatrix} />
          <feBlend mode="normal" in2="shape" result="effect2_innerShadow" />
        </filter>
        <filter
          id={f2}
          x="4"
          y="0"
          width="160"
          height="37.3589"
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend
            mode="normal"
            in="SourceGraphic"
            in2="BackgroundImageFix"
            result="shape"
          />
          <feColorMatrix
            in="SourceAlpha"
            type="matrix"
            values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"
            result="hardAlpha"
          />
          <feOffset dy="4" />
          <feGaussianBlur stdDeviation="2" />
          <feComposite in2="hardAlpha" operator="arithmetic" k2="-1" k3="1" />
          <feColorMatrix type="matrix" values={innerHighlightMatrix} />
          <feBlend mode="normal" in2="shape" result="effect1_innerShadow" />
        </filter>
      </defs>
    </svg>
  );
}
