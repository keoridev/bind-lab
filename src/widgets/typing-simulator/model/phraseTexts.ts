/**
 * Настоящие фразы для теста скорости (режим «предложения»), сгруппированные по сложности.
 * Только символы, которые есть на обычной клавиатуре: без «ё», «—» и «ёлочек».
 */
export interface PhrasePool {
  ru: string[];
  en: string[];
}

export const PHRASE_POOLS: Record<string, PhrasePool> = {
  // Только буквы домашнего ряда: ФЫВА ПР ОЛДЖ Э / ASDF GH JKL
  typ_phrase_home: {
    ru: [
      "папа рад вода жар лава пора двор",
      "дар пол ров фара жало довод провод",
      "лапа вал парад правда давал ждал",
      "водопад лава пора папа ждал двор",
      "права рода фара дар пора лад жар",
    ],
    en: [
      "dad has a salad",
      "a sad lad asks dad",
      "all flags fall as glass",
      "a lass had a flask",
      "dad shall ask a lad",
    ],
  },
  typ_phrase_simple: {
    ru: [
      "кот спит на окне и ждет маму",
      "мы идем в парк гулять с собакой",
      "солнце светит и птицы поют",
      "я пишу быстро и без ошибок",
      "дома тепло а на улице снег",
      "брат читает книгу про космос",
    ],
    en: [
      "the cat sleeps on the window",
      "we go to the park with my dog",
      "the sun is warm and birds sing",
      "i type fast and make no mistakes",
      "my brother reads a book about space",
      "it is cold and the snow falls",
    ],
  },
  typ_phrase_sentence: {
    ru: [
      "Сегодня мы учимся печатать вслепую.",
      "Мой друг любит играть в шахматы.",
      "Утром я пью чай и иду в школу.",
      "Наша кошка спит на теплом диване.",
      "Летом мы поедем к бабушке на море.",
      "Компьютер помогает решать задачи.",
    ],
    en: [
      "Today we learn to type without looking.",
      "My friend likes to play chess.",
      "In the morning I drink tea and go to school.",
      "Our cat sleeps on the warm sofa.",
      "This summer we will go to the sea.",
      "A computer helps us solve tasks.",
    ],
  },
  typ_phrase_two: {
    ru: [
      "За окном идет дождь. Мы сидим дома и читаем.",
      "Петя собрал робота. Робот умеет ездить и светиться.",
      "Я нажимаю клавиши нужными пальцами. Так печатать легче.",
      "Вечером мы смотрели на звезды. Небо было очень ясным.",
      "Учитель дал нам задание. Мы сделали его за десять минут.",
    ],
    en: [
      "It is raining outside. We stay at home and read.",
      "Pete built a robot. The robot can drive and glow.",
      "I press each key with the right finger. It makes typing easier.",
      "We looked at the stars at night. The sky was very clear.",
      "The teacher gave us a task. We did it in ten minutes.",
    ],
  },
  typ_phrase_punct: {
    ru: [
      "Привет, как дела? У меня все отлично, спасибо!",
      "Если долго тренироваться, пальцы сами найдут нужные клавиши.",
      "Ты уже сделал уроки? Тогда пойдем гулять, пока светло!",
      "Мама купила яблоки, груши, бананы и большой арбуз.",
      "Ура, мы победили! Кто бы мог подумать, что все получится?",
    ],
    en: [
      "Hi, how are you? I am fine, thank you!",
      "If you practice a lot, your fingers will find the keys.",
      "Did you finish your homework? Then let us go out, it is still light!",
      "Mom bought apples, pears, bananas and a big melon.",
      "Hooray, we won! Who knew it would work out so well?",
    ],
  },
  typ_phrase_long: {
    ru: [
      "Программирование требует внимательности, терпения и постоянной практики.",
      "Путешественники рассматривали удивительные достопримечательности старинного города.",
      "Компьютерная клавиатура появилась благодаря изобретению печатной машинки.",
      "Самостоятельная подготовка помогает справляться с контрольными работами.",
      "Внимательные исследователи обнаружили неизвестное подземное озеро.",
    ],
    en: [
      "Programming requires attention, patience and constant practice.",
      "The travelers admired the remarkable architecture of the ancient city.",
      "The computer keyboard appeared thanks to the invention of the typewriter.",
      "Independent preparation helps students handle difficult examinations.",
      "Curious researchers discovered an unknown underground lake.",
    ],
  },
  typ_phrase_paragraph: {
    ru: [
      "В нашем классе 28 учеников. Каждый научился печатать вслепую. Лучший результат - 250 знаков в минуту!",
      "Поезд отправляется в 7:45 и едет 3 часа. Возьми с собой воду, книгу и зарядку для телефона.",
      "Земля облетает Солнце за 365 дней. Поэтому у нас есть весна, лето, осень и зима.",
      "Чтобы сохранить файл, нажми Ctrl и S. Это быстрее, чем искать кнопку в меню, правда?",
    ],
    en: [
      "There are 28 students in our class. Each of them learned to touch type. The best result is 250 characters per minute!",
      "The train leaves at 7:45 and takes 3 hours. Take some water, a book and a phone charger.",
      "The Earth goes around the Sun in 365 days. That is why we have spring, summer, autumn and winter.",
      "To save a file, press Ctrl and S. It is faster than looking for the button in the menu, right?",
    ],
  },
  typ_exam_phrases: {
    ru: [
      "Хороший программист печатает быстро и почти без ошибок. Он не смотрит на клавиатуру, а думает о задаче. Этому может научиться каждый!",
      "Весной в парке распускаются листья, а птицы возвращаются с юга. Мы гуляем после школы и играем в футбол до вечера.",
      "Нейросеть понимает обычный текст. Чем точнее ты опишешь задачу, тем лучше будет ответ. Попробуй сам!",
    ],
    en: [
      "A good programmer types fast and almost without mistakes. They do not look at the keyboard and think about the task. Anyone can learn this!",
      "In spring the leaves open in the park and birds come back from the south. We walk after school and play football until evening.",
      "A neural network understands plain text. The clearer you describe the task, the better the answer. Try it yourself!",
    ],
  },
};

/** Предложения для теста скорости: с заглавными буквами и знаками, как в обычном тексте. */
const SENTENCE_LEVELS = [
  "typ_phrase_sentence",
  "typ_phrase_two",
  "typ_phrase_punct",
  "typ_phrase_long",
  "typ_phrase_paragraph",
  "typ_exam_phrases",
];

export const SPEED_SENTENCES: PhrasePool = {
  ru: SENTENCE_LEVELS.flatMap((id) => PHRASE_POOLS[id].ru),
  en: SENTENCE_LEVELS.flatMap((id) => PHRASE_POOLS[id].en),
};
