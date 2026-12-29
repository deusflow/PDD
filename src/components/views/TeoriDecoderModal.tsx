import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  GraduationCap,
  Play,
  Sparkles,
  Target,
  X,
  XCircle,
} from 'lucide-react';
import { useUiLang } from '../../i18n/UiLangContext';
import { LanguageMode, TeoriQuestion } from '../../types';
import { SpeakButton } from '../common/SpeakButton';

interface TeoriDecoderModalProps {
  isOpen: boolean;
  languageMode: LanguageMode;
  onClose: () => void;
  onStartQuiz?: (title: string, subtitle: string, questions: TeoriQuestion[]) => void;
  onOpenModule?: (moduleId: number) => void;
}

type DecoderTab = 'decoder' | 'selvstudie' | 'examples';

const DRIVE4YOU_QUESTION_IDS = [
  'q_m1_31_a',
  'q_m1_32_a',
  'q_m1_33_a',
  'q_m1_34_a',
  'q_m2_31_a',
  'q_m2_32_a',
  'q_m2_33_a',
  'q_m2_34_a',
  'q_m3_31_a',
  'q_m3_32_a',
  'q_m3_33_a',
  'q_m3_34_a',
  'q_m4_31_a',
  'q_m4_32_a',
  'q_m4_33_a',
  'q_m4_34_a',
  'q_m5_31_a',
  'q_m5_32_a',
  'q_m5_33_a',
  'q_m5_34_a',
  'q_m6_31_a',
  'q_m6_32_a',
  'q_m6_33_a',
  'q_m6_34_a',
  'q_m7_31_a',
  'q_m7_32_a',
  'q_m7_33_a',
  'q_m7_34_a',
  'q_m8_31_a',
  'q_m8_32_a',
  'q_m8_33_a',
  'q_m8_34_a',
  'q_m1_36_a',
  'q_m1_37_a',
  'q_m2_36_a',
  'q_m2_37_a',
  'q_m3_36_a',
  'q_m3_37_a',
  'q_m4_36_a',
  'q_m4_37_a',
  'q_m5_36_a',
  'q_m5_37_a',
  'q_m6_36_a',
  'q_m6_37_a',
  'q_m7_36_a',
  'q_m7_37_a',
  'q_m8_36_a',
  'q_m8_37_a',
];

const OFFICIAL_FSTYR_TRAPS_IDS = [
  'q_m1_36_a',
  'q_m1_37_a',
  'q_m2_36_a',
  'q_m2_37_a',
  'q_m3_36_a',
  'q_m3_37_a',
  'q_m4_36_a',
  'q_m4_37_a',
  'q_m5_36_a',
  'q_m5_37_a',
  'q_m6_36_a',
  'q_m6_37_a',
  'q_m7_36_a',
  'q_m7_37_a',
  'q_m8_36_a',
  'q_m8_37_a',
];

const TEN_TRAPS_IDS = [
  'q_m8_31_a',
  'q_m8_32_a',
  'q_m3_31_a',
  'q_m4_31_a',
  'q_m2_31_a',
  'q_m6_33_a',
  'q_m5_33_a',
  'q_m3_33_a',
  'q_m8_33_a',
  'q_m2_33_a',
];

const SELVSTUDIE_M1_IDS = [
  'q_m1_31_a',
  'q_m1_32_a',
  'q_m2_31_a',
  'q_m2_32_a',
  'q_m3_31_a',
  'q_m3_32_a',
  'q_m4_31_a',
  'q_m5_32_a',
];

interface DecoderPhrase {
  id: string;
  da: string;
  verdict: 'trap' | 'key';
  ruTitle: string;
  ukTitle: string;
  ruExplain: string;
  ukExplain: string;
}

// Extracted by scripts/generate-audio.mjs for pre-generated da-DK MP3 audio
const DECODER_PHRASES: DecoderPhrase[] = [
  {
    id: 'dec_opmaerksom',
    da: 'Jeg er særlig opmærksom på lyssignalet og færdselstavlen.',
    verdict: 'key',
    ruTitle: '«Jeg er særlig opmærksom på...» — проверяй ТОЧНОЕ название!',
    ukTitle: '«Jeg er særlig opmærksom på...» — перевіряй ТОЧНУ назву!',
    ruExplain:
      'Это ✅ ВЕРНО, если на фото реально есть этот светофор, знак или узкое место. Но если подменяют понятие (например, синий знак слияния B15 называют «vejindsnævring» — сужение дороги A43) — это сразу ❌ НЕВЕРНО!',
    ukExplain:
      'Це ✅ ПРАВИЛЬНО, якщо на фото справді є цей світлофор, знак або вузьке місце. Але якщо підміняють поняття (наприклад, синій знак злиття B15 називають «vejindsnævring» — звуження дороги A43) — це одразу ❌ ХИБНО!',
  },
  {
    id: 'dec_med_det_samme',
    da: 'Jeg sætter venstre blinklys i gang og sætter i gang med det samme.',
    verdict: 'trap',
    ruTitle: '«... med det samme» / «fortsætter uændret» — почти всегда ❌ ЛОВУШКА!',
    ukTitle: '«... med det samme» / «fortsætter uændret» — майже завжди ❌ ПАСТКА!',
    ruExplain:
      'Если в зеркалах есть велосипедист, впереди препятствие, холм или знак опасности — фразы «сразу же» (med det samme) и «еду без изменений» (fortsætter uændret) являются ❌ ошибкой. Даже поворотник от обочины НЕ включают раньше, чем пропустили близкого велосипедиста!',
    ukExplain:
      'Якщо в дзеркалах є велосипедист, попереду перешкода, пагорб або знак небезпеки — фрази «одразу ж» (med det samme) та «їду без змін» (fortsætter uændret) є ❌ помилкою. Навіть поворотник від узбіччя НЕ вмикають, доки не пропустили близького велосипедиста!',
  },
  {
    id: 'dec_eneansvarlig',
    da: 'Ejeren er eneansvarlig for bilens stand.',
    verdict: 'trap',
    ruTitle: '«... er eneansvarlig» (единолично отвечает) — ❌ юридическая ловушка!',
    ukTitle: '«... er eneansvarlig» (відповідає одноосібно) — ❌ юридична пастка!',
    ruExplain:
      'В датских законах (§ Lovtekst spørgsmål) слова «только / единолично» почти всегда ловушка. Владелец отвечает за законное состояние (lovlig stand), страховку (ansvarsforsikring) и техосмотр (tvungen syn), но ВОДИТЕЛЬ всегда лично отвечает за исправность перед поездкой (forsvarlig stand)!',
    ukExplain:
      'У данських законах (§ Lovtekst spørgsmål) слова «лише / одноосібно» майже завжди пастка. Власник відповідає за законний стан (lovlig stand), страховку (ansvarsforsikring) і техогляд (tvungen syn), але ВОДІЙ завжди особисто відповідає за справність перед поїздкою (forsvarlig stand)!',
  },
  {
    id: 'dec_sammenfletning',
    da: 'Jeg skal køre efter reglen for sammenfletning, ikke vognbaneskift.',
    verdict: 'key',
    ruTitle: 'Sammenfletning (B15) ≠ Vejindsnævring (A43) ≠ Vognbaneskift!',
    ukTitle: 'Sammenfletning (B15) ≠ Vejindsnævring (A43) ≠ Vognbaneskift!',
    ruExplain:
      'Три главных слова, которые Drive4you постоянно подменяет друг на друга: синий B15 («400 m») = Sammenfletning (ёлочка 1 к 1); красный треугольник A43 = Vejindsnævring (сужение дороги); пунктирная линия между рядами = Vognbaneskift (перестроение, где уступаете вы).',
    ukExplain:
      'Три головні слова, які Drive4you постійно підміняє одне одним: синій B15 («400 m») = Sammenfletning («блискавка» 1 до 1); червоний трикутник A43 = Vejindsnævring (звуження дороги); пунктирна лінія між рядами = Vognbaneskift (перестроювання, де поступаєтеся ви).',
  },
  {
    id: 'dec_lyssignal_vigepligt',
    da: 'Når lyssignalet virker, ophæver det ubetinget vigepligt i krydset.',
    verdict: 'key',
    ruTitle: 'Работающий светофор ОТМЕНЯЕТ «ubetinget vigepligt» (Mål 6.1)!',
    ukTitle: 'Працюючий світлофор СКАСОВУЄ «ubetinget vigepligt» (Mål 6.1)!',
    ruExplain:
      'Даже если на столбе светофора прикручен треугольник B11, пока светофор работает — у вас НЕТ «ubetinget vigepligt» (❌). Иерархия Mål 6.1: 1) Полиция → 2) Светофор → 3) Знаки → 4) Помеха справа.',
    ukExplain:
      'Навіть якщо на стовпі світлофора прикручений трикутник B11, доки світлофор працює — у вас НЕМАЄ «ubetinget vigepligt» (❌). Ієрархія Mål 6.1: 1) Поліція → 2) Світлофор → 3) Знаки → 4) Правило правої руки.',
  },
  {
    id: 'dec_bedoemmer_venter',
    da: 'Jeg bedømmer, at den bagfrakommende cyklist er for tæt på, og venter med min igangsætning.',
    verdict: 'key',
    ruTitle: '«Jeg bedømmer, at ... er for tæt på, og venter» — безопасная оценка!',
    ukTitle: '«Jeg bedømmer, at ... er for tæt på, og venter» — безпечна оцінка!',
    ruExplain:
      'Когда в зеркале (bakspejl / sidespejl) виден близкий велосипедист или авто, правильный ответ в Дании всегда оборонительный: «оцениваю, что слишком близко, и жду» (✅).',
    ukExplain:
      'Коли в дзеркалі (bakspejl / sidespejl) видно близького велосипедиста чи авто, правильна відповідь у Данії завжди оборонна: «оцінюю, що надто близько, і чекаю» (✅).',
  },
  {
    id: 'dec_skolepatrulje',
    da: 'Skolepatruljens tegn og anvisninger er kun vejledende, derfor må jeg gerne fortsætte.',
    verdict: 'trap',
    ruTitle: 'Skolepatrulje «kun vejledende, derfor må jeg fortsætte» — ❌ ЛОВУШКА!',
    ukTitle: 'Skolepatrulje «kun vejledende, derfor må jeg fortsætte» — ❌ ПАСТКА!',
    ruExplain:
      'У школьного патруля нет прав полицейского, НО если они выходят с детьми на пешеходный переход — вы ОБЯЗАНЫ остановиться по правилам перехода и § 3! Формулировка «поэтому могу ехать дальше» всегда ❌ НЕВЕРНА.',
    ukExplain:
      'Шкільний патруль не має прав поліцейського, АЛЕ якщо вони виходять із дітьми на пішохідний перехід — ви ЗОБОВ’ЯЗАНІ зупинитися за правилами переходу та § 3! Формулювання «тому можу їхати далі» завжди ❌ ХИБНЕ.',
  },
  {
    id: 'dec_noedtelefon',
    da: 'Det er også tilladt at bruge nødtelefonen på motorvejen til videregivelse af private beskeder.',
    verdict: 'trap',
    ruTitle: '«Nødtelefonen til private beskeder» — ❌ классика § Motorvej!',
    ukTitle: '«Nødtelefonen til private beskeder» — ❌ класика § Motorvej!',
    ruExplain:
      'Аварийные телефоны на автомагистрали (nødtelefoner) предназначены ТОЛЬКО для экстренной помощи (ДТП, поломка, угроза безопасности). Использовать их для личных сообщений строго ❌ ЗАПРЕЩЕНО.',
    ukExplain:
      'Аварійні телефони на автомагістралі (nødtelefoner) призначені ЛИШЕ для екстреної допомоги (ДТП, поломка, загроза безпеці). Використовувати їх для приватних повідомлень суворо ❌ ЗАБОРОНЕНО.',
  },
  {
    id: 'dec_spaerrelinje',
    da: 'Kørebanestriben her er en spærrelinje, og denne må ikke overskrides.',
    verdict: 'key',
    ruTitle: 'Spærrelinje (сплошная) ≠ Varslingslinje (длинный пунктир)!',
    ukTitle: 'Spærrelinje (суцільна) ≠ Varslingslinje (довгий пунктир)!',
    ruExplain:
      'На фото Drive4you часто показывают медленный фургон перед вами и двойную сплошную (dobbelt spærrelinje). Даже если встречка свободна — обгон ❌ ЗАПРЕЩЁН, потому что это spærrelinje (пересекать нельзя), а НЕ varslingslinje.',
    ukExplain:
      'На фото Drive4you часто показують повільний фургон попереду і подвійну суцільну (dobbelt spærrelinje). Навіть якщо зустрічна вільна — обгін ❌ ЗАБОРОНЕНИЙ, бо це spærrelinje (перетинати не можна), а НЕ varslingslinje.',
  },
  {
    id: 'dec_a13_a26_snow',
    da: 'Nedsat vejgreb ved tavle A11 (farligt vejkryds) og A26 (råvildt): nedsæt farten væsentligt.',
    verdict: 'key',
    ruTitle: 'Снег (nedsat vejgreb) + A11 + A26 Råvildt → снижай скорость ниже 60–70!',
    ukTitle: 'Сніг (nedsat vejgreb) + A11 + A26 Råvildt → знижуй швидкість нижче 60–70!',
    ruExplain:
      'Если на фото снег/лёд или знак A26 (олени у дороги), варианты «60 km/t достаточно» или «еду с прежней скоростью 70» — ❌ ОШИБКА. А треугольник A11 (толстая стрела + тонкий крест) — это «Farligt vejkryds», НЕ ж/д переезд (jernbaneoverkørsel)!',
    ukExplain:
      'Якщо на фото сніг/лід або знак A26 (олені біля дороги), варіанти «60 km/t достатньо» або «їду з тією ж швидкістю 70» — ❌ ПОМИЛКА. А трикутник A11 (товста стріла + тонкий хрест) — це «Farligt vejkryds», НЕ залізничний переїзд (jernbaneoverkørsel)!',
  },
  {
    id: 'dec_c11_vending',
    da: 'Ved tavle C 11,2 (Venstresving forbudt) er både venstresving og vending forbudt.',
    verdict: 'key',
    ruTitle: 'dtp.fstyr.dk: знак C 11,2 («Налево запрещено») запрещает И РАЗВОРОТ!',
    ukTitle: 'dtp.fstyr.dk: знак C 11,2 («Ліворуч заборонено») забороняє І РОЗВОРОТ!',
    ruExplain:
      'Коварная ловушка реального госэкзамена: если стоит знак C 11,2 со стрелкой налево, отмечать нужно ОБА пункта — и «Venstresving er forbudt» (✅), и «Vending er forbudt» (✅)!',
    ukExplain:
      'Підступна пастка реального держіспиту: якщо стоїть знак C 11,2 зі стрілкою ліворуч, відмічати потрібно ОБИДВА пункти — і «Venstresving er forbudt» (✅), і «Vending er forbudt» (✅)!',
  },
  {
    id: 'dec_flytter_foden',
    da: 'Jeg flytter foden til bremsen og fortsætter forsigtigt.',
    verdict: 'key',
    ruTitle: '«Jeg flytter foden til bremsen» — любимый оборонительный ответ fstyr.dk!',
    ukTitle: '«Jeg flytter foden til bremsen» — улюблена оборонна відповідь fstyr.dk!',
    ruExplain:
      'Зелёная стрелка направо в дождь рядом с велосипедистом, дети у дороги или переезд A72 без шлагбаума — на официальном экзамене всегда ищи и ставь галочку «переношу ногу на тормоз» (✅ bremseberedskab)!',
    ukExplain:
      'Зелена стрілка праворуч у дощ поруч із велосипедистом, діти біля дороги чи переїзд A72 без шлагбаума — на офіційному іспиті завжди шукай і став галочку «переношу ногу на гальмо» (✅ bremseberedskab)!',
  },
  {
    id: 'dec_b11_motorvej',
    da: 'Ved tavle B 11 og hajtænder på motorvejstilkørslen har jeg ubetinget vigepligt.',
    verdict: 'key',
    ruTitle: 'Въезд на автомагистраль со знаком B 11 = Ubetinget vigepligt, а НЕ слияние!',
    ukTitle: 'В’їзд на автомагістраль зі знаком B 11 = Ubetinget vigepligt, а НЕ злиття!',
    ruExplain:
      'Не отвечай на автомате «sammenfletning» на каждом въезде на моторвей! Если на полосе разгона стоит треугольник B 11 («100 m») и «акульи зубы» — действует БЕЗУСЛОВНАЯ уступка (✅ ubetinget vigepligt). А синий круг D 55 «50» на подъёме (krybespor) = МИНИМАЛЬНАЯ скорость 50 км/ч!',
    ukExplain:
      'Не відповідай на автоматі «sammenfletning» на кожному в’їзді на моторвей! Якщо на смузі розгону стоїть трикутник B 11 («100 m») та «акулячі зуби» — діє БЕЗУМОВНЕ надання переваги (✅ ubetinget vigepligt). А синє коло D 55 «50» на підйомі (krybespor) = МІНІМАЛЬНА швидкість 50 км/год!',
  },
  {
    id: 'dec_p_3_linjer',
    da: 'Røde tal under en blå P-tavle gælder søn- og helligdage og betyder ikke parkeringsforbud.',
    verdict: 'trap',
    ruTitle: 'Красные цифры «9-12» под синим знаком P — это ВОСКРЕСЕНЬЕ, а не запрет!',
    ukTitle: 'Червоні цифри «9-12» під синім знаком P — це НЕДІЛЯ, а не заборона!',
    ruExplain:
      '3 строки под «P 1 time»: чёрный 8-17 = будни, скобки (8-14) = суббота, красный 9-12 = воскресенье и праздники. Утверждение «в воскресенье 9–12 парковка запрещена» — ❌ ЛОВУШКА (там просто действует лимит 1 час, а на 2–3 мин остановиться можно вообще без P-skive!).',
    ukExplain:
      '3 рядки під «P 1 time»: чорний 8-17 = будні, дужки (8-14) = субота, червоний 9-12 = неділя та свята. Твердження «у неділю 9–12 паркування заборонене» — ❌ ПАСТКА (там просто діє ліміт 1 год, а на 2–3 хв зупинитися можна взагалі без P-skive!).',
  },
];

export const TeoriDecoderModal: React.FC<TeoriDecoderModalProps> = ({
  isOpen,
  languageMode,
  onClose,
  onStartQuiz,
  onOpenModule,
}) => {
  const { pick, questions } = useUiLang();
  const [activeTab, setActiveTab] = useState<DecoderTab>('decoder');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const selectByIds = (ids: string[]): TeoriQuestion[] => {
    const byId = new Map(questions.map((q) => [q.id, q]));
    return ids.map((id) => byId.get(id)).filter((q): q is TeoriQuestion => Boolean(q));
  };

  const launchSet = (title: string, subtitle: string, ids: string[]) => {
    if (!onStartQuiz) return;
    const selected = selectByIds(ids);
    if (selected.length === 0) return;
    onClose();
    onStartQuiz(title, subtitle, selected);
  };

  const selvstudieGoals = [
    {
      code: '🎯 3.1',
      da: 'Generelt om manøvreegenskaber',
      moduleId: 1,
      ru: '3 кита любого ТС: 1) Fartegenskaber (разгон, макс. скорость, торможение), 2) Styreegenskaber (курсовая устойчивость, боковой ветер, центр тяжести, загрузка и тесное место snæver manøvreplads), 3) Orienteringsvilkår (обзор, стойки, зеркала, слепые зоны, слышимость).',
      uk: '3 складові будь-якого ТЗ: 1) Fartegenskaber (розгін, макс. швидкість, гальмування), 2) Styreegenskaber (курсова стійкість, боковий вітер, центр ваги, завантаження та вузьке місце snæver manøvreplads), 3) Orienteringsvilkår (огляд, стійки, дзеркала, сліпі зони, чутність).',
    },
    {
      code: '🎯 3.2',
      da: 'Forskellige køretøjers manøvreegenskaber',
      moduleId: 1,
      ru: 'Как ведут себя разные ТС: легковые/фургоны, авто с прицепом/караваном (длинный тормозной путь, парусность), грузовики и автобусы (задний свес выносит вбок при повороте!), тракторы (30–40 км/ч), мотоциклы (узкий силуэт → недооценка скорости!), мопеды 30/45, велосипеды и электросамокаты (elløbehjul — маленькие колёса, виляние).',
      uk: 'Як поводяться різні ТЗ: легкові/фургони, авто з причепом/кемпером (довгий гальмівний шлях, парусність), вантажівки й автобуси (задній звис виносить убік!), трактори (30–40 км/год), мотоцикли (вузький силует → недооцінка швидкості!), мопеди 30/45, велосипеди та електросамокати (elløbehjul — малі колеса, хитання).',
    },
    {
      code: '🎯 6.1',
      da: 'Anvisninger for færdslen',
      moduleId: 3,
      ru: 'Железная иерархия на дороге: 1) Полиция → 2) Светофор → 3) Знаки и жёлтая разметка ремонта → 4) Общие правила (помеха справа). Именно это правило решает билет про светофор: работающий светофор ОТМЕНЯЕТ знак B11 (ubetinget vigepligt)!',
      uk: 'Залізна ієрархія на дорозі: 1) Поліція → 2) Світлофор → 3) Знаки та жовта розмітка ремонту → 4) Загальні правила (правило правої руки). Саме це правило вирішує білет про світлофор: працюючий світлофор СКАСОВУЄ знак B11 (ubetinget vigepligt)!',
    },
    {
      code: '🎯 6.2(1)',
      da: 'Grundregler for færdsel (§ 3)',
      moduleId: 2,
      ru: 'Золотой параграф § 3: веди осторожно и предупредительно (hensynsfuldt og agtpågivende), не создавай лишних помех (uden unødig ulempe), никогда не доказывай правоту ценой ДТП и всегда особенно береги детей, пожилых и людей с инвалидностью.',
      uk: 'Золотий параграф § 3: керуй обережно й обачно (hensynsfuldt og agtpågivende), не створюй зайвих завад (uden unødig ulempe), ніколи не доводь правоту ціною ДТП і завжди особливо бережи дітей, літніх та людей з інвалідністю.',
    },
  ];

  const tenDrive4youCases = [
    {
      num: '1',
      title: pick(
        'Алкоголь как фактор риска (Alkohol som ulykkes- og skadesfaktor)',
        'Алкоголь як фактор ризику (Alkohol som ulykkes- og skadesfaktor)'
      ),
      badge: '§ Lovtekst',
      rows: [
        { ok: false, text: '18–19-årige har mindre risiko → ❌ Наоборот! У 18–19-летних с алкоголем риск ДТП НАМНОГО ВЫШЕ, чем у 35–44-летних.' },
        { ok: true, text: 'Drukket aftenen før → ✅ Утром на следующий день промилле всё ещё может быть выше нормы (выводится ~1 порция/час).' },
        { ok: true, text: 'Førstegangserhververe (0,51–1,20 ‰; с 2025 от 0,20 ‰) → ✅ В первые 3 года дают kørselsforbud + курс ANT.' },
        { ok: true, text: 'Over 1,20 ‰ → ✅ Безусловное лишение прав (ubetinget frakendelse), а >2,00 ‰ ещё и конфискация авто!' },
      ],
      rowsUk: [
        { ok: false, text: '18–19-årige har mindre risiko → ❌ Навпаки! У 18–19-річних з алкоголем ризик ДТП НАБАГАТО ВИЩИЙ, ніж у 35–44-річних.' },
        { ok: true, text: 'Drukket aftenen før → ✅ Зранку наступного дня проміле все ще може бути вище норми (виводиться ~1 порція/год).' },
        { ok: true, text: 'Førstegangserhververe (0,51–1,20 ‰; із 2025 від 0,20 ‰) → ✅ У перші 3 роки дають kørselsforbud + курс ANT.' },
        { ok: true, text: 'Over 1,20 ‰ → ✅ Безумовне позбавлення прав (ubetinget frakendelse), а >2,00 ‰ ще й конфіскація авто!' },
      ],
    },
    {
      num: '2',
      title: pick(
        'Ответственность владельца за авто (Ejerens ansvar vs. førerens ansvar)',
        'Відповідальність власника за авто (Ejerens ansvar vs. førerens ansvar)'
      ),
      badge: '§ Lovtekst',
      rows: [
        { ok: false, text: 'Ejeren er eneansvarlig → ❌ НЕТ! Водитель (føreren) перед каждой поездкой лично отвечает за исправность (свет, тормоза, шины), даже если авто чужое!' },
        { ok: true, text: 'Lovlig stand → ✅ Владелец отвечает, чтобы машина в целом соответствовала закону.' },
        { ok: true, text: 'Lovpligtig ansvarsforsikring → ✅ На владельце обязанность иметь обязательную страховку ответственности.' },
        { ok: true, text: 'Tvungen syn → ✅ На владельце обязанность проходить техосмотр (4 года → каждые 2 года).' },
      ],
      rowsUk: [
        { ok: false, text: 'Ejeren er eneansvarlig → ❌ НІ! Водій (føreren) перед кожною поїздкою особисто відповідає за справність (світло, гальма, шини), навіть у чужому авто!' },
        { ok: true, text: 'Lovlig stand → ✅ Власник відповідає, щоб автомобіль загалом відповідав закону.' },
        { ok: true, text: 'Lovpligtig ansvarsforsikring → ✅ На власнику обов’язок мати обов’язкове страхування відповідальності.' },
        { ok: true, text: 'Tvungen syn → ✅ На власнику обов’язок проходити техогляд (4 роки → кожні 2 роки).' },
      ],
    },
    {
      num: '3',
      title: pick(
        'Подъезд к перекрёстку со светофором (Fremkørsel til kryds)',
        'Під’їзд до перехрестя зі світлофором (Fremkørsel til kryds)'
      ),
      badge: 'Mål 6.1',
      rows: [
        { ok: true, text: 'Særlig opmærksom på lyssignalet → ✅ Главное на регулируемом перекрёстке — следить за светофором.' },
        { ok: false, text: 'Jeg har ubetinget vigepligt → ❌ НЕТ! Работающий светофор ОТМЕНЯЕТ знак B11 по иерархии Mål 6.1!' },
        { ok: false, text: 'Venstresving / Højresving forbudt → ❌ НЕТ, если на перекрёстке нет знаков запрета поворота (C11) или обязательных стрелок (D11).' },
      ],
      rowsUk: [
        { ok: true, text: 'Særlig opmærksom på lyssignalet → ✅ Головне на регульованому перехресті — стежити за світлофором.' },
        { ok: false, text: 'Jeg har ubetinget vigepligt → ❌ НІ! Працюючий світлофор СКАСОВУЄ знак B11 за ієрархією Mål 6.1!' },
        { ok: false, text: 'Venstresving / Højresving forbudt → ❌ НІ, якщо на перехресті немає знаків заборони повороту (C11) чи обов’язкових стрілок (D11).' },
      ],
    },
    {
      num: '4',
      title: pick(
        'Синий знак B15 «Слияние 400 m» (Sammenfletning)',
        'Синій знак B15 «Злиття 400 m» (Sammenfletning)'
      ),
      badge: 'B15 vs A43',
      rows: [
        { ok: true, text: 'Særlig opmærksom på færdselstavlen → ✅ Всегда отмечаем важный дорожный знак.' },
        { ok: true, text: 'Vejindsnævring længere fremme → ⚠️ Внимание! Если впереди реально сужается проезжая часть (2 полосы сходятся в 1), Drive4you засчитывает это как физический факт (Ja), даже при знаке B15!' },
        { ok: false, text: 'Reglen for vognbaneskift → ❌ ЛОВУШКА! При слиянии действует не vognbaneskift, а sammenfletning.' },
        { ok: true, text: 'Reglen for sammenfletning → ✅ Да! Синий B15 = взаимная «молния» (один за другим).' },
      ],
      rowsUk: [
        { ok: true, text: 'Særlig opmærksom på færdselstavlen → ✅ Завжди відмічаємо важливий дорожній знак.' },
        { ok: true, text: 'Vejindsnævring længere fremme → ⚠️ Увага! Якщо попереду реально звужується проїзна частина (2 смуги сходяться в 1), Drive4you зараховує це як фізичний факт (Ja), навіть при знаку B15!' },
        { ok: false, text: 'Reglen for vognbaneskift → ❌ ПАСТКА! При злитті діє не vognbaneskift, а sammenfletning.' },
        { ok: true, text: 'Reglen for sammenfletning → ✅ Так! Синій B15 = взаємна «блискавка» (один за одним).' },
      ],
    },
    {
      num: '5',
      title: pick(
        'Трогание от обочины (Igangsætning fra vejkanten)',
        'Рушання від узбіччя (Igangsætning fra vejkanten)'
      ),
      badge: 'Mål 3.1 + Зеркала',
      rows: [
        { ok: false, text: 'Venstre blinklys med det samme → ❌ НЕ включай поворотник сразу, пока сзади близко велосипедист!' },
        { ok: true, text: 'Snæver manøvreplads (bil lige foran) → ✅ Машина вплотную спереди сужает выезд — нужно это учесть.' },
        { ok: false, text: 'Sætter i gang med det samme → ❌ При отъезде от обочины ты обязан пропустить всех.' },
        { ok: true, text: 'Cyklist er for tæt på, og venter → ✅ Смотри в зеркало: велосипедист близко → жди!' },
      ],
      rowsUk: [
        { ok: false, text: 'Venstre blinklys med det samme → ❌ НЕ вмикай поворотник одразу, поки позаду близько велосипедист!' },
        { ok: true, text: 'Snæver manøvreplads (bil lige foran) → ✅ Авто впритул спереду звужує виїзд — це треба врахувати.' },
        { ok: false, text: 'Sætter i gang med det samme → ❌ При від’їзді від узбіччя ти зобов’язаний пропустити всіх.' },
        { ok: true, text: 'Cyklist er for tæt på, og venter → ✅ Дивись у дзеркало: велосипедист близько → чекай!' },
      ],
    },
    {
      num: '6',
      title: pick(
        '§ Правила автомагистрали и nødtelefon (Kørsel på motorvej)',
        '§ Правила автомагістралі та nødtelefon (Kørsel på motorvej)'
      ),
      badge: '§ 46–47 Motorvej',
      rows: [
        { ok: true, text: 'Kun køre på/af ved til- og frakørselsveje + начало/конец → ✅ Верно по § 46.' },
        { ok: false, text: 'Tilladt at standse og parkere i nødsporet → ❌ Запрещено! Обочина только для экстренной поломки/ДТП.' },
        { ok: false, text: 'Vende eller køre baglæns ved overset frakørsel → ❌ Смертельно опасно и строго запрещено (лишение прав!).' },
        { ok: false, text: 'Nødtelefonen til private beskeder → ❌ НЕТ! Аварийный телефон — только для ЧП, никогда для личных сообщений.' },
      ],
      rowsUk: [
        { ok: true, text: 'Kun køre på/af ved til- og frakørselsveje + початок/кінець → ✅ Правильно за § 46.' },
        { ok: false, text: 'Tilladt at standse og parkere i nødsporet → ❌ Заборонено! Узбіччя лише для екстреної поломки/ДТП.' },
        { ok: false, text: 'Vende eller køre baglæns ved overset frakørsel → ❌ Смертельно небезпечно та суворо заборонено (позбавлення прав!).' },
        { ok: false, text: 'Nødtelefonen til private beskeder → ❌ НІ! Аварійний телефон — лише для НС, ніколи для приватних повідомлень.' },
      ],
    },
    {
      num: '7',
      title: pick(
        'Школьный патруль на переходе (Skolepatrulje «kun vejledende»)',
        'Шкільний патруль на переході (Skolepatrulje «kun vejledende»)'
      ),
      badge: 'Mål 6.2 + Дети',
      rows: [
        { ok: true, text: 'Jeg er særlig opmærksom på skolepatruljen → ✅ Всегда отмечаем школьный патруль в жёлтых жилетах.' },
        { ok: true, text: 'Vil lade skolebørn gå over fodgængerfeltet, og standser → ✅ Останавливаемся и пропускаем детей.' },
        { ok: false, text: 'Jeg kan nå at køre forbi → ❌ Проскакивать перед школьным патрулём запрещено.' },
        { ok: false, text: 'Tegn er kun vejledende, derfor må jeg fortsætte → ❌ ЛОВУШКА! Вы обязаны остановиться по правилам перехода и § 3.' },
      ],
      rowsUk: [
        { ok: true, text: 'Jeg er særlig opmærksom på skolepatruljen → ✅ Завжди помічаємо шкільний патруль у жовтих жилетах.' },
        { ok: true, text: 'Vil lade skolebørn gå over fodgængerfeltet, og standser → ✅ Зупиняємось і пропускаємо дітей.' },
        { ok: false, text: 'Jeg kan nå at køre forbi → ❌ Проскакувати перед шкільним патрулем заборонено.' },
        { ok: false, text: 'Tegn er kun vejledende, derfor må jeg fortsætte → ❌ ПАСТКА! Ви зобов’язані зупинитися за правилами переходу та § 3.' },
      ],
    },
    {
      num: '8',
      title: pick(
        'Медленный фургон + двойная сплошная (Spærrelinje vs Varslingslinje)',
        'Повільний фургон + подвійна суцільна (Spærrelinje vs Varslingslinje)'
      ),
      badge: 'Разметка',
      rows: [
        { ok: false, text: 'Orienterer mig og overhaler / når modkørende har passeret → ❌ Двойную сплошную (dobbelt spærrelinje) пересекать нельзя ни сейчас, ни после встречки!' },
        { ok: false, text: 'Kørebanestriben er en varslingslinje → ❌ ЛОВУШКА! Varslingslinje — это длинные штрихи (пунктир), а здесь сплошная.' },
        { ok: true, text: 'Kørebanestriben er en spærrelinje, og må ikke overskrides → ✅ Единственно верное утверждение.' },
      ],
      rowsUk: [
        { ok: false, text: 'Orienterer mig og overhaler / når modkørende har passeret → ❌ Подвійну суцільну (dobbelt spærrelinje) перетинати не можна ні зараз, ні після зустрічного авто!' },
        { ok: false, text: 'Kørebanestriben er en varslingslinje → ❌ ПАСТКА! Varslingslinje — це довгі штрихи (пунктир), а тут суцільна.' },
        { ok: true, text: 'Kørebanestriben er en spærrelinje, og må ikke overskrides → ✅ Єдино правильне твердження.' },
      ],
    },
    {
      num: '9',
      title: pick(
        'Снег (nedsat vejgreb) + знак A11 «Опасный перекрёсток» + 60 km/t',
        'Сніг (nedsat vejgreb) + знак A11 «Небезпечне перехрестя» + 60 km/t'
      ),
      badge: 'A11 + Зима',
      rows: [
        { ok: true, text: 'Nedsat vejgreb → ✅ Снег/каша на асфальте = резко сниженное сцепление.' },
        { ok: false, text: 'En tilpas hastighed her vil være 60 km/t → ❌ ЛОВУШКА! На снегу перед опасным перекрёстком 60 км/ч — слишком быстро!' },
        { ok: true, text: 'Farligt vejkryds → ✅ Знак A11 (толстая стрела + тонкая поперечина) = перекрёсток, где вы на главной.' },
        { ok: false, text: 'Jernbaneoverkørsel længere fremme → ❌ ЛОВУШКА! Ж/д переезд обозначают паровозом A72 или заборчиком A73, не A11.' },
      ],
      rowsUk: [
        { ok: true, text: 'Nedsat vejgreb → ✅ Сніг/каша на асфальті = різко знижене зчеплення.' },
        { ok: false, text: 'En tilpas hastighed her vil være 60 km/t → ❌ ПАСТКА! На снігу перед небезпечним перехрестям 60 км/год — занадто швидко!' },
        { ok: true, text: 'Farligt vejkryds → ✅ Знак A11 (товста стріла + тонка поперечина) = перехрестя, де ви на головній.' },
        { ok: false, text: 'Jernbaneoverkørsel længere fremme → ❌ ПАСТКА! Залізничний переїзд позначають паровозом A72 або парканом A73, не A11.' },
      ],
    },
    {
      num: '10',
      title: pick(
        'A26 Олени (Råvildt) + скрытые § законы (1812, Pigdæk, Lygtetændingstid, Груз)',
        'A26 Олені (Råvildt) + приховані § закони (1812, Pigdæk, Lygtetændingstid, Вантаж)'
      ),
      badge: 'A26 + § Закон',
      rows: [
        { ok: true, text: 'A26 Råvildt + олень у леса на 70 km/t → ✅ Смотрим на знак и дичь, ЗНАЧИТЕЛЬНО снижаем скорость (nedsætter væsentligt) — олени бегают стаями!' },
        { ok: true, text: 'Påkørsel af vildt (сбил оленя) → ✅ Стой, отметь место, звони 1812 (Dyrenes Vagtcentral / schweisshund). Забирать тушу домой ❌ нельзя.' },
        { ok: true, text: 'Pigdæk (шипы) & Lygtetændingstid → ✅ Шипы разрешены 1 ноя – 15 апр на ВСЕХ 4 колёсах; время света = закат–рассвет (НЕ фиксированные часы!).' },
        { ok: true, text: 'Выступ груза & габариты → ✅ Флажок/маркировка при выступе >1 м спереди/сзади или >15 см сбоку; макс. ширина 2,55 м, высота 4,0 м, длина 12,0 м.' },
      ],
      rowsUk: [
        { ok: true, text: 'A26 Råvildt + олень біля лісу на 70 km/t → ✅ Дивимось на знак і дичину, ІСТОТНО знижуємо швидкість (nedsætter væsentligt) — олені бігають зграями!' },
        { ok: true, text: 'Påkørsel af vildt (збив оленя) → ✅ Зупинись, познач місце, дзвони 1812 (Dyrenes Vagtcentral / schweisshund). Забирати тушу додому ❌ не можна.' },
        { ok: true, text: 'Pigdæk (шипи) & Lygtetændingstid → ✅ Шипи дозволені 1 лист – 15 квіт на ВСІХ 4 колесах; час світла = захід–схід сонця (НЕ фіксовані години!).' },
        { ok: true, text: 'Виступ вантажу & габарити → ✅ Маркування при виступі >1 м спереду/ззаду або >15 см збоку; макс. ширина 2,55 м, висота 4,0 м, довжина 12,0 м.' },
      ],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/65 p-3 backdrop-blur-sm animate-fade-in sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="teori-decoder-title"
    >
      <div
        className="nordic-card flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden bg-white shadow-2xl dark:bg-zinc-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200/80 px-5 py-4 sm:px-6 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="teori-decoder-title"
                className="text-base font-bold text-zinc-900 dark:text-zinc-50"
              >
                {pick(
                  'Дешифратор Drive4you & Selvstudie Modul 1',
                  'Дешифратор Drive4you та Selvstudie Modul 1'
                )}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {pick(
                  'Как «читать» завуалированные билеты Teoriprøven + цели 3.1, 3.2, 6.1, 6.2(1)',
                  'Як «читати» завуальовані білети Teoriprøven + цілі 3.1, 3.2, 6.1, 6.2(1)'
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={pick('Закрыть дешифратор', 'Закрити дешифратор')}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-200/80 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 3-Tab Switcher */}
        <div className="flex flex-wrap gap-1.5 border-b border-zinc-200/80 bg-zinc-50/70 px-5 py-2.5 sm:px-6 dark:border-zinc-800 dark:bg-zinc-950/50">
          {[
            {
              id: 'decoder' as DecoderTab,
              label: pick('1. Как читать билеты Drive4you', '1. Як читати білети Drive4you'),
              icon: <Eye className="h-3.5 w-3.5" />,
            },
            {
              id: 'selvstudie' as DecoderTab,
              label: pick('2. Selvstudie M1 (3.1, 3.2, 6.1, 6.2)', '2. Selvstudie M1 (3.1, 3.2, 6.1, 6.2)'),
              icon: <Target className="h-3.5 w-3.5" />,
            },
            {
              id: 'examples' as DecoderTab,
              label: pick('3. Разбор 10 ловушек Drive4you', '3. Розбір 10 пасток Drive4you'),
              icon: <GraduationCap className="h-3.5 w-3.5" />,
            },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? 'bg-zinc-900 text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-900'
                    : 'border border-zinc-200/80 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {activeTab === 'decoder' && (
            <>
              {/* Golden Rule: 4 independent Ja/Nej */}
              <section className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-4 dark:border-amber-900/50 dark:bg-amber-950/25">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                  {pick(
                    'Главный секрет Teoriprøven: в билете 4 НЕЗАВИСИМЫХ «Ja / Nej», а не «1 лучший ответ»!',
                    'Головний секрет Teoriprøven: у білеті 4 НЕЗАЛЕЖНИХ «Ja / Nej», а не «1 найкраща відповідь»!'
                  )}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-amber-950/90 dark:text-amber-200/90">
                  {pick(
                    'Частая ошибка: выбрать только главное действие («снижаю скорость») и не отметить «обращаю внимание на знак» и «обращаю внимание на оленя/патруль». В Дании 3 из 4 (и даже 4 из 4) строчек спокойно бывают Ja! Каждая строчка проверяет свой слой: 1) Видишь знак? (Ja) → 2) Видишь опасность? (Ja) → 3) Что делаешь? (Ja). Пропустил хоть 1 галочку — весь билет не засчитан.',
                    'Часта помилка: обрати лише головну дію («знижую швидкість») і не відмітити «звертаю увагу на знак» та «звертаю увагу на оленя/патруль». У Данії 3 з 4 (і навіть 4 з 4) рядків спокійно бувають Ja! Кожен рядок перевіряє свій рівень: 1) Бачиш знак? (Ja) → 2) Бачиш небезпеку? (Ja) → 3) Що робиш? (Ja). Пропустив хоча б 1 галочку — увесь білет не зараховано.'
                  )}
                </p>
              </section>

              {/* 4-step Cockpit Scan */}
              <section className="rounded-2xl border border-indigo-200/80 bg-indigo-50/50 p-4 dark:border-indigo-900/50 dark:bg-indigo-950/20">
                <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-300">
                  {pick(
                    'Алгоритм за 10 секунд ДО чтения вариантов (как смотреть картинку Drive4you)',
                    'Алгоритм за 10 секунд ДО читання варіантів (як дивитися картинку Drive4you)'
                  )}
                </h3>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      step: '1',
                      title: pick('3 зеркала', '3 дзеркала'),
                      desc: pick(
                        'Сначала глянь в салонное и оба боковых зеркала: есть ли сзади велосипедист, обгоняющий авто или грузовик?',
                        'Спершу глянь у салонне та обидва бокові дзеркала: чи є позаду велосипедист, авто на обгоні чи вантажівка?'
                      ),
                    },
                    {
                      step: '2',
                      title: pick('Приборная панель', 'Панель приладів'),
                      desc: pick(
                        'Спидометр (50/80/130?), мигает ли поворотник, горит ли синяя лампа дальнего света?',
                        'Спідометр (50/80/130?), чи блимає поворотник, чи горить синя лампа дальнього світла?'
                      ),
                    },
                    {
                      step: '3',
                      title: pick('Знаки и теснота', 'Знаки та простір'),
                      desc: pick(
                        'Прочитай форму/цвет знака (B15 ≠ A43!), подтабличку («400 m»), светофор и машины вплотную впереди (snæver manøvreplads).',
                        'Прочитай форму/колір знака (B15 ≠ A43!), табличку («400 m»), світлофор та авто впритул спереду (snæver manøvreplads).'
                      ),
                    },
                    {
                      step: '4',
                      title: pick('§ Вопросы без дороги', '§ Питання без дороги'),
                      desc: pick(
                        '5–6 билетов на экзамене — это чистый закон (§): владелец vs водитель, алкоголь, Syn, Klip. Лови слова-ловушки «eneansvarlig / kun»!',
                        '5–6 білетів на іспиті — це чистий закон (§): власник vs водій, алкоголь, Syn, Klip. Лови слова-пастки «eneansvarlig / kun»!'
                      ),
                    },
                  ].map((item) => (
                    <div
                      key={item.step}
                      className="rounded-xl border border-indigo-200/70 bg-white/90 p-3 dark:border-indigo-900/40 dark:bg-zinc-900/80"
                    >
                      <div className="flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                          {item.step}
                        </span>
                        <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                          {item.title}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                        {item.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* 10 Key/Trap Phrases */}
              <section className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {pick(
                    '14 главных формулировок-ключей и ловушек dtp.fstyr.dk / Drive4you',
                    '14 головних формулювань-ключів і пасток dtp.fstyr.dk / Drive4you'
                  )}
                </h3>
                <div className="grid gap-3 md:grid-cols-2">
                  {DECODER_PHRASES.map((phrase) => (
                    <div
                      key={phrase.id}
                      className={`rounded-2xl border p-3.5 ${
                        phrase.verdict === 'trap'
                          ? 'border-rose-200/80 bg-rose-50/40 dark:border-rose-900/50 dark:bg-rose-950/20'
                          : 'border-teal-200/80 bg-teal-50/40 dark:border-teal-900/50 dark:bg-teal-950/20'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          {phrase.verdict === 'trap' ? (
                            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                          )}
                          <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                            {pick(phrase.ruTitle, phrase.ukTitle)}
                          </span>
                        </div>
                        <SpeakButton id={`dec_${phrase.id}`} text={phrase.da} />
                      </div>
                      <div className="mt-1.5 rounded-lg bg-white/80 px-2.5 py-1.5 text-[11px] font-semibold text-teal-950 dark:bg-zinc-900/80 dark:text-teal-200">
                        DA: «{phrase.da}»
                      </div>
                      {languageMode !== 'da_only' && (
                        <p className="mt-2 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                          {pick(phrase.ruExplain, phrase.ukExplain)}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          {activeTab === 'selvstudie' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-teal-200/80 bg-teal-50/55 p-4 dark:border-teal-900/60 dark:bg-teal-950/25">
                <div className="text-xs font-bold text-teal-900 dark:text-teal-200">
                  {pick(
                    'Обязательное Selvstudie Modul 1 (Drive4you): 3.1 · 3.2 · 6.1 · 6.2(1)',
                    'Обов’язкове Selvstudie Modul 1 (Drive4you): 3.1 · 3.2 · 6.1 · 6.2(1)'
                  )}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-teal-900/85 dark:text-teal-300/90">
                  {pick(
                    'Все 4 обязательные цели теперь полностью закрыты теорией, словарём и прицельными экзаменационными билетами. Изучите сводку ниже и пройдите тренировочный сет перед тестом на Drive4you.',
                    'Усі 4 обов’язкові цілі тепер повністю закриті теорією, словником та прицільними екзаменаційними білетами. Вивчіть зведення нижче та пройдіть тренувальний сет перед тестом на Drive4you.'
                  )}
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {selvstudieGoals.map((g) => (
                  <div
                    key={g.code}
                    className="flex flex-col justify-between rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-lg bg-teal-600 px-2 py-0.5 text-[11px] font-bold text-white">
                          {g.code}
                        </span>
                        <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                          {pick(`В нашем Уроке ${g.moduleId}`, `У нашому Уроці ${g.moduleId}`)}
                        </span>
                      </div>
                      <h4 className="mt-2 text-sm font-bold text-zinc-900 dark:text-zinc-100">
                        {g.da}
                      </h4>
                      <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                        {pick(g.ru, g.uk)}
                      </p>
                    </div>
                    {onOpenModule && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenModule(g.moduleId);
                        }}
                        className="mt-3 inline-flex items-center gap-1.5 self-start rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-teal-700 transition-colors hover:border-teal-300 hover:bg-teal-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-teal-300"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>{pick(`Открыть теорию (Урок ${g.moduleId})`, `Відкрити теорію (Урок ${g.moduleId})`)}</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {onStartQuiz && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-zinc-900 p-4 text-white dark:border-zinc-700 dark:bg-zinc-100 dark:text-zinc-900">
                  <div>
                    <div className="text-sm font-bold">
                      {pick('Готов закрыть Selvstudie Modul 1 на 100%?', 'Готовий закрити Selvstudie Modul 1 на 100%?')}
                    </div>
                    <div className="text-xs opacity-80">
                      {pick(
                        'Прицельный сет по целям 3.1, 3.2, 6.1, 6.2(1) в формулировках Drive4you',
                        'Прицільний сет за цілями 3.1, 3.2, 6.1, 6.2(1) у формулюваннях Drive4you'
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      launchSet(
                        pick('Selvstudie Modul 1 (3.1, 3.2, 6.1, 6.2)', 'Selvstudie Modul 1 (3.1, 3.2, 6.1, 6.2)'),
                        pick('Прицельная тренировка по целям Modul 1 и ловушкам Drive4you', 'Прицільне тренування за цілями Modul 1 і пастками Drive4you'),
                        SELVSTUDIE_M1_IDS
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-500 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-teal-400"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>{pick('Запустить сет (8 билетов)', 'Запустити сет (8 білетів)')}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'examples' && (
            <div className="space-y-3.5">
              {tenDrive4youCases.map((c) => {
                const list = pick(c.rows, c.rowsUk);
                return (
                  <div
                    key={c.num}
                    className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50"
                  >
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-zinc-900 text-xs font-bold text-white dark:bg-zinc-100 dark:text-zinc-900">
                          {c.num}
                        </span>
                        <h4 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                          {c.title}
                        </h4>
                      </div>
                      <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-bold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                        {c.badge}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {list.map((row, idx) => (
                        <div
                          key={idx}
                          className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs leading-relaxed ${
                            row.ok
                              ? 'border-emerald-200/80 bg-emerald-50/60 text-emerald-950 dark:border-emerald-900/50 dark:bg-emerald-950/25 dark:text-emerald-100'
                              : 'border-rose-200/80 bg-rose-50/60 text-rose-950 dark:border-rose-900/50 dark:bg-rose-950/25 dark:text-rose-100'
                          }`}
                        >
                          {row.ok ? (
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
                          )}
                          <span>{row.text}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer with Direct Launchers */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-zinc-200/80 bg-zinc-50/70 px-5 py-3.5 sm:px-6 dark:border-zinc-800 dark:bg-zinc-950/50">
          <div className="flex flex-wrap items-center gap-2">
            {onStartQuiz && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    launchSet(
                      pick('10 ловушек Drive4you', '10 пасток Drive4you'),
                      pick(
                        'Все разобранные скрины Drive4you: алкоголь, владелец, светофор, B15, обочина, nødtelefon, skolepatrulje, spærrelinje, снег+A11 и A26 олени',
                        'Усі розібрані скріни Drive4you: алкоголь, власник, світлофор, B15, узбіччя, nødtelefon, skolepatrulje, spærrelinje, сніг+A11 та A26 олені'
                      ),
                      TEN_TRAPS_IDS
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-indigo-500"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>{pick('Отработать 10 ловушек', 'Відпрацювати 10 пасток')}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    launchSet(
                      pick('16 ловушек реального dtp.fstyr.dk', '16 пасток реального dtp.fstyr.dk'),
                      pick(
                        'Свежие ловушки госэкзамена Færdselsstyrelsen: C11,2 разворот, B11 на моторвее, D55 (50), P-знак 3 строки, 4/4 чекбоксы и зелёная стрелка в дождь',
                        'Свіжі пастки держіспиту Færdselsstyrelsen: C11,2 розворот, B11 на моторвеї, D55 (50), P-знак 3 рядки, 4/4 чекбокси та зелена стрілка в дощ'
                      ),
                      OFFICIAL_FSTYR_TRAPS_IDS
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-rose-500"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>{pick('Ловушки dtp.fstyr.dk (16)', 'Пастки dtp.fstyr.dk (16)')}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    launchSet(
                      pick('Полный тренажёр ловушек (48 билетов)', 'Повний тренажер пасток (48 білетів)'),
                      pick(
                        'Все ловушки dtp.fstyr.dk + Drive4you, Selvstudie M1 (3.1, 3.2, 6.1, 6.2) и скрытые § законы Дании',
                        'Усі пастки dtp.fstyr.dk + Drive4you, Selvstudie M1 (3.1, 3.2, 6.1, 6.2) та приховані § закони Данії'
                      ),
                      DRIVE4YOU_QUESTION_IDS
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300 bg-teal-50 px-3.5 py-2 text-xs font-bold text-teal-800 transition-colors hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                >
                  <span>{pick('Весь сет ловушек (48)', 'Весь сет пасток (48)')}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
          >
            {pick('Закрыть', 'Закрити')}
          </button>
        </div>
      </div>
    </div>
  );
};
