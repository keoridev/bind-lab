export const ROUTES = {
  HOME: "/",
  SANDBOX: "/sandbox",
  RESULTS: "/results",
  TEACHER: "/teacher",
} as const;

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES];

