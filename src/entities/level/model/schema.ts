import { z } from "zod";

export const TopicKeySchema = z.enum([
  "typing",
  "notepad",
  "windows",
  "browser",
  "mouse",
  "touchpad",
  "fixcode",
]);

export type TopicKey = z.infer<typeof TopicKeySchema>;

/** Разделы вкладки «Тест» (лаборатория экспериментальных фич). */
export const LabSectionSchema = z.enum(["fixcode", "languages"]);

export type LabSection = z.infer<typeof LabSectionSchema>;

export const KeyTokenSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  isText: z.boolean().optional(),
  clickable: z.boolean().optional(),
});

export type KeyToken = z.infer<typeof KeyTokenSchema>;

export const TopicLevelSchema = z.object({
  id: z.string().min(1),
  topic: TopicKeySchema,
  order: z.number().int().min(1),
  title: z.string().min(1),
  desc: z.string().min(1),
  /** Задание по шагам — показывается в баннере нумерованным списком */
  steps: z.array(z.string().min(1)).min(1).max(5),
  life: z.string().min(1),
  comboLabel: z.string().min(1),
  keys: z.array(KeyTokenSchema).min(1),
  /** Уровни правки текста: уложился в столько нажатий — получаешь значок «Мастер» */
  masterPresses: z.number().int().min(1).optional(),
  initialCursorPos: z.number().int().min(0).optional(),
  initialSelectionStart: z.number().int().min(0).optional(),
  initialSelectionEnd: z.number().int().min(0).optional(),
  /** Подрежим модуля «Печать»: изучение клавиш или слепая печать */
  typingTrack: z.enum(["keys", "touch", "phrases"]).optional(),
  /** Название этапа внутри подрежима (для группировки в сайдбаре) */
  stageLabel: z.string().min(1).optional(),
  /** Экзаменационный уровень (без подсказок пальцев, с порогом зачёта) */
  isExam: z.boolean().optional(),
  /** Минимальная точность (%) для зачёта экзамена */
  minAccuracy: z.number().int().min(50).max(100).optional(),
  /**
   * Ослабленные подсказки в обычном (не экзаменационном) уроке:
   * "reduced" — подсвечен только палец, без нужной клавиши; "none" — без подсказок.
   */
  hintMode: z.enum(["reduced", "none"]).optional(),
  /** Минимальная скорость (Зн/мин) для зачёта экзамена */
  minCpm: z.number().int().min(0).optional(),
});

export type TopicLevel = z.infer<typeof TopicLevelSchema>;
