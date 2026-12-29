import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Flame,
  LayoutGrid,
  Play,
  RotateCcw,
  Scale,
  ShieldAlert,
  Shuffle,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import { QUESTIONS_BANK } from '../../data/questionsBank';
import { useUiLang } from '../../i18n/UiLangContext';
import { danishSpeech } from '../../services/speech';
import {
  clearRecentExamIds,
  COURSE_EXAM_DRAFT_KEY,
  EXAM_DRAFT_KEY,
  loadRecentExamIds,
  recordRecentExamIds,
} from '../../services/sessionPersistence';
import {
  buildExamQuestions,
  buildHardcoreExamQuestions,
  buildRealisticRandomExam,
} from '../../services/srsEngine';
import { ExamAttemptSummary, LanguageMode, SRSRecord, TeoriQuestion } from '../../types';
import { BilingualText } from '../common/BilingualText';
import { SpeakButton } from '../common/SpeakButton';
import { TheoryBilingual } from '../common/TheoryBilingual';
import { CarTechnicalSVG } from '../visuals/CarTechnicalSVG';
import { DanishRoadSignSVG, PSkiveSVG } from '../visuals/DanishRoadSignSVG';
import { TrafficSceneSVG } from '../visuals/TrafficSceneSVG';

interface ExamSimulatorViewProps {
  languageMode: LanguageMode;
  examHistory: ExamAttemptSummary[];
  srsMap?: Record<string, SRSRecord>;
  autoStart?: boolean;
  onBackToCourse?: () => void;
  onFinishExam: (
    summary: ExamAttemptSummary,
    results: Array<{ questionId: string; passed: boolean }>
  ) => void;
  onTrainFailedQuestions: (questions: TeoriQuestion[]) => void;
}

type ExamIntensity = 'realistic_random' | 'standard' | 'hardcore';
type ExamAnswerFormat = 'checkbox' | 'janej';

const EXAM_CONFIG: Record<ExamIntensity, { durationSec: number; passThreshold: number }> = {
  realistic_random: { durationSec: 25 * 60, passThreshold: 20 },
  standard: { durationSec: 25 * 60, passThreshold: 20 },
  hardcore: { durationSec: 20 * 60, passThreshold: 22 },
};

interface ExamDraft {
  questionIds: string[];
  answers: Record<string, boolean | undefined>;
  flaggedIds?: Record<string, boolean>;
  currentIndex: number;
  secondsLeft: number;
  officialMode: boolean;
  examIntensity?: ExamIntensity;
  answerFormat?: ExamAnswerFormat;
  savedAt: number;
}

function isTicketAnswered(
  q: TeoriQuestion,
  ans: Record<string, boolean | undefined>,
  fmt: ExamAnswerFormat
): boolean {
  if (fmt === 'checkbox') {
    return q.subQuestions.some((sq) => ans[sq.id] === true);
  }
  return q.subQuestions.every((sq) => ans[sq.id] !== undefined);
}

function isSubCorrect(
  sq: TeoriQuestion['subQuestions'][number],
  ans: Record<string, boolean | undefined>,
  fmt: ExamAnswerFormat
): boolean {
  if (fmt === 'checkbox') {
    return Boolean(ans[sq.id]) === sq.correctAnswer;
  }
  return ans[sq.id] === sq.correctAnswer;
}

function isTicketPassed(
  q: TeoriQuestion,
  ans: Record<string, boolean | undefined>,
  fmt: ExamAnswerFormat
): boolean {
  if (fmt === 'checkbox' && !isTicketAnswered(q, ans, 'checkbox')) {
    return false;
  }
  return q.subQuestions.every((sq) => isSubCorrect(sq, ans, fmt));
}

function buildFullTicketSequence(q: TeoriQuestion): string[] {
  return [q.situationDa, ...q.subQuestions.map((s, i) => `${i + 1}. ${s.da}`)];
}

function loadExamDraft(draftKey: string): { draft: ExamDraft; questions: TeoriQuestion[] } | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(draftKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ExamDraft;
    if (!Array.isArray(parsed.questionIds) || parsed.questionIds.length === 0) return null;
    const byId = new Map(QUESTIONS_BANK.map((q) => [q.id, q]));
    const questions = parsed.questionIds
      .map((id) => byId.get(id))
      .filter((q): q is TeoriQuestion => Boolean(q));
    if (questions.length !== parsed.questionIds.length || parsed.secondsLeft <= 0) return null;
    return { draft: parsed, questions };
  } catch {
    return null;
  }
}

function clearExamDraft(draftKey: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(draftKey);
  } catch {
    // ignore storage errors
  }
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const ExamSimulatorView: React.FC<ExamSimulatorViewProps> = ({
  languageMode,
  examHistory,
  srsMap,
  autoStart = false,
  onBackToCourse,
  onFinishExam,
  onTrainFailedQuestions,
}) => {
  const { uiLang, pick, modules, questions, getQuestion } = useUiLang();
  const draftKey = autoStart ? COURSE_EXAM_DRAFT_KEY : EXAM_DRAFT_KEY;
  const [initialAutoDraft] = useState<{
    draft: ExamDraft;
    questions: TeoriQuestion[];
  } | null>(() => (autoStart ? loadExamDraft(draftKey) : null));
  const [phase, setPhase] = useState<'intro' | 'active' | 'review'>(() =>
    autoStart ? 'active' : 'intro'
  );
  const [officialMode, setOfficialMode] = useState(() =>
    Boolean(initialAutoDraft?.draft.officialMode)
  );
  const [examIntensity, setExamIntensity] = useState<ExamIntensity>(
    () => initialAutoDraft?.draft.examIntensity ?? (autoStart ? 'standard' : 'realistic_random')
  );
  const [answerFormat, setAnswerFormat] = useState<ExamAnswerFormat>(
    () => initialAutoDraft?.draft.answerFormat ?? 'checkbox'
  );
  const [showOverviewGrid, setShowOverviewGrid] = useState(false);
  const [recentPoolIds, setRecentPoolIds] = useState<string[]>(() => loadRecentExamIds());
  const activeConfig = EXAM_CONFIG[examIntensity];
  const [examQuestions, setExamQuestions] = useState<TeoriQuestion[]>(() =>
    autoStart
      ? initialAutoDraft?.questions ?? buildExamQuestions(QUESTIONS_BANK, 25, srsMap)
      : []
  );
  const [currentIndex, setCurrentIndex] = useState(() =>
    initialAutoDraft
      ? Math.min(Math.max(0, initialAutoDraft.draft.currentIndex ?? 0), initialAutoDraft.questions.length - 1)
      : 0
  );
  const [answers, setAnswers] = useState<Record<string, boolean | undefined>>(
    () => initialAutoDraft?.draft.answers ?? {}
  );
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>(
    () => initialAutoDraft?.draft.flaggedIds ?? {}
  );
  const [secondsLeft, setSecondsLeft] = useState(() =>
    initialAutoDraft ? Math.max(1, initialAutoDraft.draft.secondsLeft) : EXAM_CONFIG.standard.durationSec
  );
  const [lastSummary, setLastSummary] = useState<ExamAttemptSummary | null>(null);
  const [expandedReviewId, setExpandedReviewId] = useState<string | null>(null);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'failed'>('all');
  const [confirmIncomplete, setConfirmIncomplete] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<{
    draft: ExamDraft;
    questions: TeoriQuestion[];
  } | null>(() => (autoStart ? null : loadExamDraft(draftKey)));

  const answersRef = useRef(answers);
  answersRef.current = answers;

  const examQuestionsRef = useRef(examQuestions);
  examQuestionsRef.current = examQuestions;

  const toggleFlag = useCallback((qId: string) => {
    setFlaggedIds((prev) => ({ ...prev, [qId]: !prev[qId] }));
  }, []);

  const finalizeExam = useCallback(
    (
      questionsList: TeoriQuestion[],
      currentAnswers: Record<string, boolean | undefined>,
      remainingSec: number
    ) => {
      clearExamDraft(draftKey);
      setPendingDraft(null);
      setShowOverviewGrid(false);
      const results = questionsList.map((q) => {
        const passed = isTicketPassed(q, currentAnswers, answerFormat);
        return { questionId: q.id, passed };
      });

      const score = results.filter((r) => r.passed).length;
      const summary: ExamAttemptSummary = {
        id: `exam_${Date.now()}`,
        date: Date.now(),
        score,
        total: questionsList.length,
        passed: score >= activeConfig.passThreshold,
        durationSeconds: activeConfig.durationSec - remainingSec,
      };

      setLastSummary(summary);
      setPhase('review');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      onFinishExam(summary, results);
    },
    [onFinishExam, activeConfig, draftKey, answerFormat]
  );

  useEffect(() => {
    if (phase !== 'active') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase === 'active' && secondsLeft === 0) {
      finalizeExam(examQuestionsRef.current, answersRef.current, 0);
    }
  }, [phase, secondsLeft, finalizeExam]);

  useEffect(() => {
    if (phase !== 'active' || examQuestions.length === 0) return;
    try {
      if (typeof localStorage === 'undefined') return;
      const payload: ExamDraft = {
        questionIds: examQuestions.map((q) => q.id),
        answers,
        flaggedIds,
        currentIndex,
        secondsLeft,
        officialMode,
        examIntensity,
        answerFormat,
        savedAt: Date.now(),
      };
      localStorage.setItem(draftKey, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [
    draftKey,
    phase,
    examQuestions,
    answers,
    flaggedIds,
    currentIndex,
    secondsLeft,
    officialMode,
    examIntensity,
    answerFormat,
  ]);

  useEffect(() => {
    if (phase !== 'active' || !officialMode) return;
    const q = examQuestions[currentIndex];
    if (!q) return;
    danishSpeech.stop();
    danishSpeech.speakSequence(buildFullTicketSequence(q), `exam_auto_${q.id}`);
    return () => {
      danishSpeech.stop();
    };
  }, [phase, officialMode, currentIndex, examQuestions]);

  useEffect(() => {
    if (phase !== 'active') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const currentQ = examQuestionsRef.current[currentIndex];
      const lowerKey = e.key.toLowerCase();

      if (answerFormat === 'checkbox' && currentQ) {
        if (['1', '2', '3', '4'].includes(e.key)) {
          const optIdx = Number(e.key) - 1;
          const targetSq = currentQ.subQuestions[optIdx];
          if (targetSq) {
            e.preventDefault();
            setAnswers((prev) => ({
              ...prev,
              [targetSq.id]: !prev[targetSq.id],
            }));
          }
          return;
        }
      } else {
        if ((e.key === '1' || lowerKey === 'j') && currentQ) {
          const subIdx = currentQ.subQuestions.findIndex(
            (sq) => answersRef.current[sq.id] === undefined
          );
          if (subIdx !== -1) {
            e.preventDefault();
            const targetSq = currentQ.subQuestions[subIdx];
            setAnswers((prev) => ({ ...prev, [targetSq.id]: true }));
          }
          return;
        }

        if ((e.key === '2' || lowerKey === 'n') && currentQ) {
          const subIdx = currentQ.subQuestions.findIndex(
            (sq) => answersRef.current[sq.id] === undefined
          );
          if (subIdx !== -1) {
            e.preventDefault();
            const targetSq = currentQ.subQuestions[subIdx];
            setAnswers((prev) => ({ ...prev, [targetSq.id]: false }));
          }
          return;
        }
      }

      if (e.key === 'Enter' && tag !== 'BUTTON' && currentQ) {
        const allAnswered = isTicketAnswered(currentQ, answersRef.current, answerFormat);
        if (allAnswered && currentIndex + 1 < examQuestions.length) {
          e.preventDefault();
          goToQuestion(currentIndex + 1);
        }
        return;
      }

      if (e.key === 'ArrowRight' && currentIndex + 1 < examQuestions.length) {
        e.preventDefault();
        goToQuestion(currentIndex + 1);
      } else if (e.key === 'ArrowLeft' && currentIndex > 0) {
        e.preventDefault();
        goToQuestion(currentIndex - 1);
      } else if (lowerKey === 'f' && currentQ) {
        e.preventDefault();
        toggleFlag(currentQ.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, answerFormat, currentIndex, examQuestions.length, toggleFlag]);

  const goToQuestion = (nextIndex: number) => {
    setCurrentIndex(nextIndex);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderVisualForQuestion = (q: TeoriQuestion) => {
    const { visual } = q;
    if (visual.type === 'sign' && visual.signCode) {
      return (
        <div className="flex flex-wrap items-center justify-center gap-6 rounded-xl border border-zinc-200 bg-zinc-50 py-5 dark:border-zinc-800 dark:bg-zinc-950/60">
          <DanishRoadSignSVG code={visual.signCode} subPlaque={visual.subPlaque} size={128} />
          {visual.signCode === 'E33' && <PSkiveSVG size={110} />}
        </div>
      );
    }
    if (visual.type === 'technical') {
      return (
        <div className="space-y-3">
          {visual.imageSrc && visual.technicalTab !== 'motorrum' && (
            <div className="overflow-hidden rounded-xl border border-zinc-200/80 bg-zinc-900 dark:border-zinc-800">
              <img
                src={visual.imageSrc}
                alt={q.situationRu}
                loading="lazy"
                className="aspect-[16/9] w-full object-cover object-center"
              />
            </div>
          )}
          <CarTechnicalSVG
            key={q.id}
            initialTab={visual.technicalTab ?? 'motorrum'}
            activeHotspot={visual.technicalHotspot}
            languageMode={languageMode}
            compact
            lockedTab
          />
        </div>
      );
    }
    return (
      <TrafficSceneSVG
        presetId={visual.presetId}
        imageSrc={visual.imageSrc}
        signCode={visual.signCode}
        subPlaque={visual.subPlaque}
        maneuverBadge={phase !== 'active' ? visual.maneuverBadge : undefined}
        hideHints={phase === 'active'}
      />
    );
  };

  const startExam = () => {
    clearExamDraft(draftKey);
    setPendingDraft(null);
    const cfg = EXAM_CONFIG[examIntensity];
    let selected: TeoriQuestion[];
    if (examIntensity === 'realistic_random') {
      const currentRecent = loadRecentExamIds();
      selected = buildRealisticRandomExam(questions, 25, new Set(currentRecent), 4);
      const updatedRecent = recordRecentExamIds(
        selected.map((q) => q.id),
        questions.length
      );
      setRecentPoolIds(updatedRecent);
    } else if (examIntensity === 'hardcore') {
      selected = buildHardcoreExamQuestions(questions, 25, srsMap);
    } else {
      selected = buildExamQuestions(questions, 25, srsMap);
    }
    setExamQuestions(selected);
    setCurrentIndex(0);
    setAnswers({});
    setFlaggedIds({});
    setSecondsLeft(cfg.durationSec);
    setLastSummary(null);
    setExpandedReviewId(null);
    setReviewFilter('all');
    setConfirmIncomplete(false);
    setShowOverviewGrid(false);
    setPhase('active');
  };

  const resumeExamDraft = () => {
    if (!pendingDraft) return;
    const { draft, questions } = pendingDraft;
    setOfficialMode(Boolean(draft.officialMode));
    setExamIntensity(draft.examIntensity ?? 'standard');
    setAnswerFormat(draft.answerFormat ?? 'checkbox');
    setExamQuestions(questions);
    setAnswers(draft.answers ?? {});
    setFlaggedIds(draft.flaggedIds ?? {});
    setCurrentIndex(Math.min(Math.max(0, draft.currentIndex ?? 0), questions.length - 1));
    setSecondsLeft(Math.max(1, draft.secondsLeft));
    setLastSummary(null);
    setExpandedReviewId(null);
    setReviewFilter('all');
    setConfirmIncomplete(false);
    setShowOverviewGrid(false);
    setPendingDraft(null);
    setPhase('active');
  };

  const discardExamDraft = () => {
    clearExamDraft(draftKey);
    setPendingDraft(null);
  };

  if (phase === 'intro') {
    const draftFmt = pendingDraft?.draft.answerFormat ?? 'checkbox';
    const draftAnswered = pendingDraft
      ? pendingDraft.questions.filter((q) =>
          isTicketAnswered(q, pendingDraft.draft.answers, draftFmt)
        ).length
      : 0;

    return (
      <div className="mx-auto max-w-4xl space-y-5 animate-fade-in">
        <div className="nordic-card p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                {pick('Симулятор реального экзамена (Teoriprøven)', 'Симулятор реального іспиту (Teoriprøven)')}
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {pick(
                  `Официальный формат Færdselsstyrelsen • Kategori B (${questions.length} билетов в базе)`,
                  `Офіційний формат Færdselsstyrelsen • Kategori B (${questions.length} білетів у базі)`
                )}
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setExamIntensity('realistic_random')}
              className={`rounded-2xl border p-3.5 text-left transition-all ${
                examIntensity === 'realistic_random'
                  ? 'border-teal-600 bg-teal-50/75 ring-1 ring-teal-600 dark:border-teal-400 dark:bg-teal-950/35 dark:ring-teal-400'
                  : 'border-zinc-200 bg-zinc-50/70 hover:bg-zinc-100/70 dark:border-zinc-800 dark:bg-zinc-950/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-teal-800 dark:text-teal-300">
                  <Shuffle className="h-3.5 w-3.5" />
                  {pick('Реальный рандом', 'Реальний рандом')}
                </span>
                <span className="rounded-md bg-teal-100 px-1.5 py-0.5 text-[10px] font-bold text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                  25:00 · ≥ 20/25
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                {pick(
                  'Каждый раз новый набор 25 билетов без повторов по весам Færdselsstyrelsen (5× Vigepligt, 4× Знаки, 4+ §-закона).',
                  'Щоразу новий набір 25 білетів без повторів за вагами Færdselsstyrelsen (5× Vigepligt, 4× Знаки, 4+ §-закони).'
                )}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setExamIntensity('standard')}
              className={`rounded-2xl border p-3.5 text-left transition-all ${
                examIntensity === 'standard'
                  ? 'border-zinc-900 bg-zinc-900/5 ring-1 ring-zinc-900 dark:border-zinc-100 dark:bg-zinc-100/10 dark:ring-zinc-100'
                  : 'border-zinc-200 bg-zinc-50/70 hover:bg-zinc-100/70 dark:border-zinc-800 dark:bg-zinc-950/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                  {pick('Умный (по ошибкам)', 'Розумний (за помилками)')}
                </span>
                <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  25:00 · ≥ 20/25
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                {pick(
                  'Ровный охват всех 8 модулей с приоритетом на ваши ошибки Box 1 и новые билеты Box 0.',
                  'Рівне охоплення всіх 8 модулів із пріоритетом на ваші помилки Box 1 та нові білети Box 0.'
                )}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setExamIntensity('hardcore')}
              className={`rounded-2xl border p-3.5 text-left transition-all ${
                examIntensity === 'hardcore'
                  ? 'border-rose-500 bg-rose-50/80 ring-1 ring-rose-500 dark:border-rose-500 dark:bg-rose-950/35'
                  : 'border-zinc-200 bg-zinc-50/70 hover:bg-zinc-100/70 dark:border-zinc-800 dark:bg-zinc-950/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 dark:text-rose-300">
                  <Flame className="h-3.5 w-3.5" />
                  {pick('Страшный: ловушки', 'Страшний: пастки')}
                </span>
                <span className="rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                  20:00 · ≥ 22/25
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                {pick(
                  'Жёстче реального экзамена: живые ловушки логики fstyr.dk & Drive4you, 4/4 галочки, C11,2, B11 на автобане и ошибки Box 1.',
                  'Жорсткіше за реальний іспит: живі пастки логіки fstyr.dk & Drive4you, 4/4 галочки, C11,2, B11 на автобані та помилки Box 1.'
                )}
              </p>
            </button>
          </div>

          {examIntensity === 'realistic_random' && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200/80 bg-teal-50/50 px-3.5 py-2.5 text-xs dark:border-teal-900/50 dark:bg-teal-950/20">
              <div className="flex items-center gap-2 text-teal-900 dark:text-teal-200">
                <Shuffle className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
                <span>
                  {pick('Свежих билетов без повторов:', 'Свіжих білетів без повторів:')}{' '}
                  <strong>{Math.max(0, questions.length - recentPoolIds.length)} / {questions.length}</strong>{' '}
                  <span className="text-[11px] opacity-80">
                    ({pick('ещё ~', 'ще ~')}
                    {Math.max(1, Math.floor(Math.max(0, questions.length - recentPoolIds.length) / 25))}{' '}
                    {pick('уникальных экзаменов', 'унікальних іспитів')})
                  </span>
                </span>
              </div>
              {recentPoolIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    clearRecentExamIds();
                    setRecentPoolIds([]);
                  }}
                  className="rounded-lg border border-teal-300/80 bg-white px-2.5 py-1 text-[11px] font-semibold text-teal-800 transition-colors hover:bg-teal-50 dark:border-teal-800 dark:bg-zinc-900 dark:text-teal-300"
                >
                  {pick('Сбросить пул', 'Скинути пул')}
                </button>
              )}
            </div>
          )}

          <div className="mt-4 grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3.5 text-center dark:border-zinc-800 dark:bg-zinc-950/60">
              <div className="text-xl font-extrabold text-zinc-900 dark:text-zinc-100">25</div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">{pick('Билетов', 'Білетів')}</div>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3.5 text-center dark:border-zinc-800 dark:bg-zinc-950/60">
              <div className="text-xl font-extrabold text-zinc-900 dark:text-zinc-100">
                {formatTimer(activeConfig.durationSec)}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">{pick('Лимит времени', 'Ліміт часу')}</div>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3.5 text-center dark:border-zinc-800 dark:bg-zinc-950/60">
              <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                ≥ {activeConfig.passThreshold} / 25
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">{pick('Для сдачи', 'Для складання')}</div>
            </div>
          </div>

          {/* Answer Format Selector: Official dtp.fstyr.dk Checkboxes vs Classic Ja/Nej */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
            <div className="text-xs">
              <span className="font-bold text-zinc-900 dark:text-zinc-100">
                {pick('Формат ответов:', 'Формат відповідей:')}
              </span>{' '}
              <span className="text-zinc-500 dark:text-zinc-400">
                {answerFormat === 'checkbox'
                  ? pick(
                      'Чекбоксы 1-в-1 как на dtp.fstyr.dk («Vælg det eller de korrekte svar»)',
                      'Чекбокси 1-в-1 як на dtp.fstyr.dk («Vælg det eller de korrekte svar»)'
                    )
                  : pick('Классические кнопки Ja / Nej на каждую строку', 'Класичні кнопки Ja / Nej на кожен рядок')}
              </span>
            </div>
            <div className="inline-flex rounded-xl border border-zinc-200 bg-white p-0.5 text-xs dark:border-zinc-700 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => setAnswerFormat('checkbox')}
                className={`rounded-lg px-3 py-1 font-bold transition-all ${
                  answerFormat === 'checkbox'
                    ? 'bg-zinc-900 text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-900'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400'
                }`}
              >
                {pick('☑ Чекбоксы fstyr.dk', '☑ Чекбокси fstyr.dk')}
              </button>
              <button
                type="button"
                onClick={() => setAnswerFormat('janej')}
                className={`rounded-lg px-3 py-1 font-bold transition-all ${
                  answerFormat === 'janej'
                    ? 'bg-zinc-900 text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-900'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400'
                }`}
              >
                Ja / Nej
              </button>
            </div>
          </div>

          <div className="mt-4 space-y-2 rounded-2xl border border-amber-200/80 bg-amber-50/60 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            <div className="font-bold">{pick('Строгие правила оценки Færdselsstyrelsen:', 'Суворі правила оцінювання Færdselsstyrelsen:')}</div>
            <ul className="list-disc space-y-1 pl-4">
              <li>
                {answerFormat === 'checkbox'
                  ? pick(
                      'В каждом билете 3–4 варианта: ставьте галочки ТОЛЬКО у верных (верными могут быть 1, 2, 3 или все 4 из 4!).',
                      'У кожному білеті 3–4 варіанти: ставте галочки ЛИШЕ біля правильних (правильними можуть бути 1, 2, 3 або всі 4 з 4!).'
                    )
                  : pick('В каждой ситуации 3–4 вопроса «Ja / Nej».', 'У кожній ситуації 3–4 питання «Ja / Nej».')}
              </li>
              <li>
                {pick(
                  'Лишняя или пропущенная галочка (или пустой билет без ответа) обнуляет весь билет (0 баллов).',
                  'Зайва або пропущена галочка (чи порожній білет без відповіді) анулює весь білет (0 балів).'
                )}
              </li>
              <li>
                {pick(
                  'Как и на цифровом dtp.fstyr.dk, вы можете свободно листать назад («Forrige»), откладывать («Gem til senere») и открывать обзор всех 25 вопросов.',
                  'Як і на цифровому dtp.fstyr.dk, ви можете вільно гортати назад («Forrige»), відкладати («Gem til senere») та відкривати огляд усіх 25 питань.'
                )}
              </li>
              <li>
                {pick('Все билеты с ошибками автоматически отправятся в ', 'Усі білети з помилками автоматично потраплять у ')}
                <strong>Box 1</strong>
                {pick(' для проработки.', ' для опрацювання.')}
              </li>
            </ul>
          </div>

          <button
            type="button"
            onClick={() => setOfficialMode((v) => !v)}
            className={`mt-4 flex w-full items-start justify-between gap-3 rounded-2xl border p-4 text-left transition-all ${
              officialMode
                ? 'border-teal-500 bg-teal-50/70 dark:border-teal-500 dark:bg-teal-950/30'
                : 'border-zinc-200 bg-zinc-50/70 hover:bg-zinc-100/70 dark:border-zinc-800 dark:bg-zinc-950/50'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <Volume2 className={`mt-0.5 h-4 w-4 shrink-0 ${officialMode ? 'text-teal-600 dark:text-teal-400' : 'text-zinc-500'}`} />
              <div>
                <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                  {pick('Зал экзамена Færdselsstyrelsen (Kun DA + автоозвучка)', 'Зал іспиту Færdselsstyrelsen (Kun DA + автоозвучка)')}
                </div>
                <div className="mt-0.5 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {pick(
                    'Во время теста скрывает перевод (чистый датский экран) и автоматически зачитывает билет вслух (Læs højt) — в разборе перевод вернётся.',
                    'Під час тесту приховує переклад (чистий данський екран) і автоматично зачитує білет уголос (Læs højt) — у розборі переклад повернеться.'
                  )}
                </div>
              </div>
            </div>
            <span
              className={`mt-0.5 shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                officialMode
                  ? 'bg-teal-600 text-white'
                  : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
              }`}
            >
              {officialMode ? pick('ВКЛ', 'УВІМК') : pick('ВЫКЛ', 'ВИМК')}
            </span>
          </button>

          {pendingDraft && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50/80 p-3.5 text-xs dark:border-teal-800/70 dark:bg-teal-950/35">
              <div className="text-teal-900 dark:text-teal-200">
                <div className="font-bold">{pick('Найден незавершённый экзамен', 'Знайдено незавершений іспит')}</div>
                <div className="mt-0.5 text-[11px] opacity-85">
                  {pick('Заполнено', 'Заповнено')} {draftAnswered}/{pendingDraft.questions.length} • {pick('Осталось', 'Залишилось')}{' '}
                  {formatTimer(pendingDraft.draft.secondsLeft)}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={discardExamDraft}
                  className="rounded-xl border border-teal-300/80 bg-white px-3 py-1.5 font-semibold text-teal-800 transition-colors hover:bg-teal-50 dark:border-teal-700 dark:bg-zinc-900 dark:text-teal-300"
                >
                  {pick('Сбросить', 'Скинути')}
                </button>
                <button
                  type="button"
                  onClick={resumeExamDraft}
                  className="rounded-xl bg-teal-600 px-3.5 py-1.5 font-bold text-white transition-colors hover:bg-teal-500"
                >
                  {pick('Продолжить', 'Продовжити')} ({draftAnswered}/{pendingDraft.questions.length})
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={startExam}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-zinc-900 py-3.5 text-sm font-bold text-white shadow-md transition-all hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            <Play className="h-4 w-4 fill-current" />
            {pick('Начать новый экзамен (25 вопросов)', 'Почати новий іспит (25 питань)')}
          </button>
        </div>

        {/* History */}
        {examHistory.length > 0 && (
          <div className="nordic-card p-5">
            <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {pick('История попыток', 'Історія спроб')}
            </h2>
            <div className="space-y-2">
              {examHistory.slice(0, 6).map((attempt) => (
                <div
                  key={attempt.id}
                  className="flex items-center justify-between rounded-xl border border-zinc-200/80 px-3.5 py-2 text-xs dark:border-zinc-800"
                >
                  <div className="flex items-center gap-2">
                    {attempt.passed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-500" />
                    )}
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {attempt.passed
                        ? pick('Bestået (Сдал)', 'Bestået (Склав)')
                        : pick('Ikke bestået (Не сдал)', 'Ikke bestået (Не склав)')}
                    </span>
                    <span className="text-zinc-400">
                      • {new Date(attempt.date).toLocaleDateString(uiLang === 'uk' ? 'uk-UA' : 'ru-RU')}
                    </span>
                  </div>
                  <div className="font-bold tabular-nums text-zinc-800 dark:text-zinc-200">
                    {attempt.score} / {attempt.total} ({formatTimer(attempt.durationSeconds)})
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (phase === 'review' && lastSummary) {
    const failedQuestions = examQuestions
      .filter((q) => !isTicketPassed(q, answers, answerFormat))
      .map((q) => getQuestion(q));

    const moduleBreakdown = modules.map((mod) => {
      const qs = examQuestions.filter((q) => q.moduleId === mod.id);
      const passedCount = qs.filter((q) =>
        isTicketPassed(q, answers, answerFormat)
      ).length;
      return { mod, total: qs.length, passedCount };
    }).filter((item) => item.total > 0);

    return (
      <div className="mx-auto max-w-6xl space-y-5 animate-slide-up">
        <div className="nordic-card p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              <div
                className={`flex h-14 w-14 items-center justify-center rounded-2xl ${
                  lastSummary.passed
                    ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400'
                    : 'bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400'
                }`}
              >
                {lastSummary.passed ? (
                  <Award className="h-7 w-7" />
                ) : (
                  <AlertTriangle className="h-7 w-7" />
                )}
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {pick('Результат экзамена', 'Результат іспиту')}{' '}
                  {examIntensity === 'hardcore' ? pick('• Ловушки и сложные билеты', '• Пастки та складні білети') : ''}
                </div>
                <h2 className="text-2xl font-extrabold text-zinc-900 dark:text-zinc-100">
                  {lastSummary.passed
                    ? pick('Bestået! Экзамен сдан', 'Bestået! Іспит складено')
                    : pick('Ikke bestået — Не сдан', 'Ikke bestået — Не складено')}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {pick('Верных билетов:', 'Правильних білетів:')} <strong>{lastSummary.score}</strong> {pick('из', 'із')} {lastSummary.total}{' '}
                  ({pick('минимум', 'мінімум')} {activeConfig.passThreshold}) • {pick('Время:', 'Час:')} {formatTimer(lastSummary.durationSeconds)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {onBackToCourse && (
                <button
                  type="button"
                  onClick={onBackToCourse}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-teal-500"
                >
                  {pick('Вернуться к курсу', 'Повернутися до курсу')}
                </button>
              )}
              {failedQuestions.length > 0 && (
                <button
                  type="button"
                  onClick={() => onTrainFailedQuestions(failedQuestions)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-rose-500"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {pick('Разобрать ошибки', 'Розібрати помилки')} ({failedQuestions.length})
                </button>
              )}
              {!onBackToCourse && (
                <button
                  type="button"
                  onClick={startExam}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300 bg-teal-50 px-4 py-2.5 text-xs font-bold text-teal-800 transition-colors hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  {examIntensity === 'realistic_random'
                    ? pick('Новый случайный экзамен (25)', 'Новий випадковий іспит (25)')
                    : pick('Новый экзамен', 'Новий іспит')}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 8-Module Accuracy Diagnostic */}
        <div className="nordic-card p-5">
          <div className="mb-3 flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              {pick('Разбор точности по темам автошколы (M1–M8)', 'Розбір точності за темами автошколи (M1–M8)')}
            </h3>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {moduleBreakdown.map(({ mod, total, passedCount }) => {
              const ratio = total > 0 ? passedCount / total : 0;
              const barColor =
                ratio === 1
                  ? 'bg-emerald-500'
                  : ratio >= 0.5
                    ? 'bg-amber-500'
                    : 'bg-rose-500';
              return (
                <div
                  key={mod.id}
                  className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-2.5 dark:border-zinc-800 dark:bg-zinc-950/40"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-zinc-800 dark:text-zinc-200">
                      {mod.id}. {mod.titleRu}
                    </span>
                    <span
                      className={`shrink-0 font-bold tabular-nums ${
                        ratio === 1
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : ratio >= 0.5
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {passedCount}/{total}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${Math.round(ratio * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Detailed Breakdown of all 25 questions */}
        <div className="nordic-card p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              {pick('Детальный разбор всех 25 билетов по Færdselsloven', 'Детальний розбір усіх 25 білетів за Færdselsloven')}
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              {failedQuestions.length > 0 && failedQuestions.length < examQuestions.length && (
                <div className="inline-flex rounded-lg border border-zinc-200/80 bg-zinc-100/80 p-0.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
                  <button
                    type="button"
                    onClick={() => setReviewFilter('all')}
                    className={`rounded-md px-2.5 py-0.5 font-semibold transition-all ${
                      reviewFilter === 'all'
                        ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100'
                        : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {pick('Все', 'Усі')} ({examQuestions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewFilter('failed')}
                    className={`rounded-md px-2.5 py-0.5 font-semibold transition-all ${
                      reviewFilter === 'failed'
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'text-rose-600 hover:text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {pick('Только ошибки', 'Лише помилки')} ({failedQuestions.length})
                  </button>
                </div>
              )}
              {failedQuestions.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setExpandedReviewId(
                      expandedReviewId === 'all_failed' ? 'none' : 'all_failed'
                    )
                  }
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                >
                  {expandedReviewId === 'all_failed'
                    ? pick('Свернуть ошибки', 'Згорнути помилки')
                    : `${pick('Раскрыть все ошибки', 'Розгорнути всі помилки')} (${failedQuestions.length})`}
                </button>
              )}
            </div>
          </div>
          <p className="mb-4 text-xs text-zinc-500 dark:text-zinc-400">
            {pick(
              'Все билеты с ошибками автоматически перенесены в Box 1 (Критическая зона). Нажмите на любой билет, чтобы раскрыть подробный разбор.',
              'Усі білети з помилками автоматично перенесені до Box 1 (Критична зона). Натисніть на будь-який білет, щоб розкрити детальний розбір.'
            )}
          </p>

          <div className="space-y-2.5">
            {examQuestions.map((rawQ, idx) => {
              const q = getQuestion(rawQ);
              const passed = isTicketPassed(q, answers, answerFormat);
              if (reviewFilter === 'failed' && passed) return null;
              const isOpen =
                (expandedReviewId === 'all_failed' && !passed) ||
                expandedReviewId === q.id ||
                (!passed &&
                  expandedReviewId === null &&
                  idx ===
                    examQuestions.findIndex(
                      (x) => !isTicketPassed(x, answers, answerFormat)
                    ));

              return (
                <div
                  key={q.id}
                  className={`rounded-2xl border transition-all ${
                    passed
                      ? 'border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900'
                      : 'border-rose-200 bg-rose-50/40 dark:border-rose-900/60 dark:bg-rose-950/20'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedReviewId(isOpen ? 'none' : q.id)}
                    className="flex w-full items-center justify-between gap-3 p-3.5 text-left"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {passed ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0 text-rose-500" />
                      )}
                      <span className="shrink-0 text-xs font-bold text-zinc-400">#{idx + 1}</span>
                      <div className="min-w-0">
                        <span className="block truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100 sm:text-sm">
                          {languageMode === 'da_only' ? q.situationDa : q.situationRu}
                        </span>
                        {languageMode === 'both' && (
                          <span className="block truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                            {q.situationDa}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] font-semibold text-zinc-500">
                      {passed
                        ? pick('+1 балл', '+1 бал')
                        : pick('0 баллов → Box 1', '0 балів → Box 1')}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="border-t border-zinc-200/80 p-4 dark:border-zinc-800">
                      <div className="mb-3">{renderVisualForQuestion(q)}</div>

                      <div className="mb-3 flex items-start justify-between gap-2">
                        <BilingualText
                          da={q.situationDa}
                          ru={q.situationRu}
                          mode={languageMode}
                          revealInExplanation
                          daClassName="text-xs sm:text-sm"
                          ruClassName="text-xs"
                        />
                        <SpeakButton id={`rev_sit_${q.id}`} text={q.situationDa} />
                      </div>

                      <div className="space-y-2">
                        {q.subQuestions.map((sq) => {
                          const ticketWasAnswered = isTicketAnswered(q, answers, answerFormat);
                          const userAns =
                            answerFormat === 'checkbox'
                              ? ticketWasAnswered
                                ? Boolean(answers[sq.id])
                                : undefined
                              : answers[sq.id];
                          const ok = ticketWasAnswered && isSubCorrect(sq, answers, answerFormat);
                          return (
                            <div
                              key={sq.id}
                              className={`rounded-xl border p-3 text-xs ${
                                ok
                                  ? 'border-emerald-200/80 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/25'
                                  : 'border-rose-200 bg-rose-50/70 dark:border-rose-900/60 dark:bg-rose-950/35'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <BilingualText
                                  da={sq.da}
                                  ru={sq.ru}
                                  mode={languageMode}
                                  revealInExplanation
                                  daClassName="font-semibold text-xs"
                                  ruClassName="text-[11px]"
                                />
                                <div className="flex shrink-0 items-center gap-1.5">
                                  <SpeakButton id={`rev_sq_${sq.id}`} text={sq.da} />
                                  <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                                    {answerFormat === 'checkbox'
                                      ? `${pick('Вы', 'Ви')}: ${userAns === undefined ? '—' : userAns ? '☑' : '☐'} • ${pick('Верно', 'Правильно')}: ${sq.correctAnswer ? '☑' : '☐'}`
                                      : `${pick('Ответ', 'Відповідь')}: ${userAns === undefined ? '—' : userAns ? 'Ja' : 'Nej'} • ${pick('Верно', 'Правильно')}: ${sq.correctAnswer ? 'Ja' : 'Nej'}`}
                                  </span>
                                </div>
                              </div>
                              <div className="mt-1.5 flex items-start justify-between gap-2 border-t border-zinc-200/60 pt-1.5 dark:border-zinc-800">
                                <TheoryBilingual
                                  ru={sq.explanationRu}
                                  da={sq.explanationDa}
                                  mode={languageMode === 'da_only' ? 'both' : languageMode}
                                  compact
                                  ruClassName="text-[11px] sm:text-xs font-normal leading-relaxed"
                                />
                                <SpeakButton id={`rev_exp_${sq.id}`} text={sq.explanationDa} />
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                        <Scale className="h-3.5 w-3.5" />
                        <span>{q.lawReference}</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Active exam view
  const question = getQuestion(examQuestions[currentIndex]);
  const activeLangMode: LanguageMode = officialMode ? 'da_only' : languageMode;
  const focusedSubIdx =
    answerFormat === 'janej'
      ? question.subQuestions.findIndex((sq) => answers[sq.id] === undefined)
      : -1;
  const answeredCount = examQuestions.filter((q) =>
    isTicketAnswered(q, answers, answerFormat)
  ).length;
  const flaggedCount = examQuestions.filter((q) => Boolean(flaggedIds[q.id])).length;
  const unansweredCount = examQuestions.length - answeredCount;

  const handleRequestFinish = () => {
    if (unansweredCount > 0 && !confirmIncomplete) {
      setConfirmIncomplete(true);
      return;
    }
    setConfirmIncomplete(false);
    finalizeExam(examQuestions, answers, secondsLeft);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-4 animate-fade-in">
      {/* Top Exam Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white px-4 py-2.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-2">
          <Clock
            className={`h-4 w-4 ${
              secondsLeft < 60
                ? 'text-rose-600 animate-pulse-soft'
                : secondsLeft < 300
                  ? 'text-amber-500'
                  : 'text-zinc-500'
            }`}
          />
          <span
            className={`font-mono text-sm font-bold tabular-nums ${
              secondsLeft < 60
                ? 'text-rose-600'
                : secondsLeft < 300
                  ? 'text-amber-600'
                  : 'text-zinc-900 dark:text-zinc-100'
            }`}
          >
            {formatTimer(secondsLeft)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
          <span>
            {pick('Spørgsmål', 'Spørgsmål')} {currentIndex + 1} / {examQuestions.length} •{' '}
            {pick('Отвечено', 'Відповідано')}: {answeredCount}/{examQuestions.length}
          </span>
          <button
            type="button"
            onClick={() => toggleFlag(question.id)}
            title={pick('Gem til senere — отложить на проверку (клавиша F)', 'Gem til senere — відкласти на перевірку (клавіша F)')}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition-colors ${
              flaggedIds[question.id]
                ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-300'
                : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
            }`}
          >
            <Bookmark className={`h-3 w-3 ${flaggedIds[question.id] ? 'fill-current' : ''}`} />
            {flaggedIds[question.id]
              ? pick('Gemt (Отложен)', 'Gemt (Відкладено)')
              : pick('Gem til senere', 'Gem til senere')}
          </button>
          <button
            type="button"
            onClick={() => setShowOverviewGrid((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition-colors ${
              showOverviewGrid
                ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
            }`}
          >
            <LayoutGrid className="h-3 w-3" />
            <span>{pick('Spørgsmålsoversigt', 'Spørgsmålsoversigt')}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleRequestFinish}
          className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-rose-500"
        >
          <Flag className="h-3.5 w-3.5" />
          {pick('Afslut prøve', 'Afslut prøve')}
        </button>
      </div>

      {showOverviewGrid && (
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm animate-fade-in dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-zinc-900 dark:text-zinc-100">
              {pick('Spørgsmålsoversigt (Обзор всех 25 вопросов)', 'Spørgsmålsoversigt (Огляд усіх 25 питань)')}
            </span>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
              <span className="text-emerald-700 dark:text-emerald-300">
                ● {pick('Besvaret (Отвечено)', 'Besvaret (Відповідано)')}: {answeredCount}
              </span>
              <span className="text-zinc-500 dark:text-zinc-400">
                ○ {pick('Ikke besvaret (Пусто)', 'Ikke besvaret (Порожньо)')}: {unansweredCount}
              </span>
              <span className="text-amber-700 dark:text-amber-300">
                ★ {pick('Gemte (Отложено)', 'Gemte (Відкладено)')}: {flaggedCount}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-10 lg:grid-cols-13">
            {examQuestions.map((q, idx) => {
              const done = isTicketAnswered(q, answers, answerFormat);
              const flagged = Boolean(flaggedIds[q.id]);
              const active = idx === currentIndex;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    goToQuestion(idx);
                    setShowOverviewGrid(false);
                  }}
                  className={`flex h-9 items-center justify-center gap-1 rounded-xl border text-xs font-bold transition-all ${
                    active
                      ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                      : flagged
                        ? 'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-200'
                        : done
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400'
                  }`}
                >
                  <span>{idx + 1}</span>
                  {flagged && <Bookmark className="h-3 w-3 fill-current text-amber-500" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {confirmIncomplete && unansweredCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <span>
            {pick('Не заполнено билетов:', 'Не заповнено білетів:')} <strong>{unansweredCount}</strong>. {pick('Неотвеченные билеты будут засчитаны как ошибки.', 'Невідповідані білети будуть зараховані як помилки.')}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmIncomplete(false)}
              className="rounded-lg border border-amber-300 bg-white px-3 py-1 font-semibold text-amber-900 dark:border-amber-700 dark:bg-zinc-900 dark:text-amber-200"
            >
              {pick('Вернуться', 'Повернутися')}
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmIncomplete(false);
                finalizeExam(examQuestions, answers, secondsLeft);
              }}
              className="rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white hover:bg-rose-500"
            >
              {pick('Всё равно сдать', 'Все одно скласти')}
            </button>
          </div>
        </div>
      )}

      {/* Question Number Strip */}
      <div className="flex flex-wrap items-center gap-1">
        {examQuestions.map((q, idx) => {
          const isComplete = isTicketAnswered(q, answers, answerFormat);
          const isCurrent = idx === currentIndex;
          const isFlagged = Boolean(flaggedIds[q.id]);
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => goToQuestion(idx)}
              title={isFlagged ? pick('Gemt til senere (Отложен)', 'Gemt til senere (Відкладено)') : undefined}
              className={`relative h-7 min-w-[28px] rounded-lg border text-[11px] font-bold transition-all ${
                isCurrent
                  ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                  : isFlagged
                    ? 'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-200'
                    : isComplete
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
              }`}
            >
              {idx + 1}
              {isFlagged && !isCurrent && (
                <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-amber-500" />
              )}
            </button>
          );
        })}
        {officialMode && (
          <span className="ml-2 rounded-lg bg-teal-50 px-2 py-1 text-[10px] font-semibold text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
            {pick('Kun DA · Læs højt', 'Kun DA · Læs højt')}
          </span>
        )}
      </div>

      {/* Question Card: 2-column Desktop Teoriprøven Cockpit */}
      <div className="nordic-card p-4 sm:p-6">
        <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-7">
            <div>{renderVisualForQuestion(question)}</div>

            <div className="flex items-start justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
              <BilingualText
                da={question.situationDa}
                ru={question.situationRu}
                mode={activeLangMode}
                daClassName="text-sm sm:text-base"
                ruClassName="text-xs sm:text-sm"
              />
              <div className="flex shrink-0 items-center gap-1.5">
                <SpeakButton
                  id={`ex_all_${question.id}`}
                  text={question.situationDa}
                  sequence={buildFullTicketSequence(question)}
                  label="Læs højt"
                />
                <SpeakButton id={`ex_sit_${question.id}`} text={question.situationDa} />
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            {answerFormat === 'checkbox' && (
              <div className="mb-2.5 flex items-center justify-between text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                <span>Vælg det eller de korrekte svar</span>
                {activeLangMode !== 'da_only' && (
                  <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                    {pick('от 1 до всех верных', 'від 1 до всіх правильних')}
                  </span>
                )}
              </div>
            )}
            <div className="space-y-2.5">
          {question.subQuestions.map((sq, idx) => {
            const chosen = answers[sq.id];
            const isChecked = Boolean(chosen);
            const isFocused = idx === focusedSubIdx;

            if (answerFormat === 'checkbox') {
              return (
                <div
                  key={sq.id}
                  onClick={() =>
                    setAnswers((prev) => ({
                      ...prev,
                      [sq.id]: !prev[sq.id],
                    }))
                  }
                  role="checkbox"
                  aria-checked={isChecked}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault();
                      setAnswers((prev) => ({
                        ...prev,
                        [sq.id]: !prev[sq.id],
                      }));
                    }
                  }}
                  className={`flex cursor-pointer items-start justify-between gap-3 rounded-2xl border p-3.5 transition-all select-none ${
                    isChecked
                      ? 'border-sky-700 bg-sky-50/90 shadow-sm ring-1 ring-sky-700/30 dark:border-sky-400 dark:bg-sky-950/45'
                      : 'border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        isChecked
                          ? 'border-sky-800 bg-sky-800 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-zinc-950'
                          : 'border-zinc-300 bg-white text-transparent dark:border-zinc-600 dark:bg-zinc-800'
                      }`}
                    >
                      {isChecked ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : <Square className="h-3.5 w-3.5 opacity-0" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <BilingualText
                        da={sq.da}
                        ru={sq.ru}
                        mode={activeLangMode}
                        daClassName="text-sm"
                        ruClassName="text-xs"
                      />
                    </div>
                  </div>
                  <div onClick={(e) => e.stopPropagation()} className="shrink-0">
                    <SpeakButton id={`ex_sq_${sq.id}`} text={sq.da} />
                  </div>
                </div>
              );
            }

            return (
              <div
                key={sq.id}
                className={`flex flex-col gap-3 rounded-2xl border bg-white p-3.5 transition-all sm:flex-row sm:items-start sm:justify-between dark:bg-zinc-900 ${
                  isFocused
                    ? 'border-teal-400 ring-2 ring-teal-500/20 dark:border-teal-500'
                    : 'border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-zinc-100 text-[11px] font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <BilingualText
                      da={sq.da}
                      ru={sq.ru}
                      mode={activeLangMode}
                      daClassName="text-sm"
                      ruClassName="text-xs"
                    />
                  </div>
                  <SpeakButton id={`ex_sq_${sq.id}`} text={sq.da} />
                </div>

                <div className="flex shrink-0 items-center gap-2 self-end sm:self-start">
                  {[
                    { val: true, label: 'Ja' },
                    { val: false, label: 'Nej' },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [sq.id]: opt.val }))}
                      className={`min-w-[64px] rounded-xl border px-3 py-1.5 text-xs font-bold transition-all ${
                        chosen === opt.val
                          ? 'border-zinc-900 bg-zinc-900 text-white shadow-sm dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                          : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Navigation footer */}
        <div className="mt-5 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={() => goToQuestion(Math.max(0, currentIndex - 1))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3.5 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-35 dark:border-zinc-800 dark:text-zinc-300"
          >
            <ChevronLeft className="h-4 w-4" />
            {pick('← Forrige (Назад)', '← Forrige (Назад)')}
          </button>

          {currentIndex + 1 < examQuestions.length ? (
            <button
              type="button"
              onClick={() => goToQuestion(Math.min(examQuestions.length - 1, currentIndex + 1))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
            >
              {pick('Næste (Далее) →', 'Næste (Далі) →')}
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRequestFinish}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-500"
            >
              {pick('Afslut prøve', 'Afslut prøve')} ({answeredCount}/{examQuestions.length})
              <CheckCircle2 className="h-4 w-4" />
            </button>
          )}
        </div>
        <p className="mt-2.5 text-center text-[11px] text-zinc-400 dark:text-zinc-500">
          {answerFormat === 'checkbox'
            ? pick(
                'Клавиатура: 1–4 = галочки · F = Gem til senere · ← / → / Enter = навигация',
                'Клавіатура: 1–4 = галочки · F = Gem til senere · ← / → / Enter = навігація'
              )
            : pick(
                'Клавиатура: 1 / J = Ja · 2 / N = Nej · F = Gem til senere · ← / → / Enter = навигация',
                'Клавіатура: 1 / J = Ja · 2 / N = Nej · F = Gem til senere · ← / → / Enter = навігація'
              )}
        </p>
          </div>
        </div>
      </div>
    </div>
  );
};
