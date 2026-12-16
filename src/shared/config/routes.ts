export const ROUTES = {
  HOME: "/",
  SANDBOX: "/sandbox",
  RESULTS: "/results",
  TEACHER: "/teacher",
  TRACK_DONE: "/track-complete",
} as const;

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES];

