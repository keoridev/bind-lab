import { HeroUIProvider } from "@heroui/react";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { Toaster } from "sonner";
import { ResultsPage } from "@/pages/results";
import { SandboxPage } from "@/pages/sandbox";
import { ROUTES } from "@/shared/config";

function RouteErrorFallback() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#09090B] p-6 text-center text-[#FAFAFA]">
      <h1 className="text-xl font-semibold">Произошла ошибка интерфейса</h1>
      <p className="max-w-md text-sm text-[#A1A1AA]">
        Попробуйте обновить страницу или сбросить сохранённый прогресс.
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5558E6]"
        >
          Обновить страницу
        </button>
        <button
          type="button"
          onClick={() => {
            localStorage.clear();
            window.location.href = ROUTES.HOME;
          }}
          className="rounded-lg border border-[#27272A] bg-[#18181B] px-4 py-2 text-xs font-medium text-[#FAFAFA] hover:border-[#3F3F46]"
        >
          Сбросить прогресс
        </button>
      </div>
    </div>
  );
}

const router = createBrowserRouter([
  {
    path: ROUTES.HOME,
    element: <SandboxPage />,
    errorElement: <RouteErrorFallback />,
  },
  {
    path: ROUTES.SANDBOX,
    element: <SandboxPage />,
    errorElement: <RouteErrorFallback />,
  },
  {
    path: ROUTES.RESULTS,
    element: <ResultsPage />,
    errorElement: <RouteErrorFallback />,
  },
  {
    path: "*",
    element: <SandboxPage />,
    errorElement: <RouteErrorFallback />,
  },
]);

export function AppProviders() {
  return (
    <HeroUIProvider>
      <RouterProvider router={router} />
      <Toaster
        theme="dark"
        position="bottom-right"
        toastOptions={{
          style: {
            background: "#18181B",
            border: "1px solid #27272A",
            color: "#FAFAFA",
          },
        }}
      />
    </HeroUIProvider>
  );
}
