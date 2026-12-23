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
  border: 2px solid #2563eb;
  border-radius: 12px;
  background: #eff6ff;
}
.title { margin: 0 0 8px; }
.text { margin: 0 0 12px; }
.btn {
  display: inline-block;
  padding: 8px 14px;
  border-radius: 8px;
  background: #2563eb;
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
  border: 2px solid #3b82f6;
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
  background: #dbeafe;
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
  border: 2px solid #2563eb;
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
  background: #2563eb;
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

  fc_unclosed_tag: {
    levelId: "fc_unclosed_tag",
    goal: "Итог: две карточки стоят рядом, как прямые дети общего контейнера.",
    editable: { html: true, css: false },
    focus: ".cards",
    starter: {
      html: `<div class="cards">
  <div class="card">Карточка 1
  <div class="card">Карточка 2</div>
</div>`,
      css: `.cards {
  display: flex;
  gap: 12px;
  padding: 12px;
  border: 2px solid #f97316;
  border-radius: 10px;
}
.card {
  flex: 1;
  padding: 12px;
  border: 2px solid #fdba74;
  border-radius: 8px;
  background: #fff7ed;
}`,
    },
    hints: [
      "Включи «Коробки»: сколько зелёных пунктирных детей у синего родителя? Должно быть две карточки.",
      "Вторая карточка оказалась внутри первой: у первой нет закрывающего тега, и браузер вложил соседа в неё.",
      "Закрой первую карточку тегом </div> сразу после её текста.",
    ],
    explanation:
      "Незакрытый тег не вызывает ошибку: браузер сам достраивает дерево и закрывает элементы там, где они кончаются по его догадке. Обычно это приводит к тому, что соседи становятся вложенными друг в друга. Считай открывающие и закрывающие теги, у каждого <div> должен быть свой </div>.",
    checks: [
      { type: "child", parent: ".cards", child: ".card", all: true },
      { type: "childrenCount", parent: ".cards", selector: ".card", count: 2 },
      { type: "sameRow", selectors: [".card"] },
    ],
  },

  fc_p_ul: {
    levelId: "fc_p_ul",
    goal: "Итог: список лежит внутри блока с зелёной рамкой.",
    editable: { html: true, css: false },
    focus: ".note",
    starter: {
      html: `<p class="note">Что взять с собой:
  <ul class="list">
    <li>Ноутбук</li>
    <li>Зарядку</li>
  </ul>
</p>`,
      css: `.note {
  max-width: 300px;
  margin: 0;
  padding: 12px;
  border: 2px solid #22c55e;
  border-radius: 10px;
  background: #f0fdf4;
}
.list {
  margin: 8px 0 0;
  padding-left: 20px;
}`,
    },
    hints: [
      "Включи «Коробки»: лежит ли список внутри рамки?",
      "Тег <p> не может содержать <ul>. Увидев список, браузер сам закрывает абзац, и список остаётся снаружи.",
      "Замени <p class=\"note\"> и его закрывающий тег на <div>.",
    ],
    explanation:
      "У HTML есть правила, какие теги можно вкладывать друг в друга. Абзац <p> содержит только текст и строчные элементы, а блочные вроде <ul> или <div> в нём не допускаются. Нарушишь правило, и браузер молча перестроит дерево, а лишний </p> даст пустой абзац.",
    checks: [{ type: "child", parent: ".note", child: ".list" }],
  },

  fc_ul_links: {
    levelId: "fc_ul_links",
    goal: "Итог: каждая ссылка лежит в своём пункте li внутри списка.",
    editable: { html: true, css: false },
    focus: ".nav",
    starter: {
      html: `<ul class="nav">
  <a class="link" href="#">Главная</a>
  <a class="link" href="#">Курсы</a>
  <a class="link" href="#">Контакты</a>
</ul>`,
      css: `.nav {
  max-width: 260px;
  margin: 0;
  padding: 8px 8px 8px 28px;
  border: 2px solid #a855f7;
  border-radius: 10px;
  background: #faf5ff;
}
li { padding: 4px 0; }
.link { color: #7e22ce; }`,
    },
    hints: [
      "Включи «Коробки»: кто прямые дети списка? Что ты видишь на месте пунктов?",
      "Прямыми детьми <ul> должны быть только <li>, а ссылки лежат внутри них. Сейчас ссылки стоят прямо в списке.",
      "Оберни каждую ссылку в свой тег <li>.",
    ],
    explanation:
      "Структура списка — это ul → li → содержимое пункта. Ссылка, написанная прямо в ul, нарушает схему: пропадают маркеры и отступы пунктов, а скринридер не сообщает «пункт 2 из 3». Каждый элемент списка должен быть прямым ребёнком списка и сам быть li.",
    checks: [
      { type: "childrenCount", parent: ".nav", selector: "li", count: 3 },
      { type: "parentMatches", selector: ".link", parent: "li" },
    ],
  },

  fc_column: {
    levelId: "fc_column",
    goal: "Итог: три шага друг под другом, между ними 12px.",
    editable: { html: false, css: true },
    focus: ".stack",
    starter: {
      html: `<div class="stack">
  <div class="step">Шаг 1</div>
  <div class="step">Шаг 2</div>
  <div class="step">Шаг 3</div>
</div>`,
      css: `.stack {
  display: flex;
  gap: 12px;
  max-width: 260px;
  padding: 12px;
  border: 2px solid #0ea5e9;
  border-radius: 10px;
}
.step {
  padding: 10px 12px;
  border-radius: 8px;
  background: #e0f2fe;
}`,
    },
    hints: [
      "Шаги — прямые дети .stack. Какое у него направление раскладки детей?",
      "display: flex по умолчанию ставит детей в ряд. А для колонки направление нужно изменить.",
      "Добавь .stack строку flex-direction: column.",
    ],
    explanation:
      "У flex-контейнера есть главная ось, по умолчанию горизонтальная (row). flex-direction: column поворачивает её вниз, и дети встают в колонку, а gap продолжает задавать расстояние между ними. Вместо flex подойдёт и grid.",
    checks: [
      {
        type: "stacked",
        selectors: [".step:nth-child(1)", ".step:nth-child(2)", ".step:nth-child(3)"],
      },
      { type: "gapAtLeast", selector: ".step", px: 12, axis: "y" },
    ],
  },

  fc_center: {
    levelId: "fc_center",
    goal: "Итог: кружок ровно по центру рамки.",
    editable: { html: false, css: true },
    focus: ".stage",
    starter: {
      html: `<div class="stage">
  <div class="badge">OK</div>
</div>`,
      css: `.stage {
  display: flex;
  height: 180px;
  border: 2px dashed #94a3b8;
  border-radius: 10px;
}
.badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: #22c55e;
  color: #fff;
  font-weight: 800;
}`,
    },
    hints: [
      "Кружок — ребёнок .stage. Чьи свойства выравнивают его положение внутри рамки?",
      "У .stage flex уже есть, но выравнивания нет. По главной оси работает justify-content, по поперечной align-items.",
      "Добавь .stage justify-content: center и align-items: center.",
    ],
    explanation:
      "Положение ребёнка внутри контейнера задаёт контейнер. justify-content выравнивает детей по главной оси, align-items по поперечной. Свойства align-items у самого кружка выравнивают только текст внутри него, а не его самого.",
    checks: [{ type: "centered", selector: ".badge", within: ".stage" }],
  },

  fc_equal: {
    levelId: "fc_equal",
    goal: "Итог: три тарифа в ряд, все одной ширины.",
    editable: { html: false, css: true },
    focus: ".plans",
    starter: {
      html: `<div class="plans">
  <div class="plan">Бесплатно</div>
  <div class="plan">Стандарт: всё, что нужно для старта</div>
  <div class="plan">Pro</div>
</div>`,
      css: `.plans {
  display: flex;
  gap: 10px;
  padding: 10px;
  border: 2px solid #10b981;
  border-radius: 10px;
}
.plan {
  padding: 12px;
  border-radius: 8px;
  background: #d1fae5;
  text-align: center;
}`,
    },
    hints: [
      "Включи «Коробки» и сравни ширину карточек. От чего она зависит сейчас?",
      "Ширина каждой карточки определяется длиной её текста, поэтому они разные.",
      "Попроси детей делить свободное место поровну: flex: 1 у .plan.",
    ],
    explanation:
      "Без указаний flex-ребёнок занимает ровно столько места, сколько нужно его содержимому. flex: 1 говорит «возьми равную долю свободного места», и ширина перестаёт зависеть от текста. Тот же результат даёт grid с тремя равными колонками.",
    checks: [
      { type: "sameRow", selectors: [".plan"] },
      { type: "equalWidth", selector: ".plan" },
      { type: "fitsWithin", selector: ".plan", within: ".plans" },
    ],
  },

  fc_search: {
    levelId: "fc_search",
    goal: "Итог: поле занимает весь свободный ряд, кнопка стоит у правого края.",
    editable: { html: false, css: true },
    focus: ".search",
    starter: {
      html: `<div class="search">
  <input class="field" type="text" placeholder="Поиск по курсам">
  <button class="go">Найти</button>
</div>`,
      css: `.search {
  display: flex;
  gap: 8px;
  padding: 12px;
  border: 2px solid #2563eb;
  border-radius: 10px;
}
.field {
  width: 120px;
  padding: 8px 10px;
  border: 1px solid #a5b4fc;
  border-radius: 8px;
  font: inherit;
}
.go {
  padding: 8px 14px;
  border: 0;
  border-radius: 8px;
  background: #2563eb;
  color: #fff;
  font: inherit;
}`,
    },
    hints: [
      "Сколько места занимает поле, и что происходит с остатком строки справа?",
      "Ширина поля задана жёстко (width), поэтому остаток никому не достаётся.",
      "Разреши полю растягиваться: flex: 1 (или flex-grow: 1).",
    ],
    explanation:
      "flex-grow отвечает за то, как ребёнок делит остаток свободного места. По умолчанию он равен 0, и остаток остаётся пустым. С flex: 1 поле забирает всё лишнее, а кнопка сохраняет свой размер и оказывается у края.",
    checks: [
      { type: "sameRow", selectors: [".field", ".go"] },
      { type: "widthRatio", selector: ".field", within: ".search", min: 0.6 },
      { type: "atEdge", selector: ".go", within: ".search", edge: "right", px: 4 },
    ],
  },

  fc_wrap: {
    levelId: "fc_wrap",
    goal: "Итог: теги в рамке, не влезающие переносятся на новую строку.",
    editable: { html: false, css: true },
    focus: ".tags",
    starter: {
      html: `<div class="tags">
  <span class="tag">HTML</span>
  <span class="tag">CSS</span>
  <span class="tag">Flexbox</span>
  <span class="tag">Grid</span>
  <span class="tag">Формы</span>
  <span class="tag">Макет</span>
</div>`,
      css: `.tags {
  display: flex;
  gap: 8px;
  max-width: 420px;
  padding: 12px;
  border: 2px solid #f43f5e;
  border-radius: 10px;
}
.tag {
  flex-shrink: 0;
  width: 100px;
  padding: 6px 0;
  border-radius: 999px;
  background: #ffe4e6;
  text-align: center;
}`,
    },
    hints: [
      "Сколько тегов помещается в рамку, и что происходит с остальными?",
      "Flex по умолчанию держит всех детей в одной строке, даже если они не влезают.",
      "Разреши .tags переносить детей: flex-wrap: wrap.",
    ],
    explanation:
      "flex-wrap: wrap позволяет контейнеру перестраивать детей в несколько строк, когда они не помещаются в одну. На этом держатся адаптивные ряды: на узком экране теги, карточки и кнопки сами уходят вниз.",
    checks: [
      { type: "fitsWithin", selector: ".tag", within: ".tags" },
      { type: "rowsAtLeast", selector: ".tag", min: 2 },
    ],
  },

  fc_product: {
    levelId: "fc_product",
    goal: "Итог: фото слева, справа название, описание и «цена · кнопка» у правого края.",
    editable: { html: true, css: true },
    focus: ".product",
    starter: {
      html: `<article class="product">
  <div class="photo">IMG</div>
</article>
  <div class="body">
    <h3 class="title">Клавиатура K1</h3>
    <p class="desc">Механическая, тихие переключатели.</p>
    <div class="footer">
      <span class="price">4 900 ₽</span>
      <button class="buy">Купить</button>
    </div>
  </div>`,
      css: `.product {
  max-width: 440px;
  padding: 12px;
  border: 2px solid #2563eb;
  border-radius: 12px;
}
.photo {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 88px;
  height: 88px;
  border-radius: 8px;
  background: #dbeafe;
  color: #1d4ed8;
  font-weight: 700;
}
.title { margin: 0 0 4px; font-size: 16px; }
.desc { margin: 0 0 10px; color: #52525b; }
.price { font-weight: 800; }
.buy {
  padding: 8px 14px;
  border: 0;
  border-radius: 8px;
  background: #2563eb;
  color: #fff;
  font: inherit;
}`,
    },
    hints: [
      "Работай по слоям. Сначала HTML: включи «Коробки» и посмотри, что лежит внутри карточки.",
      "Блок .body стоит после закрывающего </article>, а у .product нет flex. И у нижней строки тоже: цену с кнопкой надо раздвинуть по краям, при этом правой колонке нужно занять всё оставшееся место.",
      "Перенеси </article> в конец. Затем .product — flex с gap, .body — flex: 1, а нижней строке .footer — flex, space-between и align-items: center.",
    ],
    explanation:
      "Сложная карточка собирается слоями. Структура: карточка → фото и колонка → строка внизу колонки. Раскладка: внешний flex ставит фото и колонку в ряд, колонка забирает остаток ширины, а внутренний flex в .footer раздвигает цену и кнопку. Если правая колонка не растянута, кнопка не дойдёт до края.",
    checks: [
      { type: "child", parent: ".product", child: ".photo" },
      { type: "child", parent: ".product", child: ".body" },
      { type: "child", parent: ".body", child: ".title" },
      { type: "child", parent: ".body", child: ".desc" },
      { type: "child", parent: ".body", child: ".footer" },
      { type: "sameRow", selectors: [".photo", ".body"] },
      { type: "leftToRight", selectors: [".photo", ".body"] },
      { type: "stacked", selectors: [".title", ".desc", ".footer"] },
      { type: "sameRow", selectors: [".price", ".buy"] },
      { type: "alignCenterY", selectors: [".price", ".buy"] },
      { type: "atEdge", selector: ".buy", within: ".product", edge: "right", px: 4 },
    ],
  },

  // ---- Этап 7: Архитектура div — родитель, ребёнок, соседи ----
  fc_div_siblings: {
    levelId: "fc_div_siblings",
    goal: "Итог: обе карточки (.card) лежат прямо внутри .board как соседи, а не друг внутри друга.",
    editable: { html: true, css: false },
    focus: ".board",
    starter: {
      html: `<div class="board">
  <div class="card">
    <h3>Урок 1</h3>
    <div class="card">
      <h3>Урок 2</h3>
    </div>
  </div>
</div>`,
      css: `.board {
  display: flex;
  gap: 12px;
  padding: 12px;
  border: 2px solid #2563eb;
  border-radius: 10px;
}
.card {
  flex: 1;
  padding: 12px;
  border-radius: 8px;
  background: #eff6ff;
  border: 1px solid #93c5fd;
}
h3 { margin: 0; font-size: 15px; }`,
    },
    hints: [
      "Открой вкладку «Дерево» — сейчас у .board только один прямой ребёнок, а вторая карточка стала внуком.",
      "Первый <div class=\"card\"> закрывается слишком поздно — после второй карточки.",
      "Закрой первую карточку </div> сразу после <h3>Урок 1</h3>, до начала второй.",
    ],
    explanation:
      "Два элемента становятся соседями, только когда первый закрылся до того, как открылся второй. Тогда оба лежат на одном уровне внутри родителя .board и красиво встают в ряд.",
    checks: [
      { type: "childrenCount", parent: ".board", selector: ".card", count: 2 },
      { type: "sameRow", selectors: [".card"] },
    ],
  },

  fc_card_footer: {
    levelId: "fc_card_footer",
    goal: "Итог: .card-footer лежит внутри .card, а кнопка .btn — внутри .card-footer.",
    editable: { html: true, css: false },
    focus: ".card",
    starter: {
      html: `<div class="card">
  <h3 class="title">Домашнее задание</h3>
  <p class="text">Собрать карточку с подвалом.</p>
</div>
<div class="card-footer">
  <button class="btn">Открыть</button>
</div>`,
      css: `.card {
  max-width: 340px;
  padding: 14px;
  border: 2px solid #2563eb;
  border-radius: 12px;
  background: #fafafa;
}
.title { margin: 0 0 6px; font-size: 16px; }
.text { margin: 0 0 12px; color: #52525b; }
.card-footer {
  padding-top: 10px;
  border-top: 1px solid #e4e4e7;
}
.btn {
  padding: 7px 14px;
  border: 0;
  border-radius: 8px;
  background: #2563eb;
  color: #fff;
  font: inherit;
}`,
    },
    hints: [
      "Посмотри в «Дереве»: .card-footer сейчас лежит снаружи родителя .card.",
      "Тег </div> после абзаца закрыл .card слишком рано.",
      "Перенеси закрывающий </div> карточки в самый конец, после </div> подвала.",
    ],
    explanation:
      "Когда подвал лежит внутри родительской карточки, он получает общую рамку, фон и отступы. А кнопка остаётся ребёнком подвала и внуком карточки.",
    checks: [
      { type: "child", parent: ".card", child: ".title" },
      { type: "child", parent: ".card", child: ".text" },
      { type: "child", parent: ".card", child: ".card-footer" },
      { type: "child", parent: ".card-footer", child: ".btn" },
      { type: "order", parent: ".card", selectors: [".title", ".text", ".card-footer"] },
    ],
  },

  fc_extra_wrapper: {
    levelId: "fc_extra_wrapper",
    goal: "Итог: три плитки .tile — прямые дети .grid, стоят в одну строку с отступом 10px.",
    editable: { html: true, css: false },
    focus: ".grid",
    starter: {
      html: `<div class="grid">
  <div class="wrap">
    <div class="tile">HTML</div>
    <div class="tile">CSS</div>
    <div class="tile">JS</div>
  </div>
</div>`,
      css: `.grid {
  display: flex;
  gap: 10px;
  padding: 12px;
  border: 2px solid #0ea5e9;
  border-radius: 10px;
}
.tile {
  padding: 10px 18px;
  border-radius: 8px;
  background: #e0f2fe;
  font-weight: 700;
}`,
    },
    hints: [
      "В «Дереве» видно: у .grid только один ребёнок (.wrap), а плитки стали внуками.",
      "display: flex и gap на .grid действуют только на прямых детей, поэтому плитки стоят столбиком.",
      "Удали открывающий <div class=\"wrap\"> и его закрывающий </div>.",
    ],
    explanation:
      "Лишняя обёртка — частая причина, почему flex «не работает». Как только убрали .wrap, плитки снова стали прямыми детьми .grid и выстроились в ряд.",
    checks: [
      { type: "childrenCount", parent: ".grid", selector: ".tile", count: 3 },
      { type: "sameRow", selectors: [".tile"] },
      { type: "gapAtLeast", selector: ".tile", px: 8 },
    ],
  },

  fc_sidebar_layout: {
    levelId: "fc_sidebar_layout",
    goal: "Итог: .sidebar слева и .content справа лежат внутри .layout в одну строку с отступом.",
    editable: { html: true, css: true },
    focus: ".layout",
    starter: {
      html: `<div class="layout">
  <aside class="sidebar">Меню</aside>
</div>
<main class="content">Рабочая область</main>`,
      css: `.layout {
  padding: 12px;
  border: 2px solid #3b82f6;
  border-radius: 10px;
}
.sidebar {
  width: 110px;
  padding: 12px;
  border-radius: 8px;
  background: #dbeafe;
  font-weight: 600;
}
.content {
  flex: 1;
  padding: 12px;
  border-radius: 8px;
  background: #f4f4f5;
}`,
    },
    hints: [
      "Сначала проверь HTML в «Дереве»: .content сейчас снаружи .layout.",
      "Перенеси <main class=\"content\"> внутрь .layout, а затем посмотри на CSS .layout.",
      "Добавь .layout display: flex и gap: 12px.",
    ],
    explanation:
      "Сначала чиним дерево (оба блока — прямые дети .layout), потом включаем flex на родителе. Тогда .sidebar остаётся слева, а .content с flex: 1 забирает остаток ширины.",
    checks: [
      { type: "child", parent: ".layout", child: ".sidebar" },
      { type: "child", parent: ".layout", child: ".content" },
      { type: "sameRow", selectors: [".sidebar", ".content"] },
      { type: "leftToRight", selectors: [".sidebar", ".content"] },
    ],
  },

  fc_nested_badge: {
    levelId: "fc_nested_badge",
    goal: "Итог: .badge лежит внутри .head справа от .title на одной линии по центру.",
    editable: { html: true, css: true },
    focus: ".head",
    starter: {
      html: `<div class="head">
  <h2 class="title">Курс HTML</h2>
</div>
<span class="badge">NEW</span>`,
      css: `.head {
  padding: 10px 14px;
  border: 2px solid #10b981;
  border-radius: 10px;
}
.title { margin: 0; font-size: 16px; }
.badge {
  padding: 2px 8px;
  border-radius: 999px;
  background: #d1fae5;
  color: #065f46;
  font-size: 11px;
  font-weight: 700;
}`,
    },
    hints: [
      "В «Дереве» видно, что .badge стоит после закрывающего </div> у .head.",
      "Перенеси .badge внутрь .head, а затем добавь .head display: flex и gap: 8px.",
      "Для ровной линии по вертикали добавь .head align-items: center.",
    ],
    explanation:
      "Когда .title и .badge — прямые дети одного flex-родителя .head с align-items: center, они стоят аккуратно рядом на одной линии.",
    checks: [
      { type: "child", parent: ".head", child: ".title" },
      { type: "child", parent: ".head", child: ".badge" },
      { type: "sameRow", selectors: [".title", ".badge"] },
      { type: "leftToRight", selectors: [".title", ".badge"] },
      { type: "alignCenterY", selectors: [".title", ".badge"] },
    ],
  },

  // ---- Этап 8: Реальные интерфейсы ----
  fc_modal_footer: {
    levelId: "fc_modal_footer",
    goal: "Итог: кнопки «Отмена» и «Сохранить» стоят в ряд справа с отступом 8px.",
    editable: { html: false, css: true },
    focus: ".modal-footer",
    starter: {
      html: `<div class="modal-footer">
  <button class="btn cancel">Отмена</button>
  <button class="btn save">Сохранить</button>
</div>`,
      css: `.modal-footer {
  padding: 12px;
  border: 2px solid #3f3f46;
  border-radius: 10px;
}
.btn {
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid #d4d4d8;
  background: #fff;
  font: inherit;
}
.save {
  border-color: #18181b;
  background: #18181b;
  color: #fff;
}`,
    },
    hints: [
      "Сейчас у .modal-footer нет flex, поэтому кнопки не прижаты вправо и нет gap.",
      "Добавь .modal-footer display: flex и gap: 8px.",
      "Чтобы прижать детей к правому краю, добавь justify-content: flex-end.",
    ],
    explanation:
      "justify-content: flex-end сдвигает всех прямых детей flex-контейнера к правому краю, сохраняя их порядок и отступ gap.",
    checks: [
      { type: "sameRow", selectors: [".cancel", ".save"] },
      { type: "leftToRight", selectors: [".cancel", ".save"] },
      { type: "gapAtLeast", selector: ".btn", px: 6 },
      { type: "atEdge", selector: ".save", within: ".modal-footer", edge: "right", px: 4 },
    ],
  },

  fc_stat_row: {
    levelId: "fc_stat_row",
    goal: "Итог: три карточки метрик в одну строку, равной ширины, с отступом 12px.",
    editable: { html: false, css: true },
    focus: ".stats",
    starter: {
      html: `<div class="stats">
  <div class="stat">12 уроков</div>
  <div class="stat">98% точность</div>
  <div class="stat">5 дн.</div>
</div>`,
      css: `.stats {
  padding: 12px;
  border: 2px solid #2563eb;
  border-radius: 10px;
}
.stat {
  padding: 12px;
  border-radius: 8px;
  background: #eff6ff;
  text-align: center;
  font-weight: 700;
}`,
    },
    hints: [
      "Сначала поставь детей .stats в ряд: display: flex и gap: 12px.",
      "После этого карточки будут разной ширины из-за разной длины текста.",
      "Добавь .stat правило flex: 1, чтобы все три делили ширину поровну.",
    ],
    explanation:
      "Связка display: flex + gap у родителя и flex: 1 у детей — стандартный приём для равных карточек метрик.",
    checks: [
      { type: "sameRow", selectors: [".stat"] },
      { type: "equalWidth", selector: ".stat" },
      { type: "gapAtLeast", selector: ".stat", px: 10 },
      { type: "fitsWithin", selector: ".stat", within: ".stats" },
    ],
  },

  fc_chat_row: {
    levelId: "fc_chat_row",
    goal: "Итог: аватар слева, облако .bubble справа в одну строку и растянуто на остаток ширины.",
    editable: { html: false, css: true },
    focus: ".msg",
    starter: {
      html: `<div class="msg">
  <div class="avatar">А</div>
  <div class="bubble">Привет! Ты уже прошёл уровень по Flexbox?</div>
</div>`,
      css: `.msg {
  padding: 12px;
  border: 2px solid #16a34a;
  border-radius: 10px;
}
.avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #16a34a;
  color: #fff;
  font-weight: 700;
}
.bubble {
  width: 140px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #dcfce7;
}`,
    },
    hints: [
      "Аватар и облако сейчас друг под другом — нужен flex у родителя .msg.",
      "У .bubble стоит жёсткая ширина 140px — убери её или перекрой через flex: 1.",
      "Добавь .msg display: flex; gap: 10px; а .bubble — flex: 1.",
    ],
    explanation:
      "Фиксированный аватар с flex-shrink: 0 не сжимается, а сосед .bubble с flex: 1 аккуратно забирает всю оставшуюся ширину строки.",
    checks: [
      { type: "sameRow", selectors: [".avatar", ".bubble"] },
      { type: "leftToRight", selectors: [".avatar", ".bubble"] },
      { type: "widthRatio", selector: ".bubble", within: ".msg", min: 0.6 },
    ],
  },

  fc_breadcrumbs: {
    levelId: "fc_breadcrumbs",
    goal: "Итог: все 3 пункта .crumb внутри .crumbs в одну строку с отступом 8px.",
    editable: { html: true, css: true },
    focus: ".crumbs",
    starter: {
      html: `<nav class="crumbs">
  <span class="crumb">Главная</span>
  <span class="crumb">Программирование</span>
</nav>
<span class="crumb">Вложенность</span>`,
      css: `.crumbs {
  padding: 10px 14px;
  border: 2px solid #f59e0b;
  border-radius: 10px;
}
.crumb {
  padding: 4px 10px;
  border-radius: 6px;
  background: #fef3c7;
  font-size: 13px;
}`,
    },
    hints: [
      "Посмотри в «Дереве»: третий пункт «Вложенность» оказался за пределами <nav class=\"crumbs\">.",
      "Перенеси его внутрь <nav>, до закрывающего </nav>.",
      "В CSS добавь .crumbs display: flex; align-items: center; gap: 8px.",
    ],
    explanation:
      "Навигационная цепочка — это единый родитель <nav>, внутри которого все шаги лежат прямыми детьми и выстроены в ряд.",
    checks: [
      { type: "childrenCount", parent: ".crumbs", selector: ".crumb", count: 3 },
      { type: "sameRow", selectors: [".crumb"] },
      { type: "gapAtLeast", selector: ".crumb", px: 6 },
    ],
  },

  fc_course_card: {
    levelId: "fc_course_card",
    goal: "Итог: всё внутри .course; в шапке .course-top название слева и бейдж справа, ниже описание и кнопка.",
    editable: { html: true, css: true },
    focus: ".course",
    starter: {
      html: `<div class="course">
  <div class="course-top">
    <h3 class="course-title">HTML и CSS</h3>
  </div>
  <span class="course-badge">10 уроков</span>
  <p class="course-desc">Разбираемся с вложенностью и Flexbox.</p>
</div>
<button class="course-btn">Начать</button>`,
      css: `.course {
  max-width: 360px;
  padding: 14px;
  border: 2px solid #18181b;
  border-radius: 12px;
}
.course-title { margin: 0; font-size: 16px; }
.course-badge {
  padding: 2px 8px;
  border-radius: 999px;
  background: #e4e4e7;
  font-size: 11px;
  font-weight: 700;
}
.course-desc { margin: 8px 0 12px; color: #52525b; }
.course-btn {
  padding: 8px 14px;
  border: 0;
  border-radius: 8px;
  background: #18181b;
  color: #fff;
  font: inherit;
}`,
    },
    hints: [
      "В HTML две ошибки: бейдж выпал из .course-top, а кнопка выпала из .course.",
      "Перенеси .course-badge внутрь .course-top, а .course-btn — внутрь .course.",
      "В CSS задай .course-top display: flex; justify-content: space-between; align-items: center.",
    ],
    explanation:
      "Дерево карточки читается сверху вниз: родитель .course → три прямых ребёнка (.course-top, .course-desc, .course-btn) → внутри .course-top два внука (.course-title и .course-badge), разведённые по краям.",
    checks: [
      { type: "child", parent: ".course", child: ".course-top" },
      { type: "child", parent: ".course", child: ".course-desc" },
      { type: "child", parent: ".course", child: ".course-btn" },
      { type: "child", parent: ".course-top", child: ".course-title" },
      { type: "child", parent: ".course-top", child: ".course-badge" },
      { type: "sameRow", selectors: [".course-title", ".course-badge"] },
      { type: "alignCenterY", selectors: [".course-title", ".course-badge"] },
      { type: "atEdge", selector: ".course-badge", within: ".course-top", edge: "right", px: 4 },
      { type: "stacked", selectors: [".course-top", ".course-desc", ".course-btn"] },
    ],
  },

  // ---- Этап 9: Box Model и Flexbox ----
  fc_bm_padding: {
    levelId: "fc_bm_padding",
    goal: "Итог: внутри рамки .card есть воздух со всех сторон (padding не меньше 12px).",
    editable: { html: false, css: true },
    focus: ".card",
    starter: {
      html: `<div class="card">
  <h3 class="title">Заметка дня</h3>
  <p class="text">Внутренний отступ padding отделяет текст от рамки.</p>
</div>`,
      css: `.card {
  max-width: 320px;
  padding: 0;
  border: 2px solid #6366f1;
  border-radius: 12px;
  background: #ffffff;
}
.title { margin: 0 0 6px; font-size: 16px; }
.text { margin: 0; color: #52525b; }`,
    },
    hints: [
      "Посмотри на свойство padding в правиле .card — сейчас оно равно 0.",
      "Замени padding: 0; на padding: 16px; — текст сразу отойдёт от рамки.",
    ],
    explanation:
      "padding — это внутренний отступ между содержимым и рамкой. Он делает карточку просторной и не меняет расстояние до соседей снаружи.",
    checks: [{ type: "paddingAtLeast", selector: ".card", px: 12 }],
  },

  fc_bm_margin: {
    levelId: "fc_bm_margin",
    goal: "Итог: две карточки .card стоят друг под другом с внешним отступом не меньше 12px.",
    editable: { html: false, css: true },
    focus: ".list",
    starter: {
      html: `<div class="list">
  <div class="card">Урок 1: Внутренний отступ</div>
  <div class="card">Урок 2: Внешний отступ</div>
</div>`,
      css: `.list {
  max-width: 320px;
}
.card {
  padding: 12px 14px;
  margin-bottom: 0;
  border: 2px solid #cbd5e1;
  border-radius: 10px;
  background: #ffffff;
}`,
    },
    hints: [
      "Карточки прилипли друг к другу, потому что margin-bottom равен 0.",
      "Замени margin-bottom: 0; на margin-bottom: 16px; (или задай .list display: flex; flex-direction: column; gap: 16px;).",
    ],
    explanation:
      "margin отталкивает соседние блоки снаружи рамки. В колонке двух элементов можно использовать margin-bottom или gap на flex-родителе.",
    checks: [
      { type: "gapAtLeast", selector: ".card", px: 12, axis: "y" },
    ],
  },

  fc_bm_border_box: {
    levelId: "fc_bm_border_box",
    goal: "Итог: .box имеет box-sizing: border-box и полностью помещается внутри .panel.",
    editable: { html: false, css: true },
    focus: ".panel",
    starter: {
      html: `<div class="panel">
  <div class="box">Я должен влезать ровно в рамку родителя!</div>
</div>`,
      css: `.panel {
  width: 260px;
  padding: 8px;
  border: 2px dashed #3b82f6;
  border-radius: 12px;
  background: #eff6ff;
}
.box {
  width: 100%;
  box-sizing: content-box;
  padding: 20px;
  border: 4px solid #6366f1;
  border-radius: 8px;
  background: #ffffff;
}`,
    },
    hints: [
      "При box-sizing: content-box браузер складывает 100% + padding слева/справа + border слева/справа — блок вылезает вправо.",
      "Замени box-sizing: content-box; на box-sizing: border-box; в правиле .box.",
    ],
    explanation:
      "box-sizing: border-box включает padding и border внутрь заданной ширины width: 100%. Поэтому блок ровно ложится в границы родителя.",
    checks: [
      { type: "boxSizing", selector: ".box", value: "border-box" },
      { type: "fitsWithin", selector: ".box", within: ".panel" },
    ],
  },

  fc_bm_button_box: {
    levelId: "fc_bm_button_box",
    goal: "Итог: у кнопки .cta есть внутренний отступ (от 8px) и видимая рамка (от 2px).",
    editable: { html: false, css: true },
    focus: ".cta",
    starter: {
      html: `<div class="wrap">
  <button class="cta">Подписаться</button>
</div>`,
      css: `.wrap {
  padding: 16px;
}
.cta {
  padding: 0;
  border: none;
  border-radius: 10px;
  background: #eef2ff;
  color: #312e81;
  font: inherit;
  font-weight: 700;
}`,
    },
    hints: [
      "Кнопка сжата по тексту, потому что padding: 0, а border: none скрывает рамку.",
      "Задай padding: 10px 18px; и border: 2px solid #4f46e5; в правиле .cta.",
    ],
    explanation:
      "Два свойства Box Model — padding и border — превращают плоский текст в аккуратную кликабельную кнопку с чёткими границами.",
    checks: [
      { type: "paddingAtLeast", selector: ".cta", px: 8 },
      { type: "borderAtLeast", selector: ".cta", px: 2 },
    ],
  },

  fc_bm_flex_cards: {
    levelId: "fc_bm_flex_cards",
    goal: "Итог: две карточки .item стоят в одну строку равной ширины с gap от 12px и padding от 12px внутри каждой.",
    editable: { html: false, css: true },
    focus: ".row",
    starter: {
      html: `<div class="row">
  <div class="item">
    <h4>Старт</h4>
    <p>Базовые уроки</p>
  </div>
  <div class="item">
    <h4>Профи</h4>
    <p>Реальные проекты</p>
  </div>
</div>`,
      css: `.row {
  max-width: 380px;
}
.item {
  padding: 0;
  border: 2px solid #cbd5e1;
  border-radius: 12px;
  background: #ffffff;
}
.item h4 { margin: 0 0 4px; font-size: 15px; }
.item p { margin: 0; color: #52525b; font-size: 13px; }`,
    },
    hints: [
      "Сначала расставь соседей: добавь родителю .row display: flex; и gap: 12px;.",
      "Чтобы карточки были равной ширины и с воздухом внутри, задай .item flex: 1; и padding: 16px;.",
    ],
    explanation:
      "Flexbox на родителе (.row) выстраивает детей в ряд и задаёт промежуток между ними, а Box Model (padding и border) на детях (.item) делает каждую карточку аккуратной внутри.",
    checks: [
      { type: "sameRow", selectors: [".item"] },
      { type: "gapAtLeast", selector: ".item", px: 10 },
      { type: "equalWidth", selector: ".item", tolerance: 4 },
      { type: "paddingAtLeast", selector: ".item", px: 12 },
    ],
  },
};
