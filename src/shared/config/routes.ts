export const ROUTES = {
  HOME: "/",
  SANDBOX: "/sandbox",
  PROFILE: "/profile",
  RESULTS: "/results",
} as const;

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES];

