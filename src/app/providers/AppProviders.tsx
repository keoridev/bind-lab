import { HeroUIProvider } from "@heroui/react";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { Toaster } from "sonner";
import { ResultsPage } from "@/pages/results";
import { SandboxPage } from "@/pages/sandbox";
import { ROUTES } from "@/shared/config";

const router = createBrowserRouter([
  {
    path: ROUTES.HOME,
    element: <SandboxPage />,
  },
  {
    path: ROUTES.SANDBOX,
    element: <SandboxPage />,
  },
  {
    path: ROUTES.RESULTS,
    element: <ResultsPage />,
  },
  {
    path: "*",
    element: <SandboxPage />,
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

