export const ROUTES = {
  HOME: "/",
  SANDBOX: "/sandbox",
  RESULTS: "/results",
} as const;

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES];

