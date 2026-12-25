import { cn } from "@/shared/lib";
import { panel } from "./styles";

const STEPS = [
  { title: "Создай класс", text: "Напиши название, например «5 А», и нажми «Создать класс»." },
  { title: "Впиши имена детей", text: "Каждое имя с новой строки, потом «Добавить»." },
  {
    title: "Дай детям код",
    text: "Ребёнок открывает сайт, жмёт «Кто занимается?», вводит код и выбирает своё имя.",
  },
];

/** Что делать дальше. current — номер шага, на котором сейчас учитель (с нуля). */
export function ClassSteps({ current }: { current: number }) {
  return (
    <section className={cn(panel, "max-w-2xl")} aria-label="Что делать дальше">
      <ol className="flex flex-col gap-3">
        {STEPS.map((step, i) => (
          <li
            key={step.title}
            aria-current={i === current ? "step" : undefined}
            className={cn("flex gap-3", i !== current && "text-text-secondary")}
          >
            <span
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                i === current ? "bg-accent text-white" : "border border-border-strong",
              )}
            >
              {i < current ? "✓" : i + 1}
            </span>
            <div>
              <p className={cn("text-base font-bold", i === current && "text-text-primary")}>{step.title}</p>
              {i === current && <p className="text-base text-text-primary">{step.text}</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
