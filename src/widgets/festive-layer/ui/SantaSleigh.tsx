/** Санта в санях с оленем, летит вправо. */
export function SantaSleigh() {
  return (
    <svg viewBox="0 0 270 110" className="h-auto w-full" aria-hidden="true">
      {/* Вожжи */}
      <path d="M96 52 Q135 66 186 56" fill="none" stroke="#7a4a21" strokeWidth="2.5" />

      {/* Мешок с подарками */}
      <path d="M12 66 C4 44 14 28 30 26 C48 28 56 46 50 68Z" fill="#9a6a3a" />
      <path d="M22 27 L30 18 L39 27Z" fill="#9a6a3a" />
      <path d="M23 27 H38" stroke="#f0c04a" strokeWidth="3.5" strokeLinecap="round" />

      {/* Санта */}
      <path d="M50 72 C48 48 58 38 72 38 C86 38 94 50 92 72Z" fill="#d3222a" />
      <path d="M76 50 L99 53" stroke="#d3222a" strokeWidth="10" strokeLinecap="round" />
      <circle cx="101" cy="53" r="5" fill="#15231b" />
      <circle cx="73" cy="28" r="12" fill="#f3c5a5" />
      <path d="M63 30 C64 48 78 52 86 40 C88 36 87 32 85 30 C80 35 70 35 63 30Z" fill="#ffffff" stroke="#c9d3cd" />
      <circle cx="78" cy="26" r="1.7" fill="#15231b" />
      <circle cx="84" cy="30" r="2.4" fill="#e58f77" />
      <path d="M59 22 C60 6 74 2 84 14 L86 21Z" fill="#d3222a" />
      <path d="M60 21 C52 14 48 16 46 24" fill="none" stroke="#d3222a" strokeWidth="7" strokeLinecap="round" />
      <circle cx="45" cy="26" r="5" fill="#ffffff" stroke="#c9d3cd" />
      <path d="M60 22 H86" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" />

      {/* Сани */}
      <path d="M4 58 C18 66 30 66 44 64 H92 C106 64 112 56 110 46 C120 52 120 78 100 86 H28 C12 84 4 72 4 58Z" fill="#0e5a3c" />
      <path d="M22 74 H100" stroke="#f0c04a" strokeWidth="3" strokeLinecap="round" />
      <path d="M36 86 V96 M88 86 V96" stroke="#7a4a21" strokeWidth="4" />
      <path d="M12 97 H112 C122 97 126 90 122 84" fill="none" stroke="#7a4a21" strokeWidth="4.5" strokeLinecap="round" />

      {/* Олень */}
      <g fill="none" stroke="#7a4a21" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M178 68 L164 80 L154 76" />
        <path d="M184 70 L176 88 L166 90" />
        <path d="M214 68 L232 76 L240 70" />
        <path d="M210 70 L224 88 L234 86" />
      </g>
      <ellipse cx="196" cy="60" rx="25" ry="13" fill="#9a6235" />
      <path d="M207 62 L222 32 L234 38 L220 66Z" fill="#9a6235" />
      <path d="M220 38 C218 26 230 22 238 27 L252 34 C254 40 248 43 242 42 L230 42Z" fill="#9a6235" />
      <path d="M172 54 L164 48" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" />
      <circle cx="251" cy="35" r="4.5" fill="#d3222a" />
      <circle cx="238" cy="32" r="1.8" fill="#15231b" />
      <path d="M223 28 L214 24" stroke="#9a6235" strokeWidth="5" strokeLinecap="round" />
      <path d="M228 25 C224 16 226 10 222 4 M225 15 L215 11 M232 24 C234 16 240 12 240 5 M235 15 L245 13" fill="none" stroke="#7a4a21" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M212 56 L226 62" stroke="#d3222a" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}
