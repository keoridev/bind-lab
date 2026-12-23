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

  fc_div_siblings: [
    (code) => ({
      ...code,
      html: `<div class="board">
  <div class="card">
    <h3>Урок 1</h3>
  </div>
  <div class="card">
    <h3>Урок 2</h3>
  </div>
</div>`,
    }),
  ],
  fc_card_footer: [
    (code) => ({
      ...code,
      html: `<div class="card">
  <h3 class="title">Домашнее задание</h3>
  <p class="text">Собрать карточку с подвалом.</p>
  <div class="card-footer">
    <button class="btn">Открыть</button>
  </div>
</div>`,
    }),
  ],
  fc_extra_wrapper: [
    (code) => ({
      ...code,
      html: `<div class="grid">
  <div class="tile">HTML</div>
  <div class="tile">CSS</div>
  <div class="tile">JS</div>
</div>`,
    }),
  ],
  fc_sidebar_layout: [
    (code) =>
      replaceIn(
        "css",
        ".layout {\n",
        ".layout {\n  display: flex;\n  gap: 12px;\n"
      )({
        ...code,
        html: `<div class="layout">
  <aside class="sidebar">Меню</aside>
  <main class="content">Рабочая область</main>
</div>`,
      }),
  ],
  fc_nested_badge: [
    (code) =>
      replaceIn(
        "css",
        ".head {\n",
        ".head {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n"
      )({
        ...code,
        html: `<div class="head">
  <h2 class="title">Курс HTML</h2>
  <span class="badge">NEW</span>
</div>`,
      }),
  ],
  fc_modal_footer: [
    (code) =>
      replaceIn(
        "css",
        ".modal-footer {\n",
        ".modal-footer {\n  display: flex;\n  justify-content: flex-end;\n  gap: 8px;\n"
      )(code),
  ],
  fc_stat_row: [
    (code) =>
      replaceIn("css", ".stat {\n", ".stat {\n  flex: 1;\n")(
        replaceIn(
          "css",
          ".stats {\n",
          ".stats {\n  display: flex;\n  gap: 12px;\n"
        )(code)
      ),
  ],
  fc_chat_row: [
    (code) =>
      replaceIn("css", "  width: 140px;\n", "  flex: 1;\n")(
        replaceIn(
          "css",
          ".msg {\n",
          ".msg {\n  display: flex;\n  gap: 10px;\n"
        )(code)
      ),
  ],
  fc_breadcrumbs: [
    (code) =>
      replaceIn(
        "css",
        ".crumbs {\n",
        ".crumbs {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n"
      )({
        ...code,
        html: `<nav class="crumbs">
  <span class="crumb">Главная</span>
  <span class="crumb">Программирование</span>
  <span class="crumb">Вложенность</span>
</nav>`,
      }),
  ],
  fc_course_card: [
    (code) =>
      replaceIn(
        "css",
        ".course-title {",
        ".course-top {\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n}\n.course-title {"
      )({
        ...code,
        html: `<div class="course">
  <div class="course-top">
    <h3 class="course-title">HTML и CSS</h3>
    <span class="course-badge">10 уроков</span>
  </div>
  <p class="course-desc">Разбираемся с вложенностью и Flexbox.</p>
  <button class="course-btn">Начать</button>
</div>`,
      }),
  ],
  fc_bm_padding: [
    replaceIn("css", "padding: 0;", "padding: 16px;"),
  ],
  fc_bm_margin: [
    replaceIn("css", "margin-bottom: 0;", "margin-bottom: 16px;"),
  ],
  fc_bm_border_box: [
    replaceIn("css", "box-sizing: content-box;", "box-sizing: border-box;"),
  ],
  fc_bm_button_box: [
    (code) =>
      replaceIn("css", "border: none;", "border: 2px solid #4f46e5;")(
        replaceIn("css", "padding: 0;", "padding: 10px 18px;")(code)
      ),
  ],
  fc_bm_flex_cards: [
    (code) =>
      replaceIn("css", "padding: 0;", "flex: 1;\n  padding: 16px;")(
        replaceIn(
          "css",
          ".row {\n",
          ".row {\n  display: flex;\n  gap: 12px;\n"
        )(code)
      ),
  ],
};

