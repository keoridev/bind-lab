import { TRACKS, type TrackDef } from "@/entities/session";

export type Scenario = TrackDef;

export const SCENARIOS: Scenario[] = [
  TRACKS["from-scratch"],
  TRACKS["speed-up"],
  TRACKS.check,
];
