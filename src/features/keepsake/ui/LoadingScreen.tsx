interface Props {
  fading: boolean;
}


export function LoadingScreen({ fading }: Props) {
  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center transition-opacity duration-[1100ms] ease-out ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
      style={{
        background:
          "radial-gradient(120% 90% at 50% 30%, #f9f2e7 0%, #f2e7d7 55%, #e9dac7 100%)",
      }}
      aria-hidden={fading}
    >
      <svg
        width="128"
        height="112"
        viewBox="0 0 128 112"
        fill="none"
        stroke="#722f40"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        {/* box */}
        <path className="draw-stroke" pathLength={340} d="M22 50 H106 V100 H22 Z" />
        {/* lid */}
        <path
          className="draw-stroke"
          pathLength={340}
          style={{ animationDelay: "0.35s" }}
          d="M16 36 H112 V50 H16 Z"
        />
        {/* ribbon down the front */}
        <path
          className="draw-stroke"
          pathLength={340}
          style={{ animationDelay: "0.7s" }}
          d="M64 36 V100"
        />
        {/* bow loops */}
        <path
          className="draw-stroke"
          pathLength={340}
          style={{ animationDelay: "1s" }}
          d="M64 36 C 50 20, 42 30, 64 36"
        />
        <path
          className="draw-stroke"
          pathLength={340}
          style={{ animationDelay: "1.15s" }}
          d="M64 36 C 78 20, 86 30, 64 36"
        />
      </svg>

      <p className="font-hand mt-6 text-xl text-[#722f40] opacity-80">tying the last ribbon…</p>
      <p className="caps mt-3 text-[#a08b7a]">a keepsake, hand packed</p>
    </div>
  );
}
