import levelContentSql from "../../../../supabase/migrations/20261220000000_level_content.sql?raw";
import raceTopSql from "../../../../supabase/migrations/20261223000000_race_top.sql?raw";
import raceAdminSql from "../../../../supabase/migrations/20261224000000_race_admin.sql?raw";
import classesSql from "../../../../supabase/migrations/20261225000000_classes.sql?raw";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Весь SQL для админки одним текстом: таблицы, права и сам аккаунт учителя. */
export function buildSetupSql(userId: string): string {
  if (!UUID.test(userId)) throw new Error("Неверный id аккаунта");
  return [
    levelContentSql,
    raceTopSql,
    raceAdminSql,
    classesSql,
    `-- Делает твой аккаунт учительским\ninsert into public.admins (user_id)\nvalues ('${userId}')\non conflict do nothing;`,
  ]
    .map((part) => part.trim())
    .join("\n\n")
    .concat("\n");
}
