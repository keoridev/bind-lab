export const ROUTES = {
  HOME: "/",
  SANDBOX: "/sandbox",
  GAMES: "/games",
  PROFILE: "/profile",
  ALBUM: "/album",
  RESULTS: "/results",
  ADMIN: "/admin",
} as const;

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES];

