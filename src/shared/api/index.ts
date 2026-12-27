export { isSupabaseConfigured, supabase } from "./supabase";
export {
  diagnoseSupabase,
  explainDiagnosis,
  type SupabaseDiagnosis,
} from "./diagnose";
export {
  createFreeRoomCode,
  findRoom,
  roomChannelName,
  type RoomKind,
  type RoomLookup,
} from "./gameRooms";
export { presentEntries, trackPresence } from "./roomKick";
