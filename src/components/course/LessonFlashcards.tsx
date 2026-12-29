import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, RotateCw, XCircle } from 'lucide-react';
import { DICTIONARY_ENTRIES } from '../../data/signsAndGlossary';
import { useUiLang } from '../../i18n/UiLangContext';
import {
  clearFlashcardsDraft,
  loadFlashcardsDraft,
  saveFlashcardsDraft,
} from '../../services/sessionPersistence';
import { DictionaryEntry, LanguageMode } from '../../types';
import { SpeakButton } from '../common/SpeakButton';
import { TheoryBilingual } from '../common/TheoryBilingual';
import { DictionaryVisualThumbnail } from '../visuals/DictionaryVisualThumbnail';

interface LessonFlashcardsProps {
  moduleId: number;
  entryIds: string[];
  languageMode: LanguageMode;
  persistDraft?: boolean;
  headerTitle?: string;
  onAnswer: (entryId: string, passed: boolean) => void;
  onComplete: () => void;
}

export const LessonFlashcards: React.FC<LessonFlashcardsProps> = ({
  moduleId,
  entryIds,
  languageMode,
  persistDraft = true,
  headerTitle,
  onAnswer,
  onComplete,
}) => {
  const { getEntry, pick } = useUiLang();
  const initialState = useMemo(() => {
    const map = new Map<string, DictionaryEntry>();
    for (const d of DICTIONARY_ENTRIES) {
      map.set(d.id, d);
    }
    const baseCards = entryIds
      .map((id) => map.get(id))
      .filter((entry): entry is DictionaryEntry => Boolean(entry));

    if (persistDraft) {
      const draft = loadFlashcardsDraft(moduleId, entryIds);
      if (draft) {
        const restoredQueue = draft.queueIds
          .map((id) => map.get(id))
          .filter((entry): entry is DictionaryEntry => Boolean(entry));
        if (restoredQueue.length > 0 && draft.index < restoredQueue.length) {
          return {
            queue: restoredQueue,
            retriedIds: draft.retriedIds,
            index: draft.index,
          };
        }
      }
    }

    return {
      queue: baseCards,
      retriedIds: {} as Record<string, boolean>,
      index: 0,
    };
  }, [moduleId, entryIds, persistDraft]);

  const [queue, setQueue] = useState<DictionaryEntry[]>(initialState.queue);
  const [retriedIds, setRetriedIds] = useState<Record<string, boolean>>(initialState.retriedIds);
  const [index, setIndex] = useState(initialState.index);
  const [flipped, setFlipped] = useState(false);
  const [guess, setGuess] = useState<string | null>(null);

  const recallOptions = useMemo(() => {
    const cur = queue[index];
    if (!cur) return [] as DictionaryEntry[];
    const pool = DICTIONARY_ENTRIES.filter((d) => d.id !== cur.id && d.ru !== cur.ru);
    const seed = cur.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    const picks: DictionaryEntry[] = [];
    for (let i = 0; i < pool.length && picks.length < 2; i += 1) {
      const cand = pool[(seed * 7 + i * 13) % pool.length];
      if (!picks.some((p) => p.id === cand.id)) picks.push(cand);
    }
    return [cur, ...picks].sort(
      (a, b) => ((seed + a.id.length * 3) % 5) - ((seed + b.id.length * 3) % 5)
    );
  }, [queue, index]);

  useEffect(() => {
    if (!persistDraft || queue.length === 0) return;
    saveFlashcardsDraft({
      moduleId,
      queueIds: queue.map((c) => c.id),
      retriedIds,
      index,
    });
  }, [persistDraft, moduleId, queue, retriedIds, index]);

  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      keyHandlerRef.current(e);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (queue.length === 0) {
    keyHandlerRef.current = () => {};
    return null;
  }

  const card = getEntry(queue[index].id) ?? queue[index];

  const handleGrade = (known: boolean) => {
    onAnswer(card.id, known);

    let nextQueue = queue;
    if (!known && !retriedIds[card.id]) {
      setRetriedIds((prev) => ({ ...prev, [card.id]: true }));
      nextQueue = [...queue, card];
      setQueue(nextQueue);
    }

    if (index + 1 < nextQueue.length) {
      setFlipped(false);
      setGuess(null);
      setIndex((i) => i + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      if (persistDraft) {
        clearFlashcardsDraft();
      }
      onComplete();
    }
  };

  keyHandlerRef.current = (e: KeyboardEvent) => {
    if (!flipped && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault();
      setFlipped(true);
    } else if (flipped && (e.key === '1' || e.key === 'ArrowLeft')) {
      e.preventDefault();
      handleGrade(false);
    } else if (flipped && (e.key === '2' || e.key === 'ArrowRight')) {
      e.preventDefault();
      handleGrade(true);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
          <span>{headerTitle ?? pick('Карточки урока', 'Картки уроку')}</span>
          <span className="font-semibold tabular-nums text-zinc-700 dark:text-zinc-300">
            {index + 1} {pick('из', 'із')} {queue.length}
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
          <div
            className="h-full rounded-full bg-teal-600 transition-all duration-300 dark:bg-teal-400"
            style={{ width: `${((index + (flipped ? 0.5 : 0)) / queue.length) * 100}%` }}
          />
        </div>
      </div>

      {/* 3D Flip Card */}
      <div className="perspective-1000">
        <div
          role="button"
          tabIndex={0}
          onClick={() => setFlipped((f) => !f)}
          onKeyDown={(e) => {
            if (e.key === ' ' || e.key === 'Enter') {
              e.preventDefault();
              setFlipped((f) => !f);
            }
          }}
          className={`relative grid w-full cursor-pointer rounded-2xl preserve-3d motion-safe:transition-transform motion-safe:duration-300 ${
            flipped ? 'rotate-y-180' : ''
          }`}
        >
          {/* Front face */}
          <div className="nordic-card col-start-1 row-start-1 flex min-h-[290px] flex-col justify-between p-6 sm:p-8 backface-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-400">
                {card.category === 'sign'
                  ? pick('Дорожный знак', 'Дорожній знак')
                  : card.category === 'kontrol'
                    ? pick('Технический опрос', 'Технічне опитування')
                    : pick('Термин ПДД', 'Термін ПДР')}
              </span>
              <SpeakButton id={`fc_front_${card.id}`} text={card.da} size="md" />
            </div>

            <div className="my-auto flex flex-col items-center py-4 text-center">
              <DictionaryVisualThumbnail entry={card} size="lg" />
              <div className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-100">
                {card.da}
              </div>
              {languageMode === 'both' && (
                <div className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">{card.ru}</div>
              )}
            </div>

            <div className="flex items-center justify-center gap-1.5 text-xs text-zinc-400">
              <RotateCw className="h-3.5 w-3.5" />
              <span>{pick('Сначала выберите перевод ниже (активное вспоминание), затем переверните карточку', 'Спочатку оберіть переклад нижче (активне згадування), потім переверніть картку')}</span>
            </div>
            {languageMode !== 'da_only' && (
              <div
                className="mt-3 grid gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                {recallOptions.map((opt) => {
                  const chosen = guess === opt.id;
                  const isRight = opt.id === card.id;
                  let cls =
                    'border-zinc-200 bg-white text-zinc-800 hover:border-teal-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100';
                  if (guess) {
                    if (isRight) cls = 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200';
                    else if (chosen) cls = 'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-200';
                    else cls = 'border-zinc-200 bg-zinc-50 text-zinc-400 dark:border-zinc-800 dark:bg-zinc-950';
                  }
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(guess)}
                      onClick={() => setGuess(opt.id)}
                      className={`rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors ${cls}`}
                    >
                      {opt.ru}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Back face */}
          <div className="nordic-card col-start-1 row-start-1 flex min-h-[290px] flex-col justify-between p-6 sm:p-8 backface-hidden rotate-y-180">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                {pick('Объяснение', 'Пояснення')}
              </span>
              <SpeakButton
                id={`fc_back_${card.id}`}
                text={`${card.da}. ${card.detailsDa}`}
                size="md"
              />
            </div>

            <div className="my-auto space-y-3 py-3">
              <div className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {languageMode !== 'da_only' ? card.ru : card.da}
              </div>
              <TheoryBilingual
                ru={card.detailsRu}
                da={card.detailsDa}
                mode={languageMode}
                ruClassName="text-[15px] leading-7 text-zinc-700 dark:text-zinc-300"
              />
            </div>

            <div className="text-center text-xs text-zinc-400">
              {pick('Оцените, насколько уверенно вы это знаете', 'Оцініть, наскільки впевнено ви це знаєте')}
            </div>
          </div>
        </div>
      </div>

      {/* Action buttons */}
      <div className="sticky bottom-0 z-10 -mx-4 border-t border-zinc-200/70 bg-zinc-50/90 px-4 py-3 backdrop-blur-md pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none dark:border-zinc-800/80 dark:bg-zinc-950/90">
        {!flipped ? (
          <button
            type="button"
            onClick={() => setFlipped(true)}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-6 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            <RotateCw className="h-4 w-4" />
            <span>{pick('Показать ответ', 'Показати відповідь')}</span>
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleGrade(false)}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              <XCircle className="h-4 w-4" />
              <span>{pick('Не знаю', 'Не знаю')}</span>
            </button>
            <button
              type="button"
              onClick={() => handleGrade(true)}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-500"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{pick('Знаю', 'Знаю')}</span>
            </button>
          </div>
        )}
        <p className="mt-2.5 text-center text-[11px] text-zinc-400 dark:text-zinc-500">
          {!flipped
            ? pick('Клавиатура: Пробел / Enter — перевернуть карточку', 'Клавіатура: Пробіл / Enter — перевернути картку')
            : pick('Клавиатура: 1 / ← — Не знаю · 2 / → — Знаю', 'Клавіатура: 1 / ← — Не знаю · 2 / → — Знаю')}
        </p>
      </div>
    </div>
  );
};
