import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Brain,
  CheckCircle2,
  Sparkles,
  Target,
} from 'lucide-react';
import { useUiLang } from '../../i18n/UiLangContext';
import {
  clearTheorySlideIndex,
  loadTheorySlideIndex,
  saveTheorySlideIndex,
} from '../../services/sessionPersistence';
import { LanguageMode, ModuleCheatRule } from '../../types';
import { BilingualText } from '../common/BilingualText';
import { RuleVisualBlock } from '../common/RuleVisualBlock';
import { SpeakButton } from '../common/SpeakButton';
import { TheoryBilingual } from '../common/TheoryBilingual';
import { CarTechnicalSVG } from '../visuals/CarTechnicalSVG';
import { DanishRoadSignSVG } from '../visuals/DanishRoadSignSVG';
import { LessonHeroIllustration } from '../visuals/LessonHeroIllustration';

interface LessonTheoryProps {
  moduleId: number;
  languageMode: LanguageMode;
  nextButtonLabel: string;
  onComplete: () => void;
}

type TheorySlide =
  | { kind: 'cover' }
  | { kind: 'rule'; rule: ModuleCheatRule; index: number }
  | { kind: 'visual' }
  | { kind: 'algorithms' }
  | { kind: 'summary' };

const MASTERED_SLIDES_STORAGE_KEY = 'dk_pdd_mastered_rule_slides_v1';

function loadMasteredSlides(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(MASTERED_SLIDES_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export const LessonTheory: React.FC<LessonTheoryProps> = ({
  moduleId,
  languageMode,
  nextButtonLabel,
  onComplete,
}) => {
  const { modules, questions, dictionary, pick } = useUiLang();

  const mod = useMemo(
    () => modules.find((m) => m.id === moduleId) ?? modules[0],
    [modules, moduleId]
  );

  const modQuestions = useMemo(
    () => questions.filter((q) => q.moduleId === mod.id),
    [questions, mod.id]
  );

  const moduleSigns = useMemo(
    () =>
      dictionary.filter(
        (d) => d.moduleId === mod.id && d.category === 'sign' && Boolean(d.signCode)
      ),
    [dictionary, mod.id]
  );

  const slides: TheorySlide[] = useMemo(() => {
    const list: TheorySlide[] = [{ kind: 'cover' }];
    mod.cheatSheet.forEach((rule, index) => {
      list.push({ kind: 'rule', rule, index });
    });
    if (mod.id === 1 || moduleSigns.length > 0) {
      list.push({ kind: 'visual' });
    }
    if (mod.algorithms && mod.algorithms.length > 0) {
      list.push({ kind: 'algorithms' });
    }
    list.push({ kind: 'summary' });
    return list;
  }, [mod, moduleSigns.length]);

  const [slideIndex, setSlideIndex] = useState(() =>
    loadTheorySlideIndex(moduleId, slides.length)
  );
  const [masteredMap, setMasteredMap] = useState<Record<string, boolean>>(loadMasteredSlides);
  const prevModuleIdRef = useRef(moduleId);

  useEffect(() => {
    if (prevModuleIdRef.current !== moduleId) {
      prevModuleIdRef.current = moduleId;
      setSlideIndex(loadTheorySlideIndex(moduleId, slides.length));
    }
  }, [moduleId, slides.length]);

  const markRuleMastered = (ruleIdx: number) => {
    const key = `m${mod.id}_r${ruleIdx}`;
    setMasteredMap((prev) => {
      if (prev[key]) return prev;
      const next = { ...prev, [key]: true };
      try {
        localStorage.setItem(MASTERED_SLIDES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const masteredCount = useMemo(
    () =>
      mod.cheatSheet.filter((_, idx) => Boolean(masteredMap[`m${mod.id}_r${idx}`])).length,
    [mod.id, mod.cheatSheet, masteredMap]
  );

  const isFirst = slideIndex === 0;
  const isLast = slideIndex === slides.length - 1;

  const goToSlide = (idx: number) => {
    const clamped = Math.max(0, Math.min(idx, slides.length - 1));
    setSlideIndex(clamped);
    saveTheorySlideIndex(moduleId, clamped);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'ArrowRight' && slideIndex < slides.length - 1) {
        e.preventDefault();
        const nextIdx = Math.min(slides.length - 1, slideIndex + 1);
        setSlideIndex(nextIdx);
        saveTheorySlideIndex(moduleId, nextIdx);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (e.key === 'ArrowLeft' && slideIndex > 0) {
        e.preventDefault();
        const prevIdx = Math.max(0, slideIndex - 1);
        setSlideIndex(prevIdx);
        saveTheorySlideIndex(moduleId, prevIdx);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moduleId, slideIndex, slides.length]);

  const currentSlide = slides[slideIndex];

  const renderSlideBody = () => {
    switch (currentSlide.kind) {
      case 'cover':
        return (
          <div className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
              <div className="space-y-4 lg:col-span-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    {languageMode === 'both' ? (
                      <>
                        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-100">
                          {mod.titleRu}
                        </h1>
                        <div className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-teal-900/85 dark:text-teal-300">
                          <span className="rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                            DA
                          </span>
                          <span>{mod.titleDa}</span>
                        </div>
                      </>
                    ) : (
                      <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-100">
                        {languageMode === 'da_only' ? mod.titleDa : mod.titleRu}
                      </h1>
                    )}
                  </div>
                  <SpeakButton
                    id={`course_cov_${mod.id}`}
                    text={mod.subtitleDa ? `${mod.titleDa}. ${mod.subtitleDa}` : mod.titleDa}
                    size="md"
                  />
                </div>

                <p className="text-[15px] leading-7 text-zinc-600 sm:text-base dark:text-zinc-300">
                  {languageMode !== 'da_only' ? mod.subtitleRu : mod.subtitleDa}
                </p>

                {(mod.teacherIntroRu || mod.teacherIntroDa) && (
                  <div className="rounded-2xl border border-teal-200/80 bg-teal-50/55 p-3.5 dark:border-teal-900/60 dark:bg-teal-950/25">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                        {languageMode === 'da_only'
                          ? 'Lærerens introduktion'
                          : pick(
                              'Слово инструктора: о чём этот урок простыми словами',
                              'Слово інструктора: про що цей урок простими словами'
                            )}
                      </span>
                      {mod.teacherIntroDa && (
                        <SpeakButton id={`course_intro_${mod.id}`} text={mod.teacherIntroDa} />
                      )}
                    </div>
                    <TheoryBilingual
                      ru={mod.teacherIntroRu ?? mod.teacherIntroDa ?? ''}
                      da={mod.teacherIntroDa}
                      mode={languageMode}
                      compact
                      ruClassName="text-xs sm:text-[13px] leading-relaxed text-zinc-700 dark:text-zinc-200"
                    />
                  </div>
                )}

                {mod.prereqTerms && mod.prereqTerms.length > 0 && (
                  <div className="space-y-2 pt-0.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      {languageMode === 'da_only'
                        ? '3 grundbegreber før vi starter'
                        : pick(
                            '3 слова, без которых нельзя начинать этот урок',
                            '3 слова, без яких не можна починати цей урок'
                          )}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-3">
                      {mod.prereqTerms.map((term, idx) => (
                        <div
                          key={idx}
                          className="flex flex-col justify-between gap-1.5 rounded-xl border border-zinc-200/80 bg-white/85 p-2.5 dark:border-zinc-800 dark:bg-zinc-900/70"
                        >
                          <div className="flex items-start justify-between gap-1.5">
                            <div className="min-w-0">
                              <div className="text-xs font-bold leading-snug text-zinc-900 dark:text-zinc-100">
                                {languageMode === 'da_only' ? term.termDa : term.termRu}
                              </div>
                              {languageMode === 'both' && (
                                <div className="text-[10px] font-medium text-teal-800/85 dark:text-teal-300">
                                  {term.termDa}
                                </div>
                              )}
                            </div>
                            <SpeakButton
                              id={`course_pre_${mod.id}_${idx}`}
                              text={`${term.termDa}. ${term.explainDa}`}
                              className="h-5 w-5 shrink-0 border-transparent bg-transparent"
                            />
                          </div>
                          <TheoryBilingual
                            ru={term.explainRu}
                            da={term.explainDa}
                            mode={languageMode}
                            compact
                            ruClassName="text-[11px] leading-snug text-zinc-600 dark:text-zinc-300"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(mod.schoolStageLabelRu || (mod.officialGoals && mod.officialGoals.length > 0)) && (
                  <div className="space-y-1.5 pt-1">
                    {mod.schoolStageLabelRu && (
                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200/80 bg-teal-50/80 px-2.5 py-1 text-[11px] font-semibold text-teal-800 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-300">
                        <span>{languageMode === 'da_only' ? mod.schoolStageLabelDa : mod.schoolStageLabelRu}</span>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {mod.officialGoals?.map((goal) => (
                        <div
                          key={goal.code}
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200/80 bg-zinc-100/80 py-0.5 pl-2 pr-1 text-[11px] font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                        >
                          <span title={languageMode === 'da_only' ? goal.titleDa : `${goal.titleRu} (${goal.titleDa})`}>
                            🎯 {goal.code}
                          </span>
                          <SpeakButton
                            id={`goal_${mod.id}_${goal.code}`}
                            text={goal.titleDa}
                            title={`${pick('Озвучить датскую цель', 'Озвучити данську ціль')}: ${goal.titleDa}`}
                            className="h-5 w-5 border-transparent bg-transparent"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 pt-1">
                  {mod.keyMetrics.map((metric, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-zinc-200/70 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60"
                    >
                      <div className="text-lg font-bold tracking-tight text-teal-700 sm:text-xl dark:text-teal-400">
                        {metric.value}
                      </div>
                      <div className="mt-1 text-xs font-medium text-zinc-800 dark:text-zinc-200">
                        {languageMode !== 'da_only' ? metric.labelRu : metric.labelDa}
                      </div>
                      {languageMode === 'both' && (
                        <div className="mt-1 flex items-start gap-1 text-[11px] text-teal-900/80 dark:text-teal-300/85">
                          <span className="inline-flex shrink-0 items-center rounded bg-teal-100 px-1 py-0.5 text-[9px] font-bold tracking-wide text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                            DA
                          </span>
                          <span>{metric.labelDa}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-4 lg:col-span-6">
                <LessonHeroIllustration moduleId={mod.id} languageMode={languageMode} />

                {/* Scientific 3-Step Method Explanation */}
                <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/50 p-4 dark:border-indigo-900/50 dark:bg-indigo-950/20">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-900 dark:text-indigo-300">
                    {languageMode === 'da_only'
                      ? `Sådan lærer du alle ${mod.cheatSheet.length} emner uden overbelastning`
                      : pick(
                          `Как построен каждый из ${mod.cheatSheet.length} блоков урока (метод 3 шагов)`,
                          `Як побудовано кожен із ${mod.cheatSheet.length} блоків уроку (метод 3 кроків)`
                        )}
                  </div>
                  <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
                    {[
                      {
                        icon: <BookOpen className="h-3.5 w-3.5 text-teal-600" />,
                        t: pick('1. Понять суть', '1. Зрозуміти суть'),
                        d: pick('Коротко, с картинкой и шагами 1→2→3 без воды', 'Коротко, з картинкою та кроками 1→2→3'),
                      },
                      {
                        icon: <Target className="h-3.5 w-3.5 text-indigo-600" />,
                        t: pick('2. Ловушки экзамена', '2. Пастки іспиту'),
                        d: pick('Готовый разбор реального билета по слоям', 'Готовий розбір реального білета за шарами'),
                      },
                      {
                        icon: <Brain className="h-3.5 w-3.5 text-emerald-600" />,
                        t: pick('3. Мини-билет', '3. Мінібілет'),
                        d: pick('Сразу решаешь билет на 4 галочки dtp.fstyr.dk', 'Одразу розв’язуєш білет на 4 галочки'),
                      },
                    ].map((s, i) => (
                      <div
                        key={i}
                        className="rounded-xl border border-indigo-200/60 bg-white/90 p-2.5 dark:border-indigo-900/40 dark:bg-zinc-900/80"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-zinc-100">
                          {s.icon}
                          <span>{s.t}</span>
                        </div>
                        <p className="mt-1 text-[11px] leading-snug text-zinc-600 dark:text-zinc-400">
                          {s.d}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'rule': {
        const { rule, index } = currentSlide;
        const isMastered = Boolean(masteredMap[`m${mod.id}_r${index}`]);
        return (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-teal-800 dark:bg-teal-950/70 dark:text-teal-300">
                    {languageMode === 'da_only'
                      ? `Regel ${index + 1} af ${mod.cheatSheet.length}`
                      : `${pick('Правило', 'Правило')} ${index + 1} ${pick('из', 'із')} ${mod.cheatSheet.length}`}
                  </span>
                  {isMastered && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      {pick('Мини-билет сдан', 'Мінібілет складено')}
                    </span>
                  )}
                </div>

                {languageMode === 'both' ? (
                  <div>
                    <h2 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-100">
                      {rule.titleRu}
                    </h2>
                    <div className="mt-1 flex items-center gap-1.5 text-[13px] font-medium text-teal-950/85 dark:text-teal-200/90">
                      <span className="inline-flex shrink-0 items-center rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                        DA
                      </span>
                      <span>{rule.titleDa}</span>
                    </div>
                  </div>
                ) : languageMode === 'spoiler' ? (
                  <BilingualText
                    da={rule.titleDa}
                    ru={rule.titleRu}
                    mode="spoiler"
                    daClassName="text-xl sm:text-2xl font-semibold tracking-tight"
                    ruClassName="text-xs"
                  />
                ) : (
                  <h2 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-100">
                    {rule.titleDa}
                  </h2>
                )}
              </div>

              <SpeakButton
                id={`course_rule_${mod.id}_${index}`}
                text={`${rule.titleDa}. ${rule.bodyDa}`}
                size="md"
              />
            </div>

            <RuleVisualBlock
              rule={rule}
              moduleId={mod.id}
              ruleIndex={index}
              languageMode={languageMode}
              compactVisual
              guidedSteps
              isSlideMastered={isMastered}
              onPracticeSolved={() => markRuleMastered(index)}
            />
          </div>
        );
      }

      case 'visual':
        return (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-100">
              {mod.id === 1
                ? pick('Интерактивная схема авто для Kontrolprøven', 'Інтерактивна схема авто для Kontrolprøven')
                : pick('Все знаки этого урока', 'Усі знаки цього уроку')}
            </h2>

            {mod.id === 1 && (
              <CarTechnicalSVG initialTab="motorrum" languageMode={languageMode} />
            )}

            {mod.id !== 1 && moduleSigns.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {moduleSigns.map((sign) => (
                  <div
                    key={sign.id}
                    className="flex flex-col items-center rounded-2xl border border-zinc-200/70 bg-zinc-50/70 p-3 text-center dark:border-zinc-800 dark:bg-zinc-950/50"
                  >
                    <div className="mb-1 self-end">
                      <SpeakButton id={`theory_sign_${sign.id}`} text={sign.da} />
                    </div>
                    <DanishRoadSignSVG
                      code={sign.signCode!}
                      subPlaque={sign.subPlaque}
                      size={68}
                    />
                    <div className="mt-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {sign.da}
                    </div>
                    {languageMode !== 'da_only' && (
                      <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                        {sign.ru}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );

      case 'algorithms':
        return (
          <div className="space-y-5">
            <h2 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-100">
              {pick('Пошаговый алгоритм на дороге и экзамене', 'Покроковий алгоритм на дорозі та іспиті')}
            </h2>
            <div className="grid gap-3 md:grid-cols-3">
              {mod.algorithms?.map((alg) => (
                <div
                  key={alg.step}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-zinc-200/70 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
                        {alg.step}
                      </span>
                      <SpeakButton id={`course_alg_${mod.id}_${alg.step}`} text={alg.da} />
                    </div>
                    <div>
                      {languageMode === 'both' ? (
                        <>
                          <div className="text-[15px] font-medium leading-6 text-zinc-900 dark:text-zinc-100">
                            {alg.ru}
                          </div>
                          <div className="mt-1.5 flex items-start gap-1.5 text-[13px] leading-snug text-teal-950/85 dark:text-teal-200/90">
                            <span className="mt-0.5 inline-flex shrink-0 items-center rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                              DA
                            </span>
                            <span>{alg.da}</span>
                          </div>
                        </>
                      ) : (
                        <BilingualText
                          da={alg.da}
                          ru={alg.ru}
                          mode={languageMode}
                          daClassName="text-[15px] leading-6"
                          ruClassName="text-xs"
                        />
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      case 'summary': {
        const trapTickets = modQuestions.filter((q) => /_3\d_a$/.test(q.id));
        const keyRules = (trapTickets.length >= 4 ? trapTickets.slice(-5) : modQuestions.slice(-5));
        return (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-teal-600 dark:text-teal-400">
                <Sparkles className="h-5 w-5" />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  {pick('Шпаргалка перед тестом урока', 'Шпаргалка перед тестом уроку')}
                </span>
              </div>
              <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800 dark:bg-teal-950/70 dark:text-teal-300">
                {pick(
                  `Закреплено мини-билетами: ${masteredCount} из ${mod.cheatSheet.length}`,
                  `Закріплено мінібілетами: ${masteredCount} із ${mod.cheatSheet.length}`
                )}
              </span>
            </div>

            <h2 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-100">
              {pick('Главное за 30 секунд (нажмите на любой блок, чтобы повторить)', 'Головне за 30 секунд (натисніть на будь-який блок, щоб повторити)')}
            </h2>

            <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
              <div className="space-y-2.5">
                {mod.cheatSheet.map((r, idx) => {
                  const done = Boolean(masteredMap[`m${mod.id}_r${idx}`]);
                  return (
                    <div
                      key={idx}
                      className="rounded-2xl border border-zinc-200/80 bg-zinc-50/60 p-3.5 transition-colors hover:border-teal-300 dark:border-zinc-800 dark:bg-zinc-950/40"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => goToSlide(idx + 1)}
                          className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                        >
                          <CheckCircle2
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              done
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-zinc-400 dark:text-zinc-600'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                              {languageMode === 'da_only' ? r.titleDa : r.titleRu}
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                              {languageMode === 'da_only' ? r.bodyDa : r.bodyRu}
                            </p>
                          </div>
                        </button>
                        <SpeakButton id={`sum_r_${mod.id}_${idx}`} text={`${r.titleDa}. ${r.bodyDa}`} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {keyRules.length > 0 && (
                <div className="space-y-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/45 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>
                      {pick(
                        '5 главных ловушек dtp.fstyr.dk по этому уроку',
                        '5 головних пасток dtp.fstyr.dk за цим уроком'
                      )}
                    </span>
                  </div>
                  {keyRules.map((q) => (
                    <div
                      key={q.id}
                      className="flex items-start justify-between gap-2 rounded-xl border border-amber-200/70 bg-white px-3.5 py-2.5 text-xs leading-relaxed sm:text-sm dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      <TheoryBilingual
                        ru={q.keyRuleRu}
                        da={q.keyRuleDa}
                        mode={languageMode}
                        compact
                      />
                      <SpeakButton id={`sum_q_${q.id}`} text={q.keyRuleDa} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      }
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Slide Card */}
      <div
        key={`${mod.id}_${slideIndex}`}
        className="nordic-card p-6 sm:p-8 motion-safe:animate-slide-step"
      >
        <div className="mb-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              {pick('Шаг', 'Крок')} {slideIndex + 1} {pick('из', 'із')} {slides.length} ·{' '}
              {pick('Маршрут урока', 'Маршрут уроку')}
            </span>
            <div className="flex items-center gap-3">
              {masteredCount > 0 && (
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  ✓ {masteredCount}/{mod.cheatSheet.length} {pick('закреплено', 'закріплено')}
                </span>
              )}
              <span className="text-[11px] font-medium text-teal-700 dark:text-teal-400">
                {Math.round(((slideIndex + 1) / slides.length) * 100)}%
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {slides.map((s, idx) => {
              const isRuleMastered =
                s.kind === 'rule' && Boolean(masteredMap[`m${mod.id}_r${s.index}`]);
              const label =
                s.kind === 'cover'
                  ? languageMode === 'da_only'
                    ? 'Oversigt'
                    : pick('Введение', 'Вступ')
                  : s.kind === 'rule'
                    ? `${isRuleMastered ? '✓ ' : `${s.index + 1}. `}${(languageMode === 'da_only' ? s.rule.titleDa : s.rule.titleRu).split(/[:(—]/)[0].trim().slice(0, 20)}`
                    : s.kind === 'visual'
                      ? mod.id === 1
                        ? languageMode === 'da_only'
                          ? 'Bilskema'
                          : pick('Схема авто', 'Схема авто')
                        : languageMode === 'da_only'
                          ? 'Skilte'
                          : pick('Знаки', 'Знаки')
                      : s.kind === 'algorithms'
                        ? languageMode === 'da_only'
                          ? 'Trin'
                          : pick('Алгоритм', 'Алгоритм')
                        : languageMode === 'da_only'
                          ? 'Opsummering'
                          : pick('Итог', 'Підсумок');
              const isCurrent = idx === slideIndex;
              const isVisited = idx < slideIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => goToSlide(idx)}
                  className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                    isCurrent
                      ? 'border-teal-600 bg-teal-600 text-white shadow-sm dark:border-teal-500 dark:bg-teal-500'
                      : isRuleMastered
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : isVisited
                          ? 'border-teal-200/80 bg-teal-50/70 text-teal-800 hover:bg-teal-100 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-300'
                          : 'border-zinc-200/80 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {renderSlideBody()}
      </div>

      {/* Navigation bar */}
      <div className="flex items-center gap-3">
        {!isFirst && (
          <button
            type="button"
            onClick={() => goToSlide(slideIndex - 1)}
            className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{pick('Назад', 'Назад')}</span>
          </button>
        )}

        {!isLast ? (
          <button
            type="button"
            onClick={() => goToSlide(slideIndex + 1)}
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-teal-600 px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-500"
          >
            <span>{pick('Следующий слайд', 'Наступний слайд')}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              clearTheorySlideIndex(moduleId);
              onComplete();
            }}
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-teal-600 px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-500"
          >
            <span>{nextButtonLabel}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
};
