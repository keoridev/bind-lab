import { lazy, Suspense, type ReactNode } from "react";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { Toaster } from "sonner";
import { SESSION_STORAGE_KEY, useSessionStore } from "@/entities/session";
import { SecretHunter, StickerParty } from "@/features/stickers";
import { SystemKeyboardBridge } from "@/features/system-keyboard";
import { NotFoundPage } from "@/pages/not-found";
import { SandboxPage } from "@/pages/sandbox";
import { StartPage } from "@/pages/start";
import { ROUTES } from "@/shared/config";
import { useTheme } from "@/shared/lib";
import { PageLoader } from "@/shared/ui";

const ResultsPage = lazy(() =>
  import("@/pages/results").then((m) => ({ default: m.ResultsPage }))
);
const ProfilePage = lazy(() =>
  import("@/pages/profile").then((m) => ({ default: m.ProfilePage }))
);
const AlbumPage = lazy(() =>
  import("@/pages/album").then((m) => ({ default: m.AlbumPage }))
);
const GamesPage = lazy(() =>
  import("@/pages/games").then((m) => ({ default: m.GamesPage }))
);

const AdminPage = lazy(() =>
  import("@/pages/admin").then((m) => ({ default: m.AdminPage }))
);

function withSuspense(node: ReactNode) {
  return <Suspense fallback={<PageLoader />}>{node}</Suspense>;
}

function RouteErrorFallback() {
  return (
    <div
      role="alert"
      className="flex min-h-screen flex-col items-center justify-center gap-4 bg-bg-primary p-6 text-center text-text-primary"
    >
      <h1 className="text-xl font-semibold">Произошла ошибка интерфейса</h1>
      <p className="max-w-md text-sm text-text-secondary">
        Попробуй обновить страницу или сбросить сохранённый прогресс.
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
        >
          Обновить страницу
        </button>
        <button
          type="button"
          onClick={() => {
            // Удаляем только прогресс BindLab, не трогая чужие данные сайта
            localStorage.removeItem(SESSION_STORAGE_KEY);
            window.location.href = ROUTES.HOME;
          }}
          className="rounded-lg border border-border-subtle bg-bg-card px-4 py-2 text-xs font-medium text-text-primary hover:border-border-strong"
        >
          Сбросить прогресс
        </button>
      </div>
    </div>
  );
}

/** Главная: сначала стартовый экран, после выбора урока — тренажёр. */
function HomeRoute() {
  const homeOpen = useSessionStore((s) => s.homeOpen);
  return homeOpen ? <StartPage /> : <SandboxPage />;
}

const router = createBrowserRouter([
  {
    path: ROUTES.HOME,
    element: <HomeRoute />,
    errorElement: <RouteErrorFallback />,
  },
  {
    path: ROUTES.SANDBOX,
    element: <HomeRoute />,
    errorElement: <RouteErrorFallback />,
  },
  {
    path: ROUTES.GAMES,
    element: withSuspense(<GamesPage />),
    errorElement: <RouteErrorFallback />,
  },
  {
    path: ROUTES.PROFILE,
    element: withSuspense(<ProfilePage />),
    errorElement: <RouteErrorFallback />,
  },
  {
    path: ROUTES.ALBUM,
    element: withSuspense(<AlbumPage />),
    errorElement: <RouteErrorFallback />,
  },
  {
    path: ROUTES.RESULTS,
    element: withSuspense(<ResultsPage />),
    errorElement: <RouteErrorFallback />,
  },
  {
    path: ROUTES.ADMIN,
    element: withSuspense(<AdminPage />),
    errorElement: <RouteErrorFallback />,
  },
  {
    path: "*",
    element: <NotFoundPage />,
    errorElement: <RouteErrorFallback />,
  },
]);

export function AppProviders() {
  const { theme } = useTheme();

  return (
    <>
      <RouterProvider router={router} />
      {/* Настольная версия: системный перехват клавиш (в браузере ничего не делает) */}
      <SystemKeyboardBridge />
      <StickerParty onOpenAlbum={(id) => void router.navigate(`${ROUTES.ALBUM}?sticker=${id}`)} />
      <SecretHunter />
      <Toaster
        theme={theme}
        position="bottom-right"
        toastOptions={{
          style: {
            background: "var(--bl-bg-card)",
            border: "1px solid var(--bl-border-subtle)",
            color: "var(--bl-text-primary)",
            boxShadow: "var(--bl-shadow-card)",
          },
        }}
      />
    </>
  );
}
