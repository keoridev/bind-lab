import { useId } from "react";
import type { TopicKey } from "@/entities/level";
import { cn } from "@/shared/lib";
import { scribble } from "@/shared/ui";

const BOX = { left: 6, right: 234, top: 34, bottom: 190 };

interface Picture {
  pen: string;
  /** Контур, внутри которого красим. */
  body: string;
  /** Линии поверх краски. */
  lines: string[];
  /** Места, которые остаются белыми. */
  blank?: string[];
}

const PICTURES: Partial<Record<TopicKey, Picture>> = {
  typing: {
    pen: "var(--pen-red)",
    body: "M38 54 C39 36 51 27 70 26 C104 22 142 24 172 27 C192 28 203 38 204 56 C208 88 207 122 203 150 C201 168 190 178 171 178 C136 183 100 181 68 178 C50 177 39 167 37 150 C33 118 35 84 38 54Z",
    blank: [
      "M62 52 C63 44 70 41 79 40 C108 37 136 39 161 41 C171 42 177 47 177 57 C180 80 178 103 176 122 C175 131 169 136 160 136 C133 140 106 137 80 136 C70 135 64 130 64 121 C60 98 61 73 62 52Z",
    ],
    lines: [
      "M42 166 C50 155 58 145 67 133",
      "M200 165 C192 153 183 143 174 133",
      "M120 58 C118 80 121 102 119 124",
      "M118 73 C99 67 87 81 91 94 C95 107 110 107 119 103",
      "M121 73 C142 66 153 80 149 93 C145 106 131 107 121 103",
    ],
  },
  notepad: {
    pen: "var(--pen-yellow)",
    body: "M46 36 C90 30 140 30 184 34 C189 76 189 130 185 178 C142 184 92 182 49 180 C43 134 43 82 46 36Z",
    lines: [
      "M70 76 C98 72 130 75 160 73",
      "M70 101 C94 98 122 102 147 99",
      "M71 126 C92 123 112 127 132 124",
      ...[66, 92, 118, 144, 166].map(
        (x, i) =>
          `M${x} 47 C${x - 9} 39 ${x - 7} ${19 + (i % 2)} ${x + 1} 19 C${x + 10} 20 ${x + 9} 37 ${x + 3} 45`,
      ),
    ],
    blank: [
      "M150 164 C168 141 188 116 206 92 L222 104 C205 128 185 154 166 176 L145 184Z",
      "M150 164 C154 170 160 173 166 176 L145 184Z",
    ],
  },
  mouse: {
    pen: "var(--pen-green)",
    body: "M120 46 C160 43 183 70 184 110 C186 152 163 186 121 187 C79 188 56 154 57 112 C57 71 80 47 120 46Z",
    blank: [
      "M112 70 C113 60 127 59 128 69 C129 78 129 85 127 92 C124 98 115 97 113 91 C111 84 111 77 112 70Z",
    ],
    lines: [
      "M58 107 C92 117 150 116 183 105",
      "M120 47 C121 52 119 56 120 61",
      "M120 97 C121 102 120 107 120 112",
      "M120 45 C116 25 133 15 151 19 C171 24 183 17 197 8",
    ],
  },
  touchpad: {
    pen: "var(--pen-blue)",
    body: "M22 48 C82 42 160 43 218 47 C222 86 222 134 218 176 C156 181 84 180 25 177 C19 134 19 90 22 48Z",
    blank: [
      "M80 116 C106 113 136 114 161 116 C163 132 163 150 161 163 C136 166 106 165 81 163 C78 148 78 131 80 116Z",
    ],
    lines: [
      ...[64, 90].flatMap((y, row) =>
        [42, 68, 94, 120, 146, 172].map((x, i) => {
          const dx = x + row * 3;
          const dy = y + (i % 3) - 1;
          return `M${dx} ${dy} C${dx + 6} ${dy - 1} ${dx + 12} ${dy} ${dx + 17} ${dy - 1} L${dx + 18} ${dy + 13} C${dx + 12} ${dy + 14} ${dx + 6} ${dy + 13} ${dx + 1} ${dy + 14}Z`;
        }),
      ),
      "M104 148 C114 144 126 139 137 130",
      "M124 130 C129 130 134 129 138 129 C137 134 137 138 136 142",
    ],
  },
};

/** Рисунок раздела. Чем больше уроков пройдено, тем больше закрашено. */
export function TopicDrawing({
  topic,
  part,
  className,
}: {
  topic: TopicKey;
  part: number;
  className?: string;
}) {
  const id = useId();
  const picture = PICTURES[topic];
  if (!picture) return null;
  const { pen, body, blank = [], lines } = picture;
  return (
    <svg
      viewBox="0 0 240 200"
      aria-hidden="true"
      className={cn("h-auto w-full overflow-visible", className)}
    >
      <clipPath id={id}>
        <path d={body} />
      </clipPath>
      <path d={body} fill="var(--bl-bg-card)" />
      <g
        clipPath={`url(#${id})`}
        fill="none"
        stroke={pen}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          className="pen-stroke"
          pathLength={1}
          d={scribble(part, BOX, 14)}
          strokeWidth="10"
        />
      </g>
      <g
        fill="none"
        stroke="var(--bl-text-primary)"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={body} />
        {blank.map((d) => (
          <path key={d} d={d} fill="var(--bl-bg-card)" />
        ))}
        {lines.map((d) => (
          <path key={d} d={d} strokeWidth="4" />
        ))}
      </g>
    </svg>
  );
}

/** Огонёк: горит, пока занимаешься каждый день. */
export function Fire({ lit, className }: { lit: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 120 140" aria-hidden="true" className={className}>
      <path
        d="M58 6 C66 30 98 44 105 78 C112 112 88 134 60 134 C31 135 9 113 15 80 C18 63 30 55 33 38 C42 45 47 52 48 60 C58 47 62 28 58 6Z"
        fill={lit ? "#ff8a1f" : "none"}
        stroke={lit ? "#4a1500" : "#ffffff"}
        strokeWidth="5"
        strokeDasharray={lit ? undefined : "9 10"}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {lit && (
        <path
          d="M62 60 C66 74 87 82 86 104 C85 121 73 128 60 128 C46 128 34 120 35 103 C36 91 45 88 47 78 C52 81 54 84 55 88 C60 80 63 71 62 60Z"
          fill="#ffd23d"
        />
      )}
    </svg>
  );
}

/** Портрет: клавиша с буквой ребёнка. Зимой она в колпаке. */
export function KeyPortrait({
  letter,
  hat,
  className,
}: {
  letter: string;
  hat: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 -24 180 204" aria-hidden="true" className={className}>
      <g
        fill="none"
        stroke="#ffffff"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M22 112 C8 108 3 94 9 82" />
        <path d="M158 110 C172 114 178 128 172 140" />
        <path d="M62 160 C61 167 60 171 56 175 L46 176 M118 160 C119 167 121 171 125 174 L135 174" />
      </g>
      <g
        stroke="#2a1012"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d="M20 46 C21 30 31 22 47 21 C76 18 106 19 133 21 C149 22 159 31 160 47 C163 76 163 106 160 134 C158 150 149 160 133 161 C105 164 76 164 47 161 C31 160 21 151 20 135 C16 106 17 76 20 46Z"
          fill="#dfe6ee"
        />
        <path
          d="M34 45 C35 35 42 31 52 30 C77 28 103 28 128 30 C139 31 145 36 146 46 C148 70 148 94 145 117 C144 127 138 131 128 132 C102 135 77 134 52 132 C42 131 36 127 35 117 C32 94 32 69 34 45Z"
          fill="#ffffff"
        />
        <path d="M70 101 C77 112 100 113 109 100" fill="#d3121d" />
        <circle cx="67" cy="82" r="5" fill="#2a1012" stroke="none" />
        <circle cx="112" cy="81" r="5" fill="#2a1012" stroke="none" />
        <path
          d="M52 96 C55 95 58 95 60 96 M119 95 C122 94 125 94 128 95"
          stroke="#ff9aa2"
          strokeWidth="7"
          fill="none"
        />
        {hat && (
          <>
            <path
              d="M43 20 C54 -8 88 -24 126 -12 C143 -6 152 6 157 24 C149 19 141 13 132 12 C137 16 140 19 141 24Z"
              fill="#d3121d"
            />
            <path
              d="M35 24 C34 14 41 11 50 12 C80 8 112 9 139 13 C149 14 150 27 140 30 C110 34 76 34 48 32 C40 33 36 30 35 24Z"
              fill="#ffffff"
            />
            <path
              d="M147 30 C148 22 163 20 167 28 C171 37 163 44 156 42 C149 41 146 36 147 30Z"
              fill="#ffffff"
            />
          </>
        )}
      </g>
      <text
        x="90"
        y="66"
        textAnchor="middle"
        fill="#2a1012"
        fontSize="31"
        className="hand font-extrabold"
      >
        {letter}
      </text>
    </svg>
  );
}

const BLOBS = [
  "M7 21 C5 9 15 3 26 4 C38 4 46 12 44 24 C43 37 34 44 22 43 C11 43 7 33 7 21Z",
  "M5 26 C4 13 12 5 24 5 C37 3 45 11 45 23 C46 35 37 44 25 44 C14 45 6 38 5 26Z",
  "M8 14 C14 5 27 3 36 7 C45 12 47 25 42 34 C36 43 23 46 14 41 C4 36 3 23 8 14Z",
];

/** День в календаре: занимался — закрашен, сегодня — обведён. */
export function DayMark({
  index,
  active,
  today,
}: {
  index: number;
  active: boolean;
  today: boolean;
}) {
  return (
    <svg
      viewBox="-3 -3 55 54"
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
    >
      {active && (
        <path d={BLOBS[index % BLOBS.length]} fill="var(--pen-yellow)" />
      )}
      {today && (
        <path
          d="M38 3 C22 -3 2 6 1 24 C0 41 14 50 29 48 C44 46 52 32 48 18 C45 7 35 2 22 3"
          fill="none"
          stroke="var(--bl-accent-soft)"
          strokeWidth="3.4"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

/** Подчёркивание от руки. */
export function Underline({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 14"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={cn("block h-2.5", className)}
    >
      <path
        d="M3 8 C38 3 71 5 104 6 C137 7 168 3 197 5 C160 8 120 9 78 12"
        fill="none"
        stroke="var(--pen-yellow)"
        strokeWidth="4"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
