import React from 'react';
import { LanguageMode } from '../../types';
import { BilingualText } from './BilingualText';

interface TheoryBilingualProps {
  ru: string;
  da?: string;
  mode: LanguageMode;
  ruClassName?: string;
  daClassName?: string;
  className?: string;
  compact?: boolean;
  hideDaSubtext?: boolean;
  highlightTokens?: boolean;
}

const HIGHLIGHT_TOKEN_RE =
  /(\b(?:[ABCD]\s?\d{1,2}(?:,\d)?|E\s?\d{2}(?:,\d)?)\b|\b\d+(?:[.,]\d+)?\s*(?:mm|мм|cm|см|m|м|km\/t|км\/ч|км\/год|kg|кг|kr\.?|‰|sek\.?|сек\.?|min\.?|мин\.?|хв\.?|timer|time|ч|год|klip)\b|✅|❌)/g;

export function renderHighlightedTheoryText(text: string): React.ReactNode {
  if (!text) return text;

  // Bold a clean topic prefix before ":" (avoiding clock times like 10:04 or URLs)
  let prefix: string | null = null;
  let rest = text;
  const colonIdx = text.indexOf(':');
  if (colonIdx > 2 && colonIdx <= 68) {
    const candidate = text.slice(0, colonIdx);
    const afterChar = text[colonIdx + 1] ?? '';
    if (!/\d$/.test(candidate) && afterChar === ' ') {
      prefix = candidate;
      rest = text.slice(colonIdx + 1);
    }
  }

  const renderSegment = (seg: string, keyPrefix: string) => {
    const parts = seg.split(HIGHLIGHT_TOKEN_RE);
    if (parts.length === 1) return seg;
    return parts.map((part, idx) => {
      if (!part) return null;
      if (idx % 2 === 1) {
        if (part === '✅' || part === '❌') {
          return (
            <span key={`${keyPrefix}_${idx}`} className="font-bold">
              {part}
            </span>
          );
        }
        return (
          <span
            key={`${keyPrefix}_${idx}`}
            className="inline-block rounded bg-teal-500/10 px-1 py-0.2 font-semibold text-teal-950 dark:bg-teal-400/15 dark:text-teal-200"
          >
            {part}
          </span>
        );
      }
      return <React.Fragment key={`${keyPrefix}_${idx}`}>{part}</React.Fragment>;
    });
  };

  if (prefix !== null) {
    return (
      <>
        <strong className="font-bold text-zinc-950 dark:text-white">{prefix}:</strong>
        {renderSegment(rest, 'r')}
      </>
    );
  }

  return renderSegment(text, 'f');
}

/**
 * Unified RU/UK-first bilingual display for theory modules, diagrams, and handbooks.
 * Supports key-metric highlighting and optional compact hiding of DA subtext to prevent cognitive overload.
 */
export const TheoryBilingual: React.FC<TheoryBilingualProps> = ({
  ru,
  da,
  mode,
  ruClassName = '',
  daClassName = '',
  className = '',
  compact = false,
  hideDaSubtext = false,
  highlightTokens = true,
}) => {
  const danishText = da?.trim() || ru;

  if (mode === 'da_only') {
    return (
      <span className={`block text-zinc-900 dark:text-zinc-100 ${ruClassName} ${className}`}>
        {highlightTokens ? renderHighlightedTheoryText(danishText) : danishText}
      </span>
    );
  }

  if (mode === 'spoiler') {
    return (
      <BilingualText
        da={danishText}
        ru={ru}
        mode="spoiler"
        daClassName={ruClassName}
        ruClassName={daClassName}
        className={className}
      />
    );
  }

  return (
    <div className={className}>
      <div className={`text-zinc-900 dark:text-zinc-100 ${ruClassName}`}>
        {highlightTokens ? renderHighlightedTheoryText(ru) : ru}
      </div>
      {!hideDaSubtext && da && da.trim().length > 0 && (
        <div
          className={`flex items-start gap-1.5 text-teal-950/85 dark:text-teal-200/90 ${
            compact ? 'mt-1 text-xs leading-snug' : 'mt-1.5 text-[13px] leading-relaxed'
          } ${daClassName}`}
        >
          <span className="mt-0.5 inline-flex shrink-0 items-center rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-teal-800 dark:bg-teal-950 dark:text-teal-300">
            DA
          </span>
          <span className="min-w-0 flex-1">{da}</span>
        </div>
      )}
    </div>
  );
};
