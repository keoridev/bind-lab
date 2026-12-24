import { profileKey } from "@/shared/lib/profile";

/** Ключ черновиков «Почини код». Лежит в shared, чтобы сброс прогресса мог их стереть. */
export const FIXCODE_DRAFTS_STORAGE_KEY = profileKey("bindlab-fixcode-drafts-v1");
