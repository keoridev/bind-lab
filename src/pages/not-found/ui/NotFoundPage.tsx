import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useSessionStore } from "@/entities/session";
import { ROUTES } from "@/shared/config";
import { Button } from "@/shared/ui";

export function NotFoundPage() {
  const navigate = useNavigate();
  const findSecret = useSessionStore((s) => s.findSecret);
  useEffect(() => findSecret("secret_404"), [findSecret]);
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-bg-primary px-4 text-center text-text-primary">
      <img src="/stickers/secret_404.svg" alt="" className="h-32 w-32" />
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
