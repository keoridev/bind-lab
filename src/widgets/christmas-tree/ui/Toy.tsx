import type { TopicKey } from "@/entities/level";

const LINE = { stroke: "var(--toy-line)", strokeWidth: 0.9 } as const;

/** Игрушка раздела вокруг точки (0, 0): печать — шар, блокнот — леденец, мышь — колокольчик, тачпад — звезда. */
export function Toy({ topic, variant = 0 }: { topic: TopicKey; variant?: number }) {
  if (topic === "notepad") {
    return (
      <g fill="none" strokeLinecap="round">
        <path d="M-3 9 V-3 A4 4 0 0 1 5 -3 V-1" stroke="var(--toy-line)" strokeWidth="5.6" />
        <path d="M-3 9 V-3 A4 4 0 0 1 5 -3 V-1" stroke="var(--toy-white)" strokeWidth="4" />
        <path
          d="M-3 9 V-3 A4 4 0 0 1 5 -3 V-1"
          stroke="var(--toy-red)"
          strokeWidth="4"
          strokeLinecap="butt"
          strokeDasharray="3 3"
        />
      </g>
    );
  }
  if (topic === "mouse") {
    return (
      <g {...LINE}>
        <circle cx="0" cy="7.5" r="2.2" fill="var(--toy-red)" />
        <path d="M-8 6 C-5 3 -6 -8 0 -8 C6 -8 5 3 8 6Z" fill="var(--toy-gold)" strokeLinejoin="round" />
      </g>
    );
  }
  if (topic === "touchpad") {
    return (
      <path
        d="M0 -9 L2.6 -3 L9 -2.6 L4.1 1.6 L5.7 8 L0 4.5 L-5.7 8 L-4.1 1.6 L-9 -2.6 L-2.6 -3Z"
        fill="var(--toy-white)"
        strokeLinejoin="round"
        {...LINE}
      />
    );
  }
  const colors = ["var(--toy-red)", "var(--toy-gold)", "var(--toy-white)"];
  const main = colors[variant % 3];
  return (
    <g>
      <rect x="-2" y="-10" width="4" height="3.4" fill="var(--toy-gold)" {...LINE} />
      <circle r="7.6" fill={main} {...LINE} />
      <path
        d="M-7 -1.6 Q0 2.4 7 -1.6 V1.6 Q0 5.6 -7 1.6Z"
        fill={variant % 3 === 2 ? "var(--toy-red)" : "var(--toy-white)"}
      />
    </g>
  );
}

/** Та же игрушка отдельной картинкой — для списка разделов и уведомления. */
export function ToyIcon({ topic, className }: { topic: TopicKey; className?: string }) {
  return (
    <svg viewBox="-12 -12 24 24" className={className} aria-hidden="true">
      <Toy topic={topic} />
    </svg>
  );
}
