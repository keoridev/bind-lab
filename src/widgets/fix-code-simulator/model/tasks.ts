import type { FixCodeTask } from "./types";

/** Тексты задач: сломанный код, подсказки, разбор и проверки. Эталонные решения — в solutions.ts (только для тестов). */
export const FIXCODE_TASKS: Record<string, FixCodeTask> = {
  fc_early_close: {
    levelId: "fc_early_close",
    goal: "Итог: заголовок, текст и кнопка лежат внутри одной карточки.",
    editable: { html: true, css: false },
    focus: ".card",
    starter: {
      html: `<div class="card">
  <h3 class="title">Скидка 20%</h3>
</div>
  <p class="text">Только до пятницы.</p>
  <a class="btn" href="#">Забрать</a>`,
      css: `.card {
  max-width: 300px;
  padding: 16px;
  border: 2px solid #6366f1;
  border-radius: 12px;
  background: #eef2ff;
}
.title { margin: 0 0 8px; }
.text { margin: 0 0 12px; }
.btn {
  display: inline-block;
  padding: 8px 14px;
  border-radius: 8px;
  background: #6366f1;
  color: #fff;
  text-decoration: none;
}`,
    },
    hints: [
      "Включи «Коробки»: синяя рамка показывает, что лежит внутри карточки. Сравни с тем, что нарисовано в рамке.",
      "Посмотри, где стоит первый закрывающий </div>. После него всё остальное уже не внутри карточки.",
      "Закрывающий тег карточки должен стоять после кнопки, а не после заголовка.",
    ],
    explanation:
      "Элемент считается вложенным, если он стоит между открывающим и закрывающим тегом родителя. Как только родитель закрыт, всё, что ниже, становится его соседом, а не ребёнком. Поэтому и рамка, и отступы карточки к тексту с кнопкой не применились.",
    checks: [
      { type: "child", parent: ".card", child: ".title" },
      { type: "child", parent: ".card", child: ".text" },
      { type: "child", parent: ".card", child: ".btn" },
    ],
  },

  fc_lost_child: {
    levelId: "fc_lost_child",
    goal: "Итог: все три пункта лежат внутри одного списка.",
    editable: { html: true, css: false },
    focus: ".menu",
    starter: {
      html: `<ul class="menu">
  <li class="item">Главная</li>
  <li class="item">Курсы</li>
</ul>
<li class="item">Контакты</li>`,
      css: `.menu {
  max-width: 240px;
  margin: 0;
  padding: 8px;
  list-style: none;
  border: 2px solid #0ea5e9;
  border-radius: 10px;
}
.item {
  margin-bottom: 4px;
  padding: 8px 10px;
  border-radius: 6px;
  background: #f0f9ff;
}`,
    },
    hints: [
      "Сколько пунктов лежит внутри рамки меню, а сколько нарисовано всего?",
      "Один <li> написан после закрывающего </ul>, поэтому у него нет родителя-списка.",
      "Перенеси этот <li> выше закрывающего тега списка.",
    ],
    explanation:
      "Пункт <li> должен быть прямым ребёнком списка. Если его написать после </ul>, он «осиротеет»: браузер всё равно покажет его, но стили и поведение списка на него не распространяются.",
    checks: [
      { type: "child", parent: ".menu", child: ".item", all: true },
      { type: "childrenCount", parent: ".menu", selector: ".item", count: 3 },
    ],
  },

  fc_heading_order: {
    levelId: "fc_heading_order",
    goal: "Итог: заголовок, описание и кнопка идут сверху вниз.",
    editable: { html: true, css: false },
    focus: ".hero",
    starter: {
      html: `<section class="hero">
  <p class="lead">Учим вёрстку на живых примерах.</p>
  <div class="actions">
    <a class="btn" href="#">Начать</a>
  </div>
  <h2 class="title">Школа вёрстки</h2>
</section>`,
      css: `.hero {
  padding: 20px;
  border: 2px solid #f59e0b;
  border-radius: 12px;
  background: #fffbeb;
}
.title { margin: 0 0 6px; font-size: 22px; }
.lead { margin: 0 0 12px; color: #52525b; }
.btn {
  display: inline-block;
  padding: 8px 14px;
  border-radius: 8px;
  background: #f59e0b;
  color: #fff;
  text-decoration: none;
}`,
    },
    hints: [
      "Выпиши по порядку, что стоит внутри секции сверху вниз, и сравни с тем, что нужно по задаче.",
      "Заголовок написан последним, а описание и кнопка идут раньше него.",
      "Порядок должен быть таким: заголовок, затем описание, затем блок с кнопкой.",
    ],
    explanation:
      "Порядок тегов в HTML — это порядок элементов на странице. По нему же читает страницу скринридер и ищет заголовки поисковик. CSS может переставить картинку, но структура должна быть логичной уже в разметке.",
    checks: [
      { type: "child", parent: ".hero", child: ".title" },
      { type: "child", parent: ".hero", child: ".lead" },
      { type: "child", parent: ".hero", child: ".actions" },
      { type: "order", parent: ".hero", selectors: [".title", ".lead", ".actions"] },
      { type: "child", parent: ".actions", child: ".btn" },
    ],
  },

  fc_flex_wrong: {
    levelId: "fc_flex_wrong",
    goal: "Итог: три коробки стоят в одной строке.",
    editable: { html: false, css: true },
    focus: ".row",
    starter: {
      html: `<div class="row">
  <div class="box">1</div>
  <div class="box">2</div>
  <div class="box">3</div>
</div>`,
      css: `.row {
  padding: 12px;
  border: 2px solid #8b5cf6;
  border-radius: 10px;
  gap: 12px;
}
.box {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 80px;
  height: 80px;
  border-radius: 8px;
  background: #ede9fe;
  font-weight: 700;
}`,
    },
    hints: [
      "Найди в CSS строку display: flex. У какого селектора она стоит?",
      "display: flex раскладывает прямых детей того элемента, у которого он написан. Здесь он стоит у коробок, а раскладывать их должен их родитель.",
      "Убери display: flex у .box и задай его тому элементу, внутри которого лежат коробки.",
    ],
    explanation:
      "display: flex включает раскладку у контейнера и действует на его прямых детей. Если повесить его на ребёнка, flex-контейнером станет он сам, а соседи так и останутся блоками друг под другом. Gap без flex у родителя тоже ничего не делает.",
    checks: [{ type: "sameRow", selectors: [".box"] }],
  },

  fc_grandchild: {
    levelId: "fc_grandchild",
    goal: "Итог: три коробки в строке, между ними отступ.",
    editable: { html: true, css: true },
    focus: ".row",
    starter: {
      html: `<div class="row">
  <div class="inner">
    <div class="box">A</div>
    <div class="box">B</div>
    <div class="box">C</div>
  </div>
</div>`,
      css: `.row {
  display: flex;
  gap: 16px;
  padding: 12px;
  border: 2px solid #ec4899;
  border-radius: 10px;
}
.box {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 72px;
  height: 72px;
  border-radius: 8px;
  background: #fce7f3;
  font-weight: 700;
}`,
    },
    hints: [
      "Включи «Коробки». Какие элементы подсвечены зелёным пунктиром как прямые дети .row, а какие лишь серыми точками?",
      "У .row есть display: flex и gap, но они действуют только на его прямых детей. Коробки лежат на уровень глубже, их родитель .inner.",
      "Есть два пути: убрать лишнюю обёртку .inner или перенести display: flex и gap на неё.",
    ],
    explanation:
      "Flex и gap работают на один уровень вниз: только между прямыми детьми контейнера. Лишний div превращает детей во внуков, и тогда родитель их уже не видит. Лечится двумя способами: убрать обёртку или сделать flex-контейнером саму обёртку, поэтому подходят оба варианта.",
    checks: [
      { type: "sameRow", selectors: [".box"] },
      { type: "gapAtLeast", selector: ".box", px: 12 },
    ],
  },

  fc_row_gap: {
    levelId: "fc_row_gap",
    goal: "Итог: три тега в одной строке, между ними 8px.",
    editable: { html: false, css: true },
    focus: ".tags",
    starter: {
      html: `<div class="tags">
  <span class="tag">HTML</span>
  <span class="tag">CSS</span>
  <span class="tag">Flexbox</span>
</div>`,
      css: `.tags {
  padding: 12px;
  border: 2px solid #14b8a6;
  border-radius: 10px;
}
.tag {
  display: block;
  width: 90px;
  margin-bottom: 0;
  padding: 6px 10px;
  border-radius: 999px;
  background: #ccfbf1;
  text-align: center;
}`,
    },
    hints: [
      "Теги — прямые дети .tags. Какое правило отвечает за то, как .tags раскладывает детей?",
      "У .tags нет ни раскладки, ни отступа между детьми. Каждый тег поэтому занимает свою строку.",
      "Дай .tags раскладку flex и отступ gap: 8px.",
    ],
    explanation:
      "Раскладкой детей управляет родитель: display: flex ставит их в строку, а gap задаёт расстояние между ними. Это удобнее, чем margin у каждого ребёнка: отступ появляется только между элементами, а не по краям.",
    checks: [
      { type: "sameRow", selectors: [".tag"] },
      { type: "gapAtLeast", selector: ".tag", px: 8 },
    ],
  },

  fc_actions: {
    levelId: "fc_actions",
    goal: "Итог: заголовок слева, кнопки справа, всё на одной линии.",
    editable: { html: false, css: true },
    focus: ".panel",
    starter: {
      html: `<div class="panel">
  <h3 class="title">Заказ №128</h3>
  <div class="actions">
    <button class="btn">Отмена</button>
    <button class="btn primary">Оплатить</button>
  </div>
</div>`,
      css: `.panel {
  padding: 12px 16px;
  border: 2px solid #3b82f6;
  border-radius: 10px;
}
.title { margin: 0; font-size: 18px; }
.actions { }
.btn {
  padding: 8px 14px;
  border: 1px solid #93c5fd;
  border-radius: 8px;
  background: #eff6ff;
  font: inherit;
}
.primary { background: #3b82f6; border-color: #3b82f6; color: #fff; }`,
    },
    hints: [
      "Включи «Коробки»: у .panel два прямых ребёнка — заголовок и блок с кнопками.",
      "Для .panel нужна раскладка в строку, которая раздвигает детей по краям и выравнивает по центру. А блок .actions сам должен быть flex-контейнером для двух кнопок.",
      "Понадобятся два контейнера: .panel (flex, space-between, align-items: center) и .actions (flex и gap: 8px).",
    ],
    explanation:
      "В интерфейсах вложенные flex-контейнеры встречаются на каждом шагу: внешний раздвигает два блока по краям, внутренний выстраивает кнопки в ряд. Каждый отвечает только за своих прямых детей.",
    checks: [
      { type: "leftToRight", selectors: [".title", ".actions"] },
      { type: "alignCenterY", selectors: [".title", ".actions"] },
      { type: "atEdge", selector: ".actions", within: ".panel", edge: "right", px: 4 },
      { type: "sameRow", selectors: [".btn"] },
      { type: "gapAtLeast", selector: ".btn", px: 8 },
    ],
  },

  fc_profile: {
    levelId: "fc_profile",
    goal: "Итог: слева аватар, справа колонка: имя, должность, город.",
    editable: { html: false, css: true },
    focus: ".card",
    starter: {
      html: `<article class="card">
  <div class="avatar">АВ</div>
  <div class="info">
    <h3 class="name">Анна Волкова</h3>
    <p class="role">Frontend-разработчик</p>
    <p class="city">Казань</p>
  </div>
</article>`,
      css: `.card {
  padding: 16px;
  gap: 16px;
  border: 2px solid #6366f1;
  border-radius: 12px;
}
.avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: #6366f1;
  color: #fff;
  font-weight: 700;
}
.info {
  display: flex;
  gap: 8px;
}
.name, .role, .city { margin: 0; }
.name { font-size: 16px; }
.role, .city { color: #52525b; }`,
    },
    hints: [
      "Здесь два уровня раскладки: внешняя карточка с аватаром и текстом и внутренний блок только с текстом. Какой из них что делает сейчас?",
      "У .card нет flex, поэтому аватар не стоит слева от текста. А у .info flex есть, но направление строка: имя, должность и город стоят рядом.",
      "Внешней карточке нужен display: flex, а у .info нужно задать flex-direction: column.",
    ],
    explanation:
      "Типичная схема карточки: внешний контейнер — ряд (аватар + текст), внутренний — колонка (имя, должность, город). Направление главной оси задаётся flex-direction у того контейнера, чьих детей раскладываем.",
    checks: [
      { type: "child", parent: ".card", child: ".avatar" },
      { type: "child", parent: ".card", child: ".info" },
      { type: "sameRow", selectors: [".avatar", ".info"] },
      { type: "leftToRight", selectors: [".avatar", ".info"] },
      { type: "stacked", selectors: [".name", ".role", ".city"] },
    ],
  },

  fc_combo: {
    levelId: "fc_combo",
    goal: "Итог: логотип слева, ссылки рядом, «Войти» у правого края.",
    editable: { html: true, css: true },
    focus: ".bar",
    starter: {
      html: `<header class="bar">
  <div class="logo">BindLab</div>
  <nav class="links">
    <a class="link" href="#">Курсы</a>
  </nav>
  <a class="link" href="#">Цены</a>
  <a class="link" href="#">Блог</a>
  <button class="cta">Войти</button>
</header>`,
      css: `.bar {
  padding: 12px 16px;
  border: 2px solid #0ea5e9;
  border-radius: 12px;
  background: #f0f9ff;
}
.logo {
  display: flex;
  align-items: center;
  font-weight: 800;
}
.link {
  color: #0369a1;
  text-decoration: none;
}
.cta {
  padding: 8px 14px;
  border: 0;
  border-radius: 8px;
  background: #0ea5e9;
  color: #fff;
  font: inherit;
}`,
    },
    hints: [
      "Починка идёт в два шага: сначала структура в HTML, потом раскладка в CSS. Включи «Коробки» и посмотри, сколько ссылок лежит внутри навигации.",
      "Две ссылки написаны после закрывающего </nav>, а flex стоит у логотипа, а не у шапки. Шапка и навигация — те, кто раскладывает детей.",
      "Перенеси </nav> ниже последней ссылки, затем задай flex шапке (с выравниванием по центру) и навигации (с отступом между ссылками). Кнопку прижми вправо.",
    ],
    explanation:
      "Сначала структура, потом раскладка: пока ссылки не лежат внутри навигации, никакой flex их не соберёт. А когда вложенность верна, каждый контейнер раскладывает только своих прямых детей: шапка — логотип, навигацию и кнопку; навигация — ссылки.",
    checks: [
      { type: "child", parent: ".links", child: ".link", all: true },
      { type: "childrenCount", parent: ".links", selector: ".link", count: 3 },
      { type: "sameRow", selectors: [".logo", ".links", ".cta"] },
      { type: "sameRow", selectors: [".link"] },
      { type: "gapAtLeast", selector: ".link", px: 8 },
      { type: "leftToRight", selectors: [".logo", ".links", ".cta"] },
      { type: "alignCenterY", selectors: [".logo", ".links", ".cta"] },
      { type: "atEdge", selector: ".cta", within: ".bar", edge: "right", px: 4 },
    ],
  },
};
