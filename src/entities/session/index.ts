export {
  useSessionStore,
  sanitizePersistedSession,
  SESSION_STORAGE_KEY,
  SESSION_STORAGE_VERSION,
  type PersistedSession,
  type SessionState,
  type TypingView,
  type MistakeEntry,
  type TypingStats,
  type SpeedTestRecord,
  type VirtualModifierKey,
  type VirtualModifiers,
} from "./model/store";
export {
  buildLaunchLink,
  parseLaunchParams,
  sanitizeGroupCode,
  sanitizeStudentName,
  type LaunchParams,
} from "./model/launchParams";
export {
  buildModuleStats,
  buildResultReport,
  type ModuleStats,
  type ResultReport,
} from "./model/report";
export {
  isTrackFinished,
  TRACK_IDS,
  type TrackId,
  TRACKS,
  trackLevels,
  trackScope,
  type TrackDef,
} from "./model/tracks";
