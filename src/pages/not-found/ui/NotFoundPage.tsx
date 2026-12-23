import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/shared/config";
import { Button } from "@/shared/ui";

export function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-bg-primary px-4 text-center text-text-primary">
      <h1 className="text-3xl font-extrabold">Такой страницы нет</h1>
      <p className="max-w-md text-lg text-text-secondary">
        Проверь адрес: возможно, в нём опечатка. Или вернись к урокам.
      </p>
      <Button
        size="lg"
        variant="primary"
        className="font-bold"
        onClick={() => navigate(ROUTES.HOME)}
      >
        Вернуться к урокам
      </Button>
    </main>
  );
}
