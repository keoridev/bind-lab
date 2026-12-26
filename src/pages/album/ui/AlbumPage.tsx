import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ColoringStudio, type ColoringPage, loadColoringPages, StickerBook, useStickers } from "@/features/stickers";
import { PageLoader } from "@/shared/ui";
import { TrainerHeader } from "@/widgets/trainer-header";

/** Книга наклеек и стол для раскрашивания. */
export function AlbumPage() {
  const [params, setParams] = useSearchParams();
  const stickers = useStickers();
  const [coloring, setColoring] = useState<ColoringPage[] | null>(null);

  useEffect(() => {
    let alive = true;
    loadColoringPages()
      .catch(() => [])
      .then((pages) => {
        if (alive) setColoring(pages);
      });
    return () => {
      alive = false;
    };
  }, []);

  const page = Math.max(0, Math.trunc(Number(params.get("page"))) - 1 || 0);
  const got = stickers.filter((s) => s.unlocked).length;
  const picture = coloring?.find((p) => p.id === params.get("color") && p.need <= got);

  // Из картинки возвращаемся на верх книги, а не в середину страницы
  const pictureId = picture?.id;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pictureId]);

  return (
    <div className="flex min-h-screen flex-col bg-bg-primary text-text-primary">
      <TrainerHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-5 sm:px-6">
        {!coloring ? (
          <PageLoader />
        ) : picture ? (
          <ColoringStudio
            key={picture.id}
            page={picture}
            stickers={stickers}
            onClose={() => setParams({ page: String(page + 1) })}
          />
        ) : (
          <StickerBook
            stickers={stickers}
            coloring={coloring}
            page={page}
            stickerId={params.get("sticker")}
            onPage={(to) => setParams({ page: String(to + 1) }, { replace: true })}
            onColor={(id) => setParams({ page: params.get("page") ?? "1", color: id })}
          />
        )}
      </main>
    </div>
  );
}
