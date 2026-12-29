import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  BookMarked,
  BookOpen,
  Brain,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  Languages,
  Layers,
  Lightbulb,
  RefreshCw,
  Scale,
  Sparkles,
  Square,
  Target,
  XCircle,
} from 'lucide-react';
import { useUiLang } from '../../i18n/UiLangContext';
import {
  DictionaryEntry,
  LanguageMode,
  ModuleCheatRule,
  SubQuestion,
  TeoriQuestion,
} from '../../types';
import { extractOrdnetLookupWords, getOrdnetUrl } from '../../utils/ordnet';
import { CarTechnicalSVG } from '../visuals/CarTechnicalSVG';
import { DanishRoadSignSVG, PSkiveSVG } from '../visuals/DanishRoadSignSVG';
import { DriverPOVSceneSVG } from '../visuals/DriverPOVSceneSVG';
import { TrafficSceneSVG } from '../visuals/TrafficSceneSVG';
import { BilingualText } from './BilingualText';
import { SpeakButton } from './SpeakButton';
import { TheoryBilingual } from './TheoryBilingual';

interface RuleVisualBlockProps {
  rule: ModuleCheatRule;
  moduleId?: number;
  ruleIndex?: number;
  languageMode: LanguageMode;
  compactVisual?: boolean;
  guidedSteps?: boolean;
  isSlideMastered?: boolean;
  onPracticeSolved?: () => void;
}

type SlideStage = 'understand' | 'exam_logic' | 'practice' | 'all';

interface PolysemyHint {
  id: string;
  wordDa: string;
  trigger: RegExp;
  ruTitle: string;
  ukTitle: string;
  ruBody: string;
  ukBody: string;
}

const POLYSEMY_HINTS: PolysemyHint[] = [
  {
    id: 'poly_bakke',
    wordDa: 'bakke / at bakke',
    trigger: /\bbakke|\bbakketop|\bbakning|\bbakgear/i,
    ruTitle: 'Многозначное слово: «bakke» — это И горка, И задний ход!',
    ukTitle: 'Багатозначне слово: «bakke» — це І гірка, І задній хід!',
    ruBody:
      'В датских ПДД «en bakke / bakketop» = холм, подъём или уклон (обгон перед вершиной запрещён), а глагол «at bakke / bakning / bakgear» = сдавать задом (уступаете абсолютно всем!). Смотри по контексту.',
    ukBody:
      'У данських ПДР «en bakke / bakketop» = пагорб, підйом або схил (обгін перед вершиною заборонений), а дієслово «at bakke / bakning / bakgear» = здавати заднім ходом (поступаєтеся абсолютно всім!).',
  },
  {
    id: 'poly_synker',
    wordDa: 'synker (bremsepedal)',
    trigger: /\bsynke|\bvakuumforstærker/i,
    ruTitle: 'Слово-ловушка: «pedalen synker» (педаль опускается)',
    ukTitle: 'Слово-пастка: «pedalen synker» (педаль опускається)',
    ruBody:
      '«Synker en smule ved motorstart» (чуть опустилась в момент запуска мотора) = ✅ НОРМА, включился вакуумный усилитель. А «synker langsomt mod bunden» (продолжает медленно уходить в пол под обычным нажатием) = ❌ ПОЛОМКА (утечка в тормозах)!',
    ukBody:
      '«Synker en smule ved motorstart» (трохи опустилася під час запуску двигуна) = ✅ НОРМА, увімкнувся вакуумний підсилювач. А «synker langsomt mod bunden» (повільно провалюється до підлоги) = ❌ НЕСПРАВНІСТЬ (витік)!',
  },
  {
    id: 'poly_ratsloer',
    wordDa: 'ratslør (0 cm)',
    trigger: /\bratslør|\bservostyring/i,
    ruTitle: 'Что значит «0 cm ratslør» без линейки?',
    ukTitle: 'Що означає «0 cm ratslør» без лінійки?',
    ruBody:
      'Ratslør — это холостой («пустой») ход руля, когда руль уже крутится, а переднее колесо ещё стоит. «0 cm» в учебнике означает просто: при ЗАВЕДЁННОМ двигателе колесо откликается сразу, без заметной задержки.',
    ukBody:
      'Ratslør — це холостий («порожній») хід керма, коли кермо вже повертається, а колесо ще стоїть. «0 cm» означає просто: при ЗАВЕДЕНОМУ двигуні колесо реагує миттєво, без помітної затримки.',
  },
  {
    id: 'poly_bremseberedskab',
    wordDa: 'flytter foden til bremsen',
    trigger: /\bbremseberedskab|flytter foden|foden klar ved bremsen/i,
    ruTitle: 'Формула экзамена: «Jeg flytter foden til bremsen»',
    ukTitle: 'Формула іспиту: «Jeg flytter foden til bremsen»',
    ruBody:
      'В билетах dtp.fstyr.dk «переношу ногу на тормоз» (bremseberedskab) — это НЕ резкое торможение в пол, а снятие ноги с газа и готовность мгновенно затормозить (выигрывает ~14–22 метра пути реакции!). Почти всегда ✅ правильная галочка возле детей, велосипедистов, дождя и переездов.',
    ukBody:
      'У білетах dtp.fstyr.dk «переношу ногу на гальмо» (bremseberedskab) — це НЕ екстрене гальмування, а готовність миттєво загальмувати (економить ~14–22 м шляху реакції!). Майже завжди ✅ правильна галочка біля дітей, велосипедистів, дощу й переїздів.',
  },
  {
    id: 'poly_fletning',
    wordDa: 'sammenfletning vs. vognbaneskift',
    trigger: /\bsammenfletning|\bfletning|\bvognbaneskift/i,
    ruTitle: 'Три слова, которые экзамен подменяет друг на друга!',
    ukTitle: 'Три слова, які іспит підміняє одне одним!',
    ruBody:
      '1) Sammenfletning (B 15 / E 16,3 / нет пунктира между полосами) = взаимная «молния» 1-к-1. 2) Vognbaneskift (пересекаешь пунктир) = 100% уступаешь сам. 3) Внимание: если на въезде на магистраль стоит треугольник B 11 + «зубы» — это НЕ sammenfletning, а ubetinget vigepligt!',
    ukBody:
      '1) Sammenfletning (B 15 / E 16,3 / немає пунктиру між смугами) = взаємна «блискавка» 1-до-1. 2) Vognbaneskift (перетинаєш пунктир) = 100% поступаєшся сам. 3) Увага: якщо на в’їзді на магістраль стоїть трикутник B 11 + «зуби» — це НЕ sammenfletning, а ubetinget vigepligt!',
  },
  {
    id: 'poly_standsning',
    wordDa: 'standsning (≤3 min) vs. parkering (>3 min)',
    trigger: /\bstandsning|\bp-skive|\bparentes/i,
    ruTitle: 'Standsning ≠ Parkering и красные цифры под знаком P!',
    ukTitle: 'Standsning ≠ Parkering і червоні цифри під знаком P!',
    ruBody:
      'Сидишь в заведённой машине 4 минуты без погрузки = юридически это уже PARKERING! А под синим знаком «P 1 time» 3 строки часов значат: чёрный = пн–пт, (скобки) = суббота, КРАСНЫЙ = воскресенье (лимит 1 час, а НЕ запрет парковки!).',
    ukBody:
      'Сидиш у заведеному авто 4 хвилини без посадки/вантажу = юридично це вже PARKERING! А під синім знаком «P 1 time» 3 рядки годин означають: чорний = пн–пт, (дужки) = субота, ЧЕРВОНИЙ = неділя (ліміт 1 год, а НЕ заборона паркування!).',
  },
];

const DA_SUBTEXT_PREF_KEY = 'dk_pdd_theory_hide_da_v1';

function classifyExamLayer(
  sq: SubQuestion,
  pick: (ru: string, uk: string) => string
): { badge: string; tone: 'eye' | 'action' | 'trap' | 'law' } {
  const lower = sq.da.toLowerCase();
  if (!sq.correctAnswer) {
    if (
      lower.includes('med det samme') ||
      lower.includes('uændret') ||
      lower.includes('eneansvarlig') ||
      lower.includes('kun vejledende') ||
      lower.includes('hornsignal') ||
      lower.includes('private beskeder')
    ) {
      return {
        badge: pick('🪤 Фраза-ловушка (НЕ отмечаем)', '🪤 Фраза-пастка (НЕ відмічаємо)'),
        tone: 'trap',
      };
    }
    return {
      badge: pick('❌ Ошибочное действие (пропускаем)', '❌ Хибна дія (пропускаємо)'),
      tone: 'trap',
    };
  }
  if (lower.includes('særlig opmærksom på')) {
    return {
      badge: pick('👁 Слой 1: Внимание (знак / опасность)', '👁 Шар 1: Увага (знак / небезпека)'),
      tone: 'eye',
    };
  }
  if (
    lower.includes('flytter foden') ||
    lower.includes('nedsætter') ||
    lower.includes('sætter farten ned') ||
    lower.includes('bremser') ||
    lower.includes('venter') ||
    lower.includes('holder tilbage') ||
    lower.includes('orienterer mig')
  ) {
    return {
      badge: pick('🦶 Слой 2: Безопасный манёвр / тормоз', '🦶 Шар 2: Безпечний маневр / гальмо'),
      tone: 'action',
    };
  }
  return {
    badge: pick('⚖️ Верное правило закона (отмечаем)', '⚖️ Правильне правило закону (відмічаємо)'),
    tone: 'law',
  };
}

export const RuleVisualBlock: React.FC<RuleVisualBlockProps> = ({
  rule,
  moduleId,
  ruleIndex = 0,
  languageMode,
  guidedSteps = false,
  isSlideMastered = false,
  onPracticeSolved,
}) => {
  const { questions, dictionary, pick } = useUiLang();
  const [stage, setStage] = useState<SlideStage>(guidedSteps ? 'understand' : 'all');
  const [hideDaSubtext, setHideDaSubtext] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DA_SUBTEXT_PREF_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [activeTermId, setActiveTermId] = useState<string | null>(null);
  const [practiceIdx, setPracticeIdx] = useState(0);
  const [checkedBoxes, setCheckedBoxes] = useState<Record<string, boolean>>({});
  const [practiceSubmitted, setPracticeSubmitted] = useState(false);

  useEffect(() => {
    setStage(guidedSteps ? 'understand' : 'all');
    setActiveTermId(null);
    setPracticeIdx(0);
    setCheckedBoxes({});
    setPracticeSubmitted(false);
  }, [rule.titleDa, guidedSteps]);

  const toggleHideDa = () => {
    setHideDaSubtext((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(DA_SUBTEXT_PREF_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const fullSlideDaText = useMemo(
    () =>
      [
        rule.titleDa,
        rule.bodyDa,
        rule.whyDa ?? '',
        ...(rule.pointsDa ?? []),
        ...(rule.attentionStepsDa ?? []),
        rule.trapDa ?? '',
        rule.exceptionsDa ?? '',
      ].join(' '),
    [rule]
  );

  const matchedPolysemy = useMemo(
    () => POLYSEMY_HINTS.filter((h) => h.trigger.test(fullSlideDaText)).slice(0, 2),
    [fullSlideDaText]
  );

  const matchedTerms = useMemo(() => {
    const compareText = rule.comparePair
      ? [
          rule.comparePair.headingDa,
          rule.comparePair.left.labelDa,
          rule.comparePair.left.summaryDa,
          rule.comparePair.right.labelDa,
          rule.comparePair.right.summaryDa,
        ].join(' ')
      : '';

    const haystack = `${fullSlideDaText} ${compareText}`.toLowerCase();
    const preferred: DictionaryEntry[] = [];
    const fallback: DictionaryEntry[] = [];

    for (const entry of dictionary) {
      const signMatch =
        Boolean(entry.signCode) && haystack.includes(entry.signCode!.toLowerCase());
      const head = entry.da
        .split(/[—(,/]/)[0]
        .trim()
        .toLowerCase();
      const firstWord = head.split(/\s+/)[0] ?? '';
      const wordMatch =
        (head.length >= 4 && haystack.includes(head)) ||
        (firstWord.length >= 5 && haystack.includes(firstWord));

      if (!signMatch && !wordMatch) continue;

      if (moduleId !== undefined && entry.moduleId === moduleId) {
        preferred.push(entry);
      } else {
        fallback.push(entry);
      }
    }

    return [...preferred, ...fallback].slice(0, 6);
  }, [dictionary, fullSlideDaText, rule.comparePair, moduleId]);

  const activeTerm = useMemo(
    () => matchedTerms.find((t) => t.id === activeTermId) ?? null,
    [matchedTerms, activeTermId]
  );

  // Rank full exam tickets matching this exact rule
  const matchedTickets = useMemo<TeoriQuestion[]>(() => {
    const pool =
      moduleId !== undefined
        ? questions.filter((q) => q.moduleId === moduleId)
        : questions;
    if (pool.length === 0) return [];

    const ruleTokens = new Set(
      [rule.titleDa, rule.bodyDa, ...(rule.pointsDa ?? []), rule.trapDa ?? '']
        .join(' ')
        .toLowerCase()
        .split(/[^a-zæøå0-9]+/i)
        .filter((w) => w.length >= 4)
    );

    const scored = pool.map((q, idx) => {
      let score = 0;
      if (
        rule.visual?.technicalHotspot &&
        q.visual.technicalHotspot === rule.visual.technicalHotspot
      ) {
        score += 130;
      }
      if (rule.visual?.signCode && q.visual.signCode === rule.visual.signCode) {
        score += 120;
      }
      if (rule.visual?.presetId && q.visual.presetId === rule.visual.presetId) {
        score += 95;
      }
      if (rule.visual?.imageSrc && q.visual.imageSrc === rule.visual.imageSrc) {
        score += 70;
      }
      // Slight bonus for rich multi-true trap tickets (_31_a.._37_a)
      if (/_3\d_a$/.test(q.id)) {
        score += 18;
      }
      const qWords = [
        q.situationDa,
        q.keyRuleDa,
        ...q.subQuestions.map((s) => s.da),
      ]
        .join(' ')
        .toLowerCase()
        .split(/[^a-zæøå0-9]+/i)
        .filter((w) => w.length >= 4);
      const seenWords = new Set<string>();
      for (const w of qWords) {
        if (!seenWords.has(w) && ruleTokens.has(w)) {
          seenWords.add(w);
          score += 12;
        }
      }
      return { q, score, idx };
    });

    scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
    const topScore = scored[0]?.score ?? 0;
    if (topScore >= 24) {
      return scored.slice(0, 6).map((s) => s.q);
    }
    return [
      pool[(ruleIndex * 4) % pool.length],
      pool[(ruleIndex * 4 + 1) % pool.length],
      pool[(ruleIndex * 4 + 2) % pool.length],
      pool[(ruleIndex * 4 + 3) % pool.length],
    ].filter((v, i, arr) => arr.findIndex((x) => x.id === v.id) === i);
  }, [questions, moduleId, rule, ruleIndex]);

  // Worked example uses matchedTickets[0]; interactive practice uses remaining tickets (or wraps around)
  const workedTicket = matchedTickets[0] ?? null;
  const practiceTickets = useMemo(() => {
    if (matchedTickets.length <= 1) return matchedTickets;
    return [...matchedTickets.slice(1), matchedTickets[0]];
  }, [matchedTickets]);

  const activePracticeTicket =
    practiceTickets.length > 0 ? practiceTickets[practiceIdx % practiceTickets.length] : null;

  const renderRuleVisual = () => {
    if (!rule.visual) return null;
    const { visual } = rule;

    if (visual.kind === 'pov') {
      return (
        <DriverPOVSceneSVG
          presetId={visual.presetId}
          imageSrc={visual.imageSrc}
          signCode={visual.signCode}
          subPlaque={visual.subPlaque}
          maneuverBadge={visual.maneuverBadge}
        />
      );
    }

    if (visual.kind === 'technical') {
      return (
        <div className="space-y-3">
          {visual.imageSrc && visual.technicalTab !== 'motorrum' && (
            <div className="overflow-hidden rounded-xl border border-zinc-200/80 bg-zinc-900 dark:border-zinc-800">
              <img
                src={visual.imageSrc}
                alt={rule.titleRu}
                loading="lazy"
                className="aspect-[16/9] w-full object-cover object-center"
              />
            </div>
          )}
          <CarTechnicalSVG
            initialTab={visual.technicalTab ?? 'motorrum'}
            activeHotspot={visual.technicalHotspot}
            languageMode={languageMode}
            compact={false}
            lockedTab={true}
          />
        </div>
      );
    }

    if (visual.kind === 'sign' && visual.signCode) {
      return (
        <div className="flex justify-center rounded-xl border border-zinc-200 bg-zinc-50 py-5 dark:border-zinc-800 dark:bg-zinc-950/60">
          <DanishRoadSignSVG code={visual.signCode} subPlaque={visual.subPlaque} size={116} />
        </div>
      );
    }

    return (
      <div className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
        <TrafficSceneSVG
          presetId={visual.presetId}
          imageSrc={visual.imageSrc}
          signCode={visual.signCode}
          subPlaque={visual.subPlaque}
        />
        {visual.maneuverBadge && (
          <div className="border-t border-zinc-200/80 bg-zinc-50 px-3.5 py-2 text-xs font-semibold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
            {visual.maneuverBadge}
          </div>
        )}
      </div>
    );
  };

  const renderTicketVisual = (q: TeoriQuestion, revealed: boolean) => {
    const { visual } = q;
    if (visual.type === 'sign' && visual.signCode) {
      return (
        <div className="flex flex-wrap items-center justify-center gap-5 rounded-xl border border-zinc-200 bg-zinc-50 py-5 dark:border-zinc-800 dark:bg-zinc-950/60">
          <DanishRoadSignSVG code={visual.signCode} subPlaque={visual.subPlaque} size={112} />
          {visual.signCode === 'E33' && <PSkiveSVG size={98} />}
        </div>
      );
    }
    if (visual.type === 'technical') {
      return (
        <CarTechnicalSVG
          key={q.id}
          initialTab={visual.technicalTab ?? 'motorrum'}
          activeHotspot={visual.technicalHotspot}
          languageMode={languageMode}
          compact
          lockedTab
        />
      );
    }
    return (
      <TrafficSceneSVG
        presetId={visual.presetId}
        imageSrc={visual.imageSrc}
        signCode={visual.signCode}
        subPlaque={visual.subPlaque}
        maneuverBadge={revealed ? visual.maneuverBadge : undefined}
        hideHints={!revealed}
      />
    );
  };

  const introRu = rule.whyRu || rule.bodyRu;
  const introDa = rule.whyDa || rule.bodyDa;
  const showFormulaLine =
    Boolean(rule.whyRu && rule.bodyRu && rule.whyRu.trim() !== rule.bodyRu.trim());
  const pointsRu = rule.pointsRu ?? [];
  const pointsDa = rule.pointsDa ?? [];
  const hasPoints = pointsRu.length > 0 || pointsDa.length > 0;
  const attentionRu = rule.attentionStepsRu ?? [];
  const attentionDa = rule.attentionStepsDa ?? [];
  const hasAttention = attentionRu.length > 0 || attentionDa.length > 0;

  const effectiveHideDa = languageMode === 'both' && hideDaSubtext;

  const checkedCount = activePracticeTicket
    ? activePracticeTicket.subQuestions.filter((sq) => Boolean(checkedBoxes[sq.id])).length
    : 0;
  const isPracticePassed =
    practiceSubmitted &&
    activePracticeTicket !== null &&
    activePracticeTicket.subQuestions.every(
      (sq) => Boolean(checkedBoxes[sq.id]) === sq.correctAnswer
    );

  const handleTogglePracticeBox = (subId: string) => {
    if (practiceSubmitted) return;
    setCheckedBoxes((prev) => ({ ...prev, [subId]: !prev[subId] }));
  };

  const handleCheckPracticeTicket = () => {
    if (!activePracticeTicket || checkedCount === 0 || practiceSubmitted) return;
    setPracticeSubmitted(true);
    const passed = activePracticeTicket.subQuestions.every(
      (sq) => Boolean(checkedBoxes[sq.id]) === sq.correctAnswer
    );
    if (passed) {
      onPracticeSolved?.();
    }
  };

  const showUnderstand = stage === 'understand' || stage === 'all';
  const showExamLogic = stage === 'exam_logic' || stage === 'all';
  const showPractice = stage === 'practice' || stage === 'all';

  return (
    <div className="space-y-5">
      {/* Top 3-Step Pedagogical Switcher + DA Clutter Reducer */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-200/80 bg-zinc-50/90 p-2 dark:border-zinc-800 dark:bg-zinc-950/70">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            {
              id: 'understand' as SlideStage,
              label:
                languageMode === 'da_only'
                  ? '1. Forstå reglen'
                  : pick('1. Понять суть', '1. Зрозуміти суть'),
              icon: <BookOpen className="h-3.5 w-3.5" />,
            },
            {
              id: 'exam_logic' as SlideStage,
              label:
                languageMode === 'da_only'
                  ? '2. Prøvefælder & eksempel'
                  : pick('2. Логика и ловушки экзамена', '2. Логіка й пастки іспиту'),
              icon: <Target className="h-3.5 w-3.5" />,
            },
            {
              id: 'practice' as SlideStage,
              label:
                languageMode === 'da_only'
                  ? '3. Prøv ægte opgave'
                  : pick('3. Мини-билет (4 галочки)', '3. Мінібілет (4 галочки)'),
              icon: isSlideMastered ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Brain className="h-3.5 w-3.5" />
              ),
            },
            {
              id: 'all' as SlideStage,
              label:
                languageMode === 'da_only'
                  ? 'Alt på én side'
                  : pick('Всё сразу', 'Усе одразу'),
              icon: <Layers className="h-3.5 w-3.5" />,
            },
          ].map((tab) => {
            const active = stage === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStage(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? 'bg-zinc-900 text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-900'
                    : 'text-zinc-600 hover:bg-white hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-900'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {languageMode === 'both' && (
          <button
            type="button"
            onClick={toggleHideDa}
            title={pick(
              'Скрыть или показать датский подстрочник под каждым абзацем, чтобы глаза не уставали при первом чтении (озвучка остаётся!)',
              'Сховати або показати данський підрядник під кожним абзацом, щоб очі не втомлювалися під час першого читання (озвучення залишається!)'
            )}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
              hideDaSubtext
                ? 'border-teal-300 bg-teal-50 text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
            }`}
          >
            {hideDaSubtext ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>
              {hideDaSubtext
                ? pick('DA-текст скрыт (лёгкое чтение)', 'DA-текст сховано (легке читання)')
                : pick('DA-подстрочник: Вкл', 'DA-підрядник: Увімк')}
            </span>
          </button>
        )}
      </div>

      {/* =================================================================== */}
      {/* STEP 1: UNDERSTAND THE CORE CONCEPT & PRACTICAL STEPS               */}
      {/* =================================================================== */}
      {showUnderstand && (
        <div className="space-y-5 animate-fade-in">
          {/* Unified Instructor Lead-in + Core Formula Card */}
          {(introRu || introDa) && (
            <div className="rounded-2xl border border-teal-200/75 bg-teal-50/55 p-4 dark:border-teal-900/50 dark:bg-teal-950/25">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                      {languageMode === 'da_only'
                        ? 'Hvorfor er dette vigtigt?'
                        : pick(
                            'Зачем это водителю (объяснение инструктора)',
                            'Навіщо це водієві (пояснення інструктора)'
                          )}
                    </div>
                    <TheoryBilingual
                      ru={introRu}
                      da={introDa}
                      mode={languageMode}
                      hideDaSubtext={effectiveHideDa}
                      ruClassName="text-sm sm:text-[15px] leading-relaxed font-medium"
                    />
                  </div>
                </div>
                {introDa && (
                  <SpeakButton id={`rule_intro_${moduleId ?? 0}_${ruleIndex}`} text={introDa} />
                )}
              </div>

              {showFormulaLine && (
                <div className="mt-3 flex items-start justify-between gap-3 rounded-xl border border-teal-200/70 bg-white/90 px-3.5 py-2.5 dark:border-teal-900/40 dark:bg-zinc-900/80">
                  <div className="min-w-0 flex-1">
                    <span className="mr-1.5 inline-block rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white dark:bg-zinc-100 dark:text-zinc-900">
                      {languageMode === 'da_only' ? 'Kerneformel' : pick('Формула', 'Формула')}
                    </span>
                    <TheoryBilingual
                      ru={rule.bodyRu}
                      da={rule.bodyDa}
                      mode={languageMode}
                      compact
                      hideDaSubtext={effectiveHideDa}
                      ruClassName="mt-1 text-xs sm:text-sm leading-relaxed font-semibold text-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  {rule.bodyDa && (
                    <SpeakButton id={`rule_core_${moduleId ?? 0}_${ruleIndex}`} text={rule.bodyDa} />
                  )}
                </div>
              )}
            </div>
          )}

          {/* Balanced Visual+Steps Left Column & Chunked Rule Cards Right Column */}
          <div className={rule.visual ? 'grid gap-6 lg:grid-cols-12 lg:items-start' : 'space-y-5'}>
            <div className={rule.visual ? 'space-y-4 lg:col-span-6' : 'space-y-4'}>
              {rule.visual && <div>{renderRuleVisual()}</div>}

              {hasAttention && (
                <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 dark:border-zinc-800/80 dark:bg-zinc-950/45">
                  <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                    <Compass className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                    <span>
                      {languageMode === 'da_only'
                        ? 'Sådan gør du i bilen (1 → 2 → 3)'
                        : pick(
                            'Что делать за рулём по шагам (1 → 2 → 3)',
                            'Що робити за кермом покроково (1 → 2 → 3)'
                          )}
                    </span>
                  </div>
                  <ol className="space-y-2">
                    {(attentionRu.length > 0 ? attentionRu : attentionDa).map((step, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 rounded-xl bg-white px-3 py-2.5 shadow-sm ring-1 ring-zinc-200/60 dark:bg-zinc-900/80 dark:ring-zinc-800"
                      >
                        <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white dark:bg-teal-500">
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <TheoryBilingual
                            ru={step}
                            da={attentionDa[idx]}
                            mode={languageMode}
                            compact
                            hideDaSubtext={effectiveHideDa}
                            ruClassName="text-xs sm:text-[13px] font-medium leading-snug"
                          />
                        </div>
                        {attentionDa[idx] && (
                          <SpeakButton
                            id={`rule_step_${moduleId ?? 0}_${ruleIndex}_${idx}`}
                            text={attentionDa[idx]}
                          />
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>

            <div className={rule.visual ? 'space-y-4 lg:col-span-6' : 'space-y-4'}>
              {hasPoints && (
                <ul className="space-y-3">
                  {(pointsRu.length > 0 ? pointsRu : pointsDa).map((pt, idx) => {
                    const daText = pointsDa[idx] ?? rule.bodyDa;
                    return (
                      <li
                        key={idx}
                        className="flex items-start justify-between gap-2.5 rounded-2xl border border-zinc-200/75 bg-white p-3.5 shadow-sm dark:border-zinc-800/80 dark:bg-zinc-900/60"
                      >
                        <div className="flex min-w-0 flex-1 items-start gap-2.5">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-teal-50 text-[11px] font-bold text-teal-700 dark:bg-teal-950/70 dark:text-teal-300">
                            {idx + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <TheoryBilingual
                              ru={pt}
                              da={daText}
                              mode={languageMode}
                              hideDaSubtext={effectiveHideDa}
                              ruClassName="text-sm sm:text-[15px] leading-relaxed"
                            />
                          </div>
                        </div>
                        {daText && (
                          <SpeakButton id={`rule_pt_${moduleId ?? 0}_${ruleIndex}_${idx}`} text={daText} />
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              {rule.comparePair && (
                <div className="rounded-2xl border border-indigo-200/75 bg-indigo-50/40 p-3.5 dark:border-indigo-900/50 dark:bg-indigo-950/20">
                  <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-900 dark:text-indigo-300">
                    <ArrowLeftRight className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span>
                      {languageMode === 'da_only'
                        ? rule.comparePair.headingDa
                        : rule.comparePair.headingRu}
                    </span>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {[rule.comparePair.left, rule.comparePair.right].map((side, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2.5 rounded-xl border border-zinc-200/80 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900"
                      >
                        {side.signCode && (
                          <div className="shrink-0">
                            <DanishRoadSignSVG code={side.signCode} size={44} />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-1.5">
                            <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                              {languageMode === 'da_only' ? side.labelDa : side.labelRu}
                            </div>
                            <SpeakButton
                              id={`rule_cmp_${moduleId ?? 0}_${ruleIndex}_${idx}`}
                              text={`${side.labelDa}. ${side.summaryDa}`}
                            />
                          </div>
                          <TheoryBilingual
                            ru={side.summaryRu}
                            da={side.summaryDa}
                            mode={languageMode}
                            compact
                            hideDaSubtext={effectiveHideDa}
                            ruClassName="mt-1 text-xs leading-snug text-zinc-700 dark:text-zinc-300"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {stage === 'understand' && (
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setStage('exam_logic')}
                className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                <Target className="h-3.5 w-3.5" />
                <span>
                  {languageMode === 'da_only'
                    ? 'Trin 2: Se prøvefælder & gennemgået eksempel'
                    : pick(
                        'Шаг 2: Как на этом ловят на экзамене →',
                        'Крок 2: Як на цьому ловлять на іспиті →'
                      )}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* STEP 2: EXAM LOGIC, POLYSEMY, VOCABULARY & WORKED EXAMPLE           */}
      {/* =================================================================== */}
      {showExamLogic && (
        <div className="space-y-4 animate-fade-in">
          <div className="grid gap-3 md:grid-cols-2">
            {(rule.trapRu || rule.trapDa) && (
              <div className="flex items-start justify-between gap-2.5 rounded-2xl border border-amber-300/80 bg-amber-50/70 p-4 dark:border-amber-900/60 dark:bg-amber-950/25">
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                      {languageMode === 'da_only'
                        ? 'Typisk fælde til teoriprøven'
                        : pick('Главная ловушка на экзамене', 'Головна пастка на іспиті')}
                    </div>
                    <TheoryBilingual
                      ru={rule.trapRu ?? rule.trapDa ?? ''}
                      da={rule.trapDa}
                      mode={languageMode}
                      compact
                      hideDaSubtext={effectiveHideDa}
                      ruClassName="text-xs sm:text-sm leading-relaxed font-medium text-amber-950 dark:text-amber-100"
                    />
                  </div>
                </div>
                {rule.trapDa && (
                  <SpeakButton id={`rule_trap_${moduleId ?? 0}_${ruleIndex}`} text={rule.trapDa} />
                )}
              </div>
            )}

            {(rule.exceptionsRu || rule.exceptionsDa) && (
              <div className="flex items-start justify-between gap-2.5 rounded-2xl border border-sky-200/90 bg-sky-50/60 p-4 dark:border-sky-900/50 dark:bg-sky-950/25">
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 text-xs font-bold uppercase tracking-wider text-sky-900 dark:text-sky-300">
                      {languageMode === 'da_only' ? 'Vigtig undtagelse' : pick('Важное исключение', 'Важливий виняток')}
                    </div>
                    <TheoryBilingual
                      ru={rule.exceptionsRu ?? rule.exceptionsDa ?? ''}
                      da={rule.exceptionsDa}
                      mode={languageMode}
                      compact
                      hideDaSubtext={effectiveHideDa}
                      ruClassName="text-xs sm:text-sm leading-relaxed text-sky-950 dark:text-sky-100"
                    />
                  </div>
                </div>
                {rule.exceptionsDa && (
                  <SpeakButton id={`rule_exc_${moduleId ?? 0}_${ruleIndex}`} text={rule.exceptionsDa} />
                )}
              </div>
            )}
          </div>

          {/* Confusing Danish Polysemy / Exam Trigger Helpers */}
          {languageMode !== 'da_only' && matchedPolysemy.length > 0 && (
            <div className="grid gap-3 md:grid-cols-2">
              {matchedPolysemy.map((hint) => (
                <div
                  key={hint.id}
                  className="rounded-2xl border border-violet-200/80 bg-violet-50/55 p-3.5 dark:border-violet-900/50 dark:bg-violet-950/20"
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-violet-900 dark:text-violet-300">
                    <Languages className="h-3.5 w-3.5 shrink-0 text-violet-600 dark:text-violet-400" />
                    <span>{pick(hint.ruTitle, hint.ukTitle)}</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-violet-950/90 dark:text-violet-100/90">
                    {pick(hint.ruBody, hint.ukBody)}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* WORKED EXAMPLE: Full Exam Ticket Decoded by Instructor */}
          {workedTicket && (
            <div className="rounded-2xl border border-indigo-200/85 bg-indigo-50/45 p-4 sm:p-5 dark:border-indigo-900/50 dark:bg-indigo-950/20">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white">
                    <Sparkles className="h-3 w-3" />
                    {languageMode === 'da_only'
                      ? 'Gennemgået prøveeksempel'
                      : pick(
                          'Разбор реального билета глазами экзаменатора',
                          'Розбір реального білета очима екзаменатора'
                        )}
                  </span>
                  <span className="text-xs font-medium text-indigo-900/80 dark:text-indigo-300">
                    {languageMode === 'da_only'
                      ? `${workedTicket.subQuestions.filter((s) => s.correctAnswer).length} ud af ${workedTicket.subQuestions.length} skal krydses af`
                      : pick(
                          `Смотри, почему здесь ставится ${workedTicket.subQuestions.filter((s) => s.correctAnswer).length} из ${workedTicket.subQuestions.length} галочек:`,
                          `Дивись, чому тут ставиться ${workedTicket.subQuestions.filter((s) => s.correctAnswer).length} із ${workedTicket.subQuestions.length} галочок:`
                        )}
                  </span>
                </div>
                <SpeakButton id={`worked_sit_${workedTicket.id}`} text={workedTicket.situationDa} />
              </div>

              <div className="mb-3 rounded-xl border border-indigo-200/70 bg-white/90 p-3 dark:border-indigo-900/40 dark:bg-zinc-900/80">
                <TheoryBilingual
                  ru={workedTicket.situationRu}
                  da={workedTicket.situationDa}
                  mode={languageMode}
                  compact
                  ruClassName="text-xs sm:text-sm font-semibold leading-snug"
                />
              </div>

              <div className="space-y-2">
                {workedTicket.subQuestions.map((sq) => {
                  const layer = classifyExamLayer(sq, pick);
                  return (
                    <div
                      key={sq.id}
                      className={`rounded-xl border p-3 ${
                        sq.correctAnswer
                          ? 'border-emerald-200/90 bg-white dark:border-emerald-900/50 dark:bg-zinc-900/90'
                          : 'border-rose-200/80 bg-rose-50/40 dark:border-rose-900/40 dark:bg-rose-950/15'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex min-w-0 flex-1 items-start gap-2.5">
                          {sq.correctAnswer ? (
                            <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Square className="mt-0.5 h-4 w-4 shrink-0 text-rose-400 dark:text-rose-500" />
                          )}
                          <div className="min-w-0 flex-1">
                            <span
                              className={`mb-1 inline-block rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                sq.correctAnswer
                                  ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/80 dark:text-emerald-300'
                                  : 'bg-rose-100 text-rose-900 dark:bg-rose-950/80 dark:text-rose-300'
                              }`}
                            >
                              {layer.badge}
                            </span>
                            <TheoryBilingual
                              ru={sq.ru}
                              da={sq.da}
                              mode={languageMode}
                              compact
                              ruClassName="text-xs sm:text-[13px] font-semibold leading-snug"
                            />
                            <p className="mt-1 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                              {languageMode === 'da_only' ? sq.explanationDa : sq.explanationRu}
                            </p>
                          </div>
                        </div>
                        <SpeakButton id={`worked_sq_${sq.id}`} text={sq.da} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Clickable In-Context Slide Vocabulary Strip */}
          {matchedTerms.length > 0 && (
            <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/45">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                <BookMarked className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                <span>
                  {languageMode === 'da_only'
                    ? 'Nøgleord på dette slide (klik for forklaring)'
                    : pick(
                        'Датские термины этого слайда (нажмите для простого объяснения)',
                        'Данські терміни цього слайда (натисніть для простого пояснення)'
                      )}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {matchedTerms.map((term) => {
                  const lookupWord = extractOrdnetLookupWords(term.da, 1)[0] ?? term.da;
                  const isOpen = activeTermId === term.id;
                  return (
                    <div
                      key={term.id}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs shadow-sm transition-colors ${
                        isOpen
                          ? 'border-teal-500 bg-teal-50 dark:border-teal-400 dark:bg-teal-950/60'
                          : 'border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveTermId(isOpen ? null : term.id)}
                        className="inline-flex items-center gap-1 text-left"
                      >
                        <span className="font-semibold text-teal-900 dark:text-teal-300">
                          {term.da}
                        </span>
                        {languageMode !== 'da_only' && (
                          <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
                            — {term.ru}
                          </span>
                        )}
                        {isOpen ? (
                          <ChevronUp className="h-3 w-3 shrink-0 text-teal-700 dark:text-teal-300" />
                        ) : (
                          <ChevronDown className="h-3 w-3 shrink-0 text-zinc-400" />
                        )}
                      </button>
                      <SpeakButton
                        id={`slide_term_${term.id}`}
                        text={term.da}
                        className="h-5 w-5 border-transparent bg-transparent"
                      />
                      <a
                        href={getOrdnetUrl(lookupWord)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`${pick('Открыть', 'Відкрити')} «${lookupWord}» ${pick('на ordnet.dk/ddo', 'на ordnet.dk/ddo')}`}
                        className="inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[10px] font-bold text-teal-700 hover:bg-teal-100/70 dark:text-teal-400 dark:hover:bg-teal-950/50"
                      >
                        DDO
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </div>
                  );
                })}
              </div>

              {activeTerm && (
                <div className="mt-2.5 flex items-start justify-between gap-3 rounded-xl border border-teal-200/80 bg-teal-50/75 p-3.5 animate-slide-up dark:border-teal-900/60 dark:bg-teal-950/35">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-xs font-bold text-teal-900 dark:text-teal-200">
                      {activeTerm.da}
                      {languageMode !== 'da_only' && (
                        <span className="font-medium text-zinc-700 dark:text-zinc-300">
                          {' '}
                          — {activeTerm.ru}
                        </span>
                      )}
                    </div>
                    <TheoryBilingual
                      ru={activeTerm.detailsRu}
                      da={activeTerm.detailsDa}
                      mode={languageMode}
                      compact
                      ruClassName="text-xs sm:text-[13px] leading-relaxed"
                    />
                  </div>
                  <SpeakButton
                    id={`slide_term_det_${activeTerm.id}`}
                    text={`${activeTerm.da}. ${activeTerm.detailsDa}`}
                  />
                </div>
              )}
            </div>
          )}

          {stage === 'exam_logic' && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStage('understand')}
                className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
              >
                {pick('← К сути правила', '← До суті правила')}
              </button>
              <button
                type="button"
                onClick={() => setStage('practice')}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-teal-500"
              >
                <Brain className="h-3.5 w-3.5" />
                <span>
                  {languageMode === 'da_only'
                    ? 'Trin 3: Løs en ægte opgave (4 svar) →'
                    : pick(
                        'Шаг 3: Закрепить на реальном билете (4 галочки) →',
                        'Крок 3: Закріпити на реальному білеті (4 галочки) →'
                      )}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* STEP 3: FULL 4-CHECKBOX DTP.FSTYR.DK MINI-TICKET RETRIEVAL PRACTICE */}
      {/* =================================================================== */}
      {showPractice && activePracticeTicket && (
        <div className="rounded-2xl border border-teal-200/90 bg-zinc-50/85 p-4 sm:p-5 animate-fade-in dark:border-teal-900/60 dark:bg-zinc-950/65">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Brain className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200">
                {languageMode === 'da_only'
                  ? 'Aktiv træning: Vælg det eller de korrekte svar'
                  : pick(
                      'Закрепление как на dtp.fstyr.dk: отметьте все верные ответы (от 1 до 4 галочек)',
                      'Закріплення як на dtp.fstyr.dk: позначте всі правильні відповіді (від 1 до 4 галочок)'
                    )}
              </span>
            </div>

            {practiceTickets.length > 1 && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold tabular-nums text-zinc-500">
                  {pick('Билет', 'Білет')} {(practiceIdx % practiceTickets.length) + 1}/{practiceTickets.length}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCheckedBoxes({});
                    setPracticeSubmitted(false);
                    setPracticeIdx((v) => v + 1);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>{languageMode === 'da_only' ? 'Næste opgave' : pick('Другой билет', 'Інший білет')}</span>
                </button>
              </div>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
            <div className="space-y-3 lg:col-span-6">
              {renderTicketVisual(activePracticeTicket, practiceSubmitted)}
              <div className="flex items-start justify-between gap-2.5 rounded-xl border border-zinc-200/80 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
                <BilingualText
                  da={activePracticeTicket.situationDa}
                  ru={activePracticeTicket.situationRu}
                  mode={languageMode}
                  revealInExplanation={practiceSubmitted}
                  daClassName="text-xs sm:text-sm font-semibold leading-relaxed"
                  ruClassName="text-xs"
                />
                <SpeakButton
                  id={`prac_sit_${activePracticeTicket.id}`}
                  text={activePracticeTicket.situationDa}
                />
              </div>
            </div>

            <div className="space-y-2.5 lg:col-span-6">
              {activePracticeTicket.subQuestions.map((sq, idx) => {
                const isChecked = Boolean(checkedBoxes[sq.id]);
                const isOk = practiceSubmitted && isChecked === sq.correctAnswer;
                const missedTrue = practiceSubmitted && !isChecked && sq.correctAnswer;
                const falsePositive = practiceSubmitted && isChecked && !sq.correctAnswer;

                let cardCls =
                  'border-zinc-200 bg-white hover:border-teal-400 dark:border-zinc-800 dark:bg-zinc-900';
                if (!practiceSubmitted && isChecked) {
                  cardCls =
                    'border-teal-600 bg-teal-50/70 ring-1 ring-teal-500/30 dark:border-teal-500 dark:bg-teal-950/35';
                } else if (practiceSubmitted && isOk) {
                  cardCls =
                    'border-emerald-300 bg-emerald-50/55 dark:border-emerald-900/60 dark:bg-emerald-950/25';
                } else if (practiceSubmitted && !isOk) {
                  cardCls =
                    'border-rose-300 bg-rose-50/65 dark:border-rose-900/60 dark:bg-rose-950/30';
                }

                return (
                  <div key={sq.id} className={`rounded-xl border p-3 transition-all ${cardCls}`}>
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        disabled={practiceSubmitted}
                        onClick={() => handleTogglePracticeBox(sq.id)}
                        className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                      >
                        <span className="mt-0.5 shrink-0">
                          {isChecked ? (
                            <CheckSquare className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                          ) : (
                            <Square className="h-4 w-4 text-zinc-400 dark:text-zinc-500" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          {practiceSubmitted && (
                            <span
                              className={`mb-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                isChecked && sq.correctAnswer
                                  ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300'
                                  : missedTrue
                                    ? 'bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-300'
                                    : falsePositive
                                      ? 'bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-300'
                                      : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                              }`}
                            >
                              {isChecked && sq.correctAnswer
                                ? pick('✅ Верно отмечено', '✅ Правильно позначено')
                                : missedTrue
                                  ? pick('⚠️ Пропущена нужная галочка!', '⚠️ Пропущено потрібну галочку!')
                                  : falsePositive
                                    ? pick('❌ Ловушка! Ставить нельзя', '❌ Пастка! Ставити не можна')
                                    : pick('✓ Верно пропущено', '✓ Правильно пропущено')}
                            </span>
                          )}
                          <BilingualText
                            da={`${idx + 1}. ${sq.da}`}
                            ru={sq.ru}
                            mode={languageMode}
                            revealInExplanation={practiceSubmitted}
                            daClassName="text-xs sm:text-[13px] font-semibold leading-snug"
                            ruClassName="text-[11px]"
                          />
                        </div>
                      </button>
                      <SpeakButton id={`prac_sq_${sq.id}`} text={sq.da} />
                    </div>

                    {practiceSubmitted && (
                      <div className="mt-2 flex items-start justify-between gap-2 border-t border-zinc-200/70 pt-2 dark:border-zinc-800">
                        <TheoryBilingual
                          ru={sq.explanationRu}
                          da={sq.explanationDa}
                          mode={languageMode === 'da_only' ? 'both' : languageMode}
                          compact
                          ruClassName="text-xs leading-relaxed"
                        />
                        <SpeakButton id={`prac_exp_${sq.id}`} text={sq.explanationDa} />
                      </div>
                    )}
                  </div>
                );
              })}

              {!practiceSubmitted ? (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {checkedCount === 0
                      ? pick('Отметьте минимум 1 верную галочку', 'Позначте щонайменше 1 правильну галочку')
                      : `${pick('Отмечено галочек:', 'Позначено галочок:')} ${checkedCount}`}
                  </span>
                  <button
                    type="button"
                    disabled={checkedCount === 0}
                    onClick={handleCheckPracticeTicket}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition-all hover:bg-teal-500 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span>{languageMode === 'da_only' ? 'Tjek svar' : pick('Проверить билет', 'Перевірити білет')}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5 pt-1 animate-slide-up">
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
                      isPracticePassed
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
                        : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {isPracticePassed ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                      )}
                      <span>
                        {isPracticePassed
                          ? pick('Отлично! Все галочки расставлены идеально.', 'Чудово! Усі галочки розставлено ідеально.')
                          : pick('Ловушка сработала! Посмотрите жёлтые/красные пометки выше.', 'Пастка спрацювала! Перегляньте жовті/червоні позначки вище.')}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {!isPracticePassed && (
                        <button
                          type="button"
                          onClick={() => {
                            setCheckedBoxes({});
                            setPracticeSubmitted(false);
                          }}
                          className="rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:bg-zinc-900 dark:text-rose-300"
                        >
                          {pick('Решить заново', 'Розв’язати знову')}
                        </button>
                      )}
                      {practiceTickets.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setCheckedBoxes({});
                            setPracticeSubmitted(false);
                            setPracticeIdx((v) => v + 1);
                          }}
                          className="rounded-lg bg-zinc-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
                        >
                          {pick('Следующий билет →', 'Наступний білет →')}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-zinc-200/80 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
                    <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                      <Scale className="h-3 w-3" />
                      <span>{activePracticeTicket.lawReference}</span>
                    </div>
                    <div className="mt-1 flex items-start justify-between gap-2">
                      <TheoryBilingual
                        ru={activePracticeTicket.keyRuleRu}
                        da={activePracticeTicket.keyRuleDa}
                        mode={languageMode === 'da_only' ? 'both' : languageMode}
                        compact
                        ruClassName="text-xs font-semibold leading-relaxed"
                      />
                      <SpeakButton
                        id={`prac_rule_${activePracticeTicket.id}`}
                        text={activePracticeTicket.keyRuleDa}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
