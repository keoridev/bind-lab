import { PAGE_H, PAGE_W } from "./coloring";

const WIDTH = 1600;

const asDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** Превращает рисунок с наклейками в картинку PNG и отдаёт браузеру на скачивание. */
export async function savePicture(svg: SVGSVGElement, title: string): Promise<void> {
  const height = (WIDTH * PAGE_H) / PAGE_W;
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("width", String(WIDTH));
  copy.setAttribute("height", String(height));
  copy.querySelectorAll("[data-tool]").forEach((el) => el.remove());
  // Внутри картинки ссылки на файлы не работают: вкладываем наклейки целиком
  await Promise.all(
    [...copy.querySelectorAll("image")].map(async (img) => {
      const res = await fetch(img.getAttribute("href")!);
      img.setAttribute("href", await asDataUrl(await res.blob()));
    }),
  );
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, WIDTH, height);
  ctx.drawImage(image, 0, 0, WIDTH, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("canvas");
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${title}.png`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
