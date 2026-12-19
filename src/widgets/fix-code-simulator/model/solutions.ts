import type { CodeState } from "./types";

/**
 * Эталонные решения для автотестов и проверки в браузере.
 * Интерфейс берёт отсюда только картинку «как должно выглядеть» (см. target.ts) — код решения не показывается.
 * У каждой задачи 1–2 разных рабочих варианта: проверка не должна зависеть от формулировки.
 */
type Patch = (code: CodeState) => CodeState;

const replaceIn =
  (field: keyof CodeState, from: string, to: string): Patch =>
  (code) => {
    if (!code[field].includes(from)) {
      throw new Error(`В ${field} нет фрагмента: ${from}`);
    }
    return { ...code, [field]: code[field].replace(from, to) };
  };

export const FIXCODE_SOLUTIONS: Record<string, Patch[]> = {
  fc_early_close: [
    (code) => ({
      ...code,
      html: `<div class="card">
  <h3 class="title">Скидка 20%</h3>
  <p class="text">Только до пятницы.</p>
  <a class="btn" href="#">Забрать</a>
</div>`,
    }),
  ],
  fc_lost_child: [
    (code) => ({
      ...code,
      html: `<ul class="menu">
  <li class="item">Главная</li>
  <li class="item">Курсы</li>
  <li class="item">Контакты</li>
</ul>`,
    }),
  ],
  fc_heading_order: [
    (code) => ({
      ...code,
      html: `<section class="hero">
  <h2 class="title">Школа вёрстки</h2>
  <p class="lead">Учим вёрстку на живых примерах.</p>
  <div class="actions">
    <a class="btn" href="#">Начать</a>
  </div>
</section>`,
    }),
  ],
  fc_flex_wrong: [
    (code) =>
      replaceIn("css", "  gap: 12px;\n}", "  display: flex;\n  gap: 12px;\n}")(
        replaceIn("css", ".box {\n  display: flex;\n", ".box {\n")(code)
      ),
    // другой допустимый вариант: grid в строку
    (code) =>
      replaceIn(
        "css",
        "  gap: 12px;\n}",
        "  display: grid;\n  grid-auto-flow: column;\n  justify-content: start;\n  gap: 12px;\n}"
      )(code),
  ],
  fc_grandchild: [
    // 1) убрать обёртку
    (code) => ({
      ...code,
      html: `<div class="row">
  <div class="box">A</div>
  <div class="box">B</div>
  <div class="box">C</div>
</div>`,
    }),
    // 2) перенести flex и gap на обёртку
    (code) =>
      replaceIn(
        "css",
        ".box {",
        ".inner {\n  display: flex;\n  gap: 16px;\n}\n.box {"
      )(code),
  ],
  fc_row_gap: [
    (code) =>
      replaceIn(
        "css",
        ".tags {\n",
        ".tags {\n  display: flex;\n  gap: 8px;\n"
      )(code),
    // тот же результат через margin у детей, без gap
    (code) =>
      replaceIn(
        "css",
        ".tags {\n",
        ".tags {\n  display: flex;\n"
      )(replaceIn("css", "margin-bottom: 0;", "margin-right: 10px;")(code)),
  ],
  fc_actions: [
    (code) =>
      replaceIn(
        "css",
        ".actions { }",
        ".actions {\n  display: flex;\n  gap: 8px;\n}"
      )(
        replaceIn(
          "css",
          ".panel {\n",
          ".panel {\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n"
        )(code)
      ),
    // margin-left: auto вместо space-between
    (code) =>
      replaceIn(
        "css",
        ".actions { }",
        ".actions {\n  display: flex;\n  gap: 8px;\n  margin-left: auto;\n}"
      )(
        replaceIn(
          "css",
          ".panel {\n",
          ".panel {\n  display: flex;\n  align-items: center;\n"
        )(code)
      ),
  ],
  fc_profile: [
    (code) =>
      replaceIn(
        "css",
        "  gap: 8px;\n}",
        "  flex-direction: column;\n  gap: 8px;\n}"
      )(replaceIn("css", ".card {\n", ".card {\n  display: flex;\n")(code)),
  ],
  fc_combo: [
    (code) =>
      replaceIn(
        "css",
        ".link {",
        ".links {\n  display: flex;\n  gap: 12px;\n  margin-right: auto;\n}\n.link {"
      )(
        replaceIn(
          "css",
          ".bar {\n",
          ".bar {\n  display: flex;\n  align-items: center;\n  gap: 16px;\n"
        )({
          ...code,
          html: `<header class="bar">
  <div class="logo">BindLab</div>
  <nav class="links">
    <a class="link" href="#">Курсы</a>
    <a class="link" href="#">Цены</a>
    <a class="link" href="#">Блог</a>
  </nav>
  <button class="cta">Войти</button>
</header>`,
        })
      ),
  ],

  fc_unclosed_tag: [
    (code) => ({
      ...code,
      html: `<div class="cards">
  <div class="card">Карточка 1</div>
  <div class="card">Карточка 2</div>
</div>`,
    }),
  ],
  fc_p_ul: [
    (code) => ({
      ...code,
      html: `<div class="note">Что взять с собой:
  <ul class="list">
    <li>Ноутбук</li>
    <li>Зарядку</li>
  </ul>
</div>`,
    }),
  ],
  fc_ul_links: [
    (code) => ({
      ...code,
      html: `<ul class="nav">
  <li><a class="link" href="#">Главная</a></li>
  <li><a class="link" href="#">Курсы</a></li>
  <li><a class="link" href="#">Контакты</a></li>
</ul>`,
    }),
  ],
  fc_column: [
    (code) =>
      replaceIn("css", "  display: flex;\n  gap: 12px;", "  display: flex;\n  flex-direction: column;\n  gap: 12px;")(code),
    // grid тоже ставит детей друг под другом
    (code) => replaceIn("css", "  display: flex;\n  gap: 12px;", "  display: grid;\n  gap: 12px;")(code),
  ],
  fc_center: [
    (code) =>
      replaceIn("css", "  display: flex;\n  height: 180px;", "  display: flex;\n  justify-content: center;\n  align-items: center;\n  height: 180px;")(code),
    (code) =>
      replaceIn("css", "  display: flex;\n  height: 180px;", "  display: grid;\n  place-items: center;\n  height: 180px;")(code),
    (code) =>
      replaceIn("css", "  border-radius: 50%;\n", "  border-radius: 50%;\n  margin: auto;\n")(code),
  ],
  fc_equal: [
    (code) => replaceIn("css", ".plan {\n", ".plan {\n  flex: 1;\n")(code),
    (code) =>
      replaceIn(
        "css",
        "  display: flex;\n  gap: 10px;",
        "  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  gap: 10px;"
      )(code),
  ],
  fc_search: [
    (code) => replaceIn("css", ".field {\n", ".field {\n  flex: 1;\n")(code),
    (code) => replaceIn("css", ".field {\n", ".field {\n  flex-grow: 1;\n")(code),
  ],
  fc_wrap: [
    (code) =>
      replaceIn("css", ".tags {\n  display: flex;", ".tags {\n  display: flex;\n  flex-wrap: wrap;")(code),
  ],
  fc_product: [
    (code) =>
      replaceIn(
        "css",
        ".photo {",
        ".body { flex: 1; }\n.footer {\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n}\n.photo {"
      )(
        replaceIn(
          "css",
          ".product {\n",
          ".product {\n  display: flex;\n  gap: 12px;\n"
        )({
          ...code,
          html: `<article class="product">
  <div class="photo">IMG</div>
  <div class="body">
    <h3 class="title">Клавиатура K1</h3>
    <p class="desc">Механическая, тихие переключатели.</p>
    <div class="footer">
      <span class="price">4 900 ₽</span>
      <button class="buy">Купить</button>
    </div>
  </div>
</article>`,
        })
      ),
  ],
};

