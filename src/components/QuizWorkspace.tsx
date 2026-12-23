import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Clock, Flag, LayoutGrid, List, X } from 'lucide-react';
import type { Question, QuizMode, ViewLayout } from '../types/quiz';
import { formatTimer, splitQuestionNumber } from '../lib/storage';
import { RichContent } from './RichContent';
import { OldIcon, ThemeSvg, TomatoMascot } from './OldIcons';

interface QuizWorkspaceProps {
  examName: string;
  questions: Question[];
  allScopeQuestions: Question[];
  partList: string[];
  activePart: number;
  mode: QuizMode;
  layout: ViewLayout;
  submitted: boolean;
  currentIndex: number;
  onChangeCurrentIndex: React.Dispatch<React.SetStateAction<number>>;
  shuffleEnabled: boolean;
  shuffleQuestions: boolean;
  autoAdvance: boolean;
  elapsedSec: number;
  isDark: boolean;
  onToggleTheme: () => void;
  onBackToLibrary: () => void;
  onSelectAnswer: (qIndex: number, choiceKey: string) => void;
  onToggleFlag: (qIndex: number) => void;
  onChangeMode: (mode: QuizMode) => void;
  onChangeLayout: (layout: ViewLayout) => void;
  onChangePart: (partIdx: number) => void;
  onToggleShuffle: (on: boolean) => void;
  onToggleShuffleQuestions: (on: boolean) => void;
  onReshuffleQuestions: () => void;
  onToggleAutoAdvance: (on: boolean) => void;
  onSubmitExam: () => void;
  onRedoWrong: () => void;
  onRestartExam: () => void;
  onZoomImage: (src: string) => void;
  modalOpen: boolean;
}

type PaletteFilter = 'all' | 'unanswered' | 'flagged' | 'wrong';

export const QuizWorkspace: React.FC<QuizWorkspaceProps> = ({
  examName,
  questions,
  allScopeQuestions,
  partList,
  activePart,
  mode,
  layout,
  submitted,
  currentIndex,
  onChangeCurrentIndex: setCurrentIndex,
  shuffleEnabled,
  shuffleQuestions,
  autoAdvance,
  elapsedSec,
  isDark,
  onToggleTheme,
  onBackToLibrary,
  onSelectAnswer,
  onToggleFlag,
  onChangeMode,
  onChangeLayout,
  onChangePart,
  onToggleShuffle,
  onToggleShuffleQuestions,
  onReshuffleQuestions,
  onToggleAutoAdvance,
  onSubmitExam,
  onRedoWrong,
  onRestartExam,
  onZoomImage,
  modalOpen,
}) => {
  const [paletteFilter, setPaletteFilter] = useState<PaletteFilter>('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const cardRefs = useRef<Record<number, HTMLElement | null>>({});
  const autoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (questions.length === 0) {
      if (currentIndex !== 0) setCurrentIndex(0);
    } else if (currentIndex >= questions.length) {
      setCurrentIndex(0);
    }
  }, [questions.length, currentIndex, setCurrentIndex]);

  const prevScopeKeyRef = useRef<string>(`${activePart}:${questions.length}`);
  useEffect(() => {
    const key = `${activePart}:${questions.length}`;
    if (prevScopeKeyRef.current !== key) {
      setPaletteFilter('all');
      prevScopeKeyRef.current = key;
    }
  }, [questions.length, activePart]);

  useEffect(() => {
    return () => {
      if (autoTimerRef.current) window.clearTimeout(autoTimerRef.current);
    };
  }, []);

  const revealResults = mode === 'study' || submitted;

  const stats = useMemo(() => {
    const total = questions.length;
    const answered = questions.filter((q) => q.selectedKey !== null).length;
    const correct = questions.filter((q) => q.userAnswer === true).length;
    const wrong = questions.filter((q) => q.userAnswer === false).length;
    const flagged = questions.filter((q) => q.flagged).length;
    const unanswered = total - answered;
    const redoCount = questions.filter((q) => q.userAnswer !== true).length;
    const scopeTotal = allScopeQuestions.length;
    const scopeRight = allScopeQuestions.filter((q) => q.userAnswer === true).length;
    const score = scopeTotal ? parseFloat(((scopeRight / scopeTotal) * 10).toFixed(2)) : 0;
    const progressPct = total ? Math.round((answered / total) * 100) : 0;
    return { total, answered, correct, wrong, flagged, unanswered, redoCount, score, progressPct };
  }, [questions, allScopeQuestions]);

  const handlePick = (qIdx: number, choiceKey: string) => {
    const q = questions[qIdx];
    if (!q) return;
    if (mode === 'study' && q.userAnswer !== null) return;
    if (mode === 'exam' && submitted) return;

    onSelectAnswer(qIdx, choiceKey);

    if (mode === 'study' && layout === 'single' && autoAdvance && qIdx < questions.length - 1) {
      if (autoTimerRef.current) window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = window.setTimeout(() => {
        setCurrentIndex((prev) => (prev === qIdx && prev < questions.length - 1 ? prev + 1 : prev));
      }, 650);
    }
  };

  const jumpToQuestion = (idx: number) => {
    setCurrentIndex(idx);
    setDrawerOpen(false);
    if (layout === 'list') {
      const el = cardRefs.current[idx];
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (modalOpen || drawerOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (layout !== 'single' || !questions.length) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCurrentIndex((i) => Math.min(questions.length - 1, i + 1));
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentIndex((i) => Math.max(0, i - 1));
        return;
      }
      if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        onToggleFlag(currentIndex);
        return;
      }

      const activeQ = questions[currentIndex];
      if (!activeQ) return;
      if (mode === 'study' && activeQ.userAnswer !== null) return;
      if (mode === 'exam' && submitted) return;

      let keyLetter: string | null = null;
      if (/^[1-9]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        if (idx < activeQ.choices.length) {
          keyLetter = activeQ.choices[idx].trim().charAt(0).toUpperCase();
        }
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        const upper = e.key.toUpperCase();
        if (activeQ.choices.some((c) => c.trim().charAt(0).toUpperCase() === upper)) {
          keyLetter = upper;
        }
      }
      if (keyLetter) {
        e.preventDefault();
        handlePick(currentIndex, keyLetter);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const filteredIndices = useMemo(() => {
    return questions
      .map((q, idx) => ({ q, idx }))
      .filter(({ q }) => {
        if (paletteFilter === 'unanswered') return q.selectedKey === null;
        if (paletteFilter === 'flagged') return !!q.flagged;
        if (paletteFilter === 'wrong') return revealResults && q.userAnswer === false;
        return true;
      })
      .map(({ idx }) => idx);
  }, [questions, paletteFilter, revealResults]);

  const renderQuestionCard = (q: Question, idx: number) => {
    const { label, body } = splitQuestionNumber(q.text);
    const isAnswered = q.selectedKey !== null;
    const isGraded = revealResults && q.userAnswer !== null;

    const cardBorder =
      isGraded && q.userAnswer === true
        ? 'var(--ok-line)'
        : isGraded && q.userAnswer === false
        ? 'var(--bad-line)'
        : 'var(--line)';

    return (
      <article
        key={idx}
        ref={(el) => {
          cardRefs.current[idx] = el;
        }}
        className={`pastel-card rounded-[22px] sm:rounded-[26px] p-4 sm:p-7 transition-colors ${
          layout === 'single' ? 'animate-fade-in' : ''
        }`}
        style={{ borderColor: cardBorder }}
      >
        {/* Top row */}
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm min-w-0">
            <span
              className="font-display font-bold tabular-nums whitespace-nowrap text-[16px]"
              style={{ color: 'var(--text)' }}
            >
              {shuffleQuestions ? `Câu ${idx + 1}` : label || `Câu ${idx + 1}`}
              {layout === 'single' ? ` / ${questions.length}` : ''}
            </span>
            {shuffleQuestions && label && label.toLowerCase() !== `câu ${idx + 1}` && (
              <span
                className="text-xs font-semibold whitespace-nowrap tabular-nums"
                style={{ color: 'var(--muted)' }}
              >
                ({label})
              </span>
            )}
            {q.part && (
              <>
                <span aria-hidden="true" style={{ color: 'var(--muted)' }}>
                  ·
                </span>
                <span
                  className="text-xs font-semibold truncate"
                  style={{ color: 'var(--muted)' }}
                >
                  {q.part}
                </span>
              </>
            )}
            {shuffleEnabled && q.lockOrder && (
              <>
                <span aria-hidden="true" style={{ color: 'var(--muted)' }}>
                  ·
                </span>
                <span
                  className="text-xs font-semibold whitespace-nowrap"
                  style={{ color: 'var(--muted)' }}
                >
                  Cố định thứ tự
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => onToggleFlag(idx)}
            aria-pressed={!!q.flagged}
            className="inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
            style={
              q.flagged
                ? {
                    backgroundColor: 'var(--amber-soft)',
                    borderColor: 'var(--amber-line)',
                    color: 'var(--amber-text)',
                  }
                : {
                    backgroundColor: 'transparent',
                    borderColor: 'var(--line)',
                    color: 'var(--muted)',
                  }
            }
          >
            <Flag className={`h-3.5 w-3.5 ${q.flagged ? 'fill-current' : ''}`} />
            <span>{q.flagged ? 'Đã gắn cờ' : 'Đánh dấu'}</span>
          </button>
        </div>

        {/* Question prompt */}
        <div
          className="text-[16px] sm:text-[18.5px] font-bold leading-[1.55] sm:leading-[1.6] whitespace-pre-wrap break-words"
          style={{ color: 'var(--text)' }}
        >
          <RichContent text={body} onImageClick={onZoomImage} />
        </div>

        {/* Choices */}
        <div className="mt-4 sm:mt-5 space-y-2.5">
          {q.choices.map((choice) => {
            const choiceKey = choice.trim().charAt(0).toUpperCase();
            const choiceBody = choice.replace(/^\s*[A-Z]\.\s*/, '');
            const isSelected = q.selectedKey === choiceKey;
            const isRightChoice = choiceKey === q.answer;
            const disabled = (mode === 'study' && q.userAnswer !== null) || (mode === 'exam' && submitted);

            let rowStyle: React.CSSProperties = {
              backgroundColor: 'var(--card)',
              borderColor: 'var(--line)',
              color: 'var(--text)',
            };
            let ltStyle: React.CSSProperties = {
              backgroundColor: 'var(--stat-bg)',
              color: 'var(--text)',
            };

            if (isGraded || (submitted && mode === 'exam')) {
              if (isRightChoice) {
                rowStyle = {
                  backgroundColor: 'var(--ok-bg)',
                  borderColor: 'var(--ok-line)',
                  color: 'var(--ok-text)',
                  fontWeight: 700,
                };
                ltStyle = {
                  backgroundColor: 'var(--ok-line)',
                  color: 'var(--ok-chip-text)',
                };
              } else if (isSelected && !isRightChoice) {
                rowStyle = {
                  backgroundColor: 'var(--bad-bg)',
                  borderColor: 'var(--bad-line)',
                  color: 'var(--bad-text)',
                  fontWeight: 700,
                };
                ltStyle = {
                  backgroundColor: 'var(--bad-line)',
                  color: 'var(--bad-chip-text)',
                };
              } else {
                rowStyle = {
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--line)',
                  color: 'var(--muted)',
                  opacity: 0.78,
                };
                ltStyle = {
                  backgroundColor: 'var(--stat-bg)',
                  color: 'var(--muted)',
                };
              }
            } else if (isSelected && mode === 'exam') {
              rowStyle = {
                backgroundColor: 'var(--stat-bg)',
                borderColor: 'var(--brand)',
                color: 'var(--on-brand)',
                fontWeight: 700,
              };
              ltStyle = {
                backgroundColor: 'var(--brand)',
                color: 'var(--on-brand)',
              };
            }

            return (
              <button
                key={choiceKey}
                type="button"
                disabled={disabled}
                onClick={() => handlePick(idx, choiceKey)}
                style={rowStyle}
                className={`group w-full min-h-[48px] sm:min-h-[54px] flex items-center gap-3 sm:gap-3.5 rounded-[16px] sm:rounded-[18px] border-2 px-3.5 sm:px-4 py-2.5 sm:py-3 text-left text-[15px] sm:text-[15.5px] font-semibold leading-relaxed transition-transform duration-150 ${
                  disabled ? 'cursor-default' : 'hover:-translate-y-[1px] active:translate-y-0'
                }`}
              >
                <span
                  style={ltStyle}
                  className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-full text-[13px] sm:text-sm font-bold transition-colors"
                >
                  {choiceKey}
                </span>
                <span className="flex-1 min-w-0 whitespace-pre-wrap break-words">
                  <RichContent
                    text={choiceBody}
                    imageClassName="max-h-[180px] max-w-full rounded-[10px] bg-white my-1.5 block object-contain"
                    onImageClick={onZoomImage}
                  />
                </span>
                {(isGraded || (submitted && mode === 'exam')) && isRightChoice && (
                  <span
                    className="inline-flex items-center gap-1.5 text-[13px] font-bold whitespace-nowrap shrink-0"
                    style={{ color: 'var(--ok-text)' }}
                  >
                    <OldIcon name="check" bare className="h-3.5 w-3.5" />
                    <span>Đúng</span>
                  </span>
                )}
                {(isGraded || (submitted && mode === 'exam')) && isSelected && !isRightChoice && (
                  <span
                    className="inline-flex items-center gap-1.5 text-[13px] font-bold whitespace-nowrap shrink-0"
                    style={{ color: 'var(--bad-text)' }}
                  >
                    <OldIcon name="cross" bare className="h-3.5 w-3.5" />
                    <span>Sai</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Missing answer key note */}
        {(isGraded || (submitted && mode === 'exam')) && !q.answer && (
          <p
            className="mt-4 rounded-[14px] border-2 px-4 py-3 text-xs font-bold"
            style={{
              backgroundColor: 'var(--amber-soft)',
              borderColor: 'var(--amber-line)',
              color: 'var(--amber-text)',
            }}
          >
            Câu hỏi này chưa có đáp án đúng được đánh dấu trong file Word.
          </p>
        )}

        {/* Red note from Word file (restored original rose-pastel note box) */}
        {(isGraded || (submitted && mode === 'exam')) && q.note && (
          <div
            className="mt-4 rounded-[14px] border-2 px-4 py-3 animate-fade-in"
            style={{
              backgroundColor: 'var(--bad-bg)',
              borderColor: 'var(--bad-line)',
              color: 'var(--bad-text)',
            }}
          >
            <b className="block text-[12px] tracking-[0.04em] mb-0.5">Ghi chú</b>
            <div className="text-[14.5px] leading-relaxed whitespace-pre-wrap break-words">
              {q.note}
            </div>
          </div>
        )}

        {mode === 'exam' && !submitted && isAnswered && (
          <p className="mt-4 text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            Đã chọn đáp án {q.selectedKey}. Có thể đổi lại trước khi nộp bài.
          </p>
        )}
      </article>
    );
  };

  const renderPaletteContent = () => (
    <div className="flex flex-col h-full">
      <div className="mb-4">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <h2 className="flex items-center gap-2 font-display text-base font-bold" style={{ color: 'var(--text)' }}>
            <OldIcon name="chart" className="h-7 w-7" />
            <span>Bảng câu hỏi</span>
          </h2>
          {revealResults && (
            <span className="font-display text-base font-extrabold tabular-nums" style={{ color: 'var(--on-brand)' }}>
              {stats.score}/10
            </span>
          )}
        </div>

        <div
          className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-bold tabular-nums"
          style={{ color: 'var(--muted)' }}
        >
          {revealResults ? (
            <>
              <span style={{ color: 'var(--ok-text)' }}>Đúng {stats.correct}</span>
              <span aria-hidden="true">·</span>
              <span style={{ color: 'var(--bad-text)' }}>Sai {stats.wrong}</span>
            </>
          ) : (
            <span style={{ color: 'var(--text)' }}>Đã chọn {stats.answered}</span>
          )}
          <span aria-hidden="true">·</span>
          <span style={{ color: 'var(--amber-text)' }}>Cờ {stats.flagged}</span>
          <span aria-hidden="true">·</span>
          <span>Còn {stats.unanswered}</span>
        </div>

        {/* Filter tabs */}
        <div
          className="mt-3 flex items-center gap-1 rounded-full p-1 border"
          style={{ backgroundColor: 'var(--stat-bg)', borderColor: 'var(--line)' }}
        >
          {(
            [
              { id: 'all', label: 'Tất cả' },
              { id: 'unanswered', label: 'Chưa làm' },
              { id: 'flagged', label: 'Gắn cờ' },
              ...(revealResults ? [{ id: 'wrong', label: 'Sai' }] : []),
            ] as Array<{ id: PaletteFilter; label: string }>
          ).map((tab) => {
            const active = paletteFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPaletteFilter(tab.id)}
                className="flex-1 px-2 py-1 text-[11px] font-bold rounded-full whitespace-nowrap transition-colors"
                style={{
                  backgroundColor: active ? 'var(--card)' : 'transparent',
                  color: active ? 'var(--text)' : 'var(--muted)',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Numbered grid */}
      <div className="palette-scroll max-h-[260px] lg:max-h-[300px] overflow-y-auto pr-1">
        {filteredIndices.length === 0 ? (
          <p className="py-6 text-center text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            Không có câu nào trong bộ lọc này.
          </p>
        ) : (
          <div className="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-6 gap-2 py-1 px-0.5">
            {filteredIndices.map((idx) => {
              const q = questions[idx];
              const isCurrent = layout === 'single' && idx === currentIndex;
              let btnStyle: React.CSSProperties = {
                backgroundColor: 'var(--stat-bg)',
                color: 'var(--text)',
                borderColor: isCurrent ? 'var(--brand)' : 'transparent',
              };

              if (revealResults && q.userAnswer === true) {
                btnStyle = {
                  backgroundColor: 'var(--ok-bg)',
                  color: 'var(--ok-text)',
                  borderColor: 'var(--ok-line)',
                };
              } else if (revealResults && q.userAnswer === false) {
                btnStyle = {
                  backgroundColor: 'var(--bad-bg)',
                  color: 'var(--bad-text)',
                  borderColor: 'var(--bad-line)',
                };
              } else if (!revealResults && q.selectedKey !== null) {
                btnStyle = {
                  backgroundColor: 'var(--brand)',
                  color: 'var(--on-brand)',
                  borderColor: 'var(--brand)',
                };
              }

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => jumpToQuestion(idx)}
                  aria-label={`Câu ${idx + 1}${q.flagged ? ' (đã gắn cờ)' : ''}`}
                  style={{
                    ...btnStyle,
                    boxShadow: isCurrent ? '0 0 0 2px var(--brand)' : undefined,
                  }}
                  className="relative h-10 sm:h-9 rounded-[12px] border-2 font-mono text-xs font-bold tabular-nums transition-transform active:scale-95"
                >
                  {idx + 1}
                  {q.flagged && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full"
                      style={{ backgroundColor: 'var(--amber-bg)', color: 'var(--amber-text)' }}
                    >
                      <Flag className="h-2 w-2 fill-current" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Legend */}
      <div
        className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] font-semibold"
        style={{ color: 'var(--muted)' }}
      >
        {revealResults ? (
          <>
            <span className="inline-flex items-center gap-1" style={{ color: 'var(--ok-text)' }}>
              <OldIcon name="check" bare className="h-3 w-3" />
              Đúng
            </span>
            <span className="inline-flex items-center gap-1" style={{ color: 'var(--bad-text)' }}>
              <OldIcon name="cross" bare className="h-3 w-3" />
              Sai
            </span>
          </>
        ) : (
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: 'var(--brand)' }} />
            Đã chọn
          </span>
        )}
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: 'var(--stat-bg)', border: '1px solid var(--line)' }} />
          Chưa làm
        </span>
        <span className="inline-flex items-center gap-1">
          <Flag className="h-3 w-3 fill-current" style={{ color: 'var(--amber-line)' }} />
          Gắn cờ
        </span>
      </div>

      {/* Settings & Actions */}
      <div className="mt-5 border-t-2 pt-4 space-y-4" style={{ borderColor: 'var(--line)' }}>
        <div>
          <span className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>
            Chế độ làm bài
          </span>
          <div
            className="grid grid-cols-2 gap-1 rounded-full p-1 border"
            style={{ backgroundColor: 'var(--stat-bg)', borderColor: 'var(--line)' }}
          >
            <button
              type="button"
              onClick={() => onChangeMode('study')}
              className="px-3 py-1.5 text-xs font-bold rounded-full transition-colors whitespace-nowrap"
              style={{
                backgroundColor: mode === 'study' ? 'var(--brand)' : 'transparent',
                color: mode === 'study' ? 'var(--on-brand)' : 'var(--muted)',
              }}
            >
              Ôn thi
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('exam')}
              className="px-3 py-1.5 text-xs font-bold rounded-full transition-colors whitespace-nowrap"
              style={{
                backgroundColor: mode === 'exam' ? 'var(--brand)' : 'transparent',
                color: mode === 'exam' ? 'var(--on-brand)' : 'var(--muted)',
              }}
            >
              Thi thử
            </button>
          </div>
          <p className="mt-1.5 text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
            {mode === 'study'
              ? 'Hiện đáp án và ghi chú ngay sau khi chọn.'
              : 'Chọn đáp án tự do, chấm điểm khi nộp bài.'}
          </p>
        </div>

        <div>
          <span className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>
            Hiển thị câu hỏi
          </span>
          <div
            className="grid grid-cols-2 gap-1 rounded-full p-1 border"
            style={{ backgroundColor: 'var(--stat-bg)', borderColor: 'var(--line)' }}
          >
            <button
              type="button"
              onClick={() => onChangeLayout('single')}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-full transition-colors whitespace-nowrap"
              style={{
                backgroundColor: layout === 'single' ? 'var(--card)' : 'transparent',
                color: layout === 'single' ? 'var(--text)' : 'var(--muted)',
              }}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Từng câu</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeLayout('list')}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-full transition-colors whitespace-nowrap"
              style={{
                backgroundColor: layout === 'list' ? 'var(--card)' : 'transparent',
                color: layout === 'list' ? 'var(--text)' : 'var(--muted)',
              }}
            >
              <List className="h-3.5 w-3.5" />
              <span>Tất cả</span>
            </button>
          </div>
        </div>

        {partList.length >= 2 && (
          <div>
            <label
              htmlFor="part-select"
              className="block text-xs font-bold mb-1.5"
              style={{ color: 'var(--muted)' }}
            >
              Phần câu hỏi
            </label>
            <select
              id="part-select"
              value={activePart}
              onChange={(e) => onChangePart(Number(e.target.value))}
              className="w-full rounded-[14px] border-2 px-3 py-2 text-xs font-bold focus:outline-none"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--line)',
                color: 'var(--text)',
              }}
            >
              <option value={-1}>Tất cả các phần</option>
              {partList.map((part, i) => (
                <option key={part} value={i}>
                  {part}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-2.5 text-xs font-bold" style={{ color: 'var(--text)' }}>
          <div className="space-y-1.5">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="inline-flex items-center gap-2">
                <OldIcon name="shuffle" className="h-6 w-6" />
                Đảo câu hỏi
              </span>
              <input
                type="checkbox"
                checked={shuffleQuestions}
                onChange={(e) => onToggleShuffleQuestions(e.target.checked)}
                className="h-4 w-4 accent-[#f6a595]"
              />
            </label>
            {shuffleQuestions && (
              <div className="pl-8 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                  Đang xáo trộn thứ tự câu
                </span>
                <button
                  type="button"
                  onClick={onReshuffleQuestions}
                  className="text-[11px] font-bold underline underline-offset-2 hover:opacity-80 whitespace-nowrap"
                  style={{ color: 'var(--on-brand)' }}
                >
                  Đảo lại
                </button>
              </div>
            )}
          </div>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="inline-flex items-center gap-2">
              <OldIcon name="shuffle" className="h-6 w-6" />
              Đảo đáp án
            </span>
            <input
              type="checkbox"
              checked={shuffleEnabled}
              onChange={(e) => onToggleShuffle(e.target.checked)}
              className="h-4 w-4 accent-[#f6a595]"
            />
          </label>

          {mode === 'study' && layout === 'single' && (
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="inline-flex items-center gap-2">
                <span
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full"
                  style={{ backgroundColor: 'var(--stat-bg)', color: 'var(--text)' }}
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
                Tự chuyển câu tiếp theo
              </span>
              <input
                type="checkbox"
                checked={autoAdvance}
                onChange={(e) => onToggleAutoAdvance(e.target.checked)}
                className="h-4 w-4 accent-[#f6a595]"
              />
            </label>
          )}
        </div>

        <div className="space-y-2 pt-1">
          {revealResults && stats.answered > 0 && stats.redoCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                onRedoWrong();
              }}
              className="pastel-btn w-full inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold"
              style={{ backgroundColor: 'var(--amber-bg)', color: 'var(--amber-text)' }}
            >
              <OldIcon name="redo" onBrand className="h-6 w-6" />
              <span>Làm lại câu sai ({stats.redoCount})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setDrawerOpen(false);
              onRestartExam();
            }}
            className="pastel-btn w-full inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold"
            style={{ backgroundColor: 'var(--indigo-bg)', color: 'var(--indigo-text)' }}
          >
            <OldIcon name="restart" onBrand className="h-6 w-6" />
            <span>Làm lại bài thi</span>
          </button>
        </div>
      </div>
    </div>
  );

  const activeQ = questions[currentIndex];

  return (
    <div className="min-h-[100dvh] flex flex-col pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] lg:pb-10">
      {/* Compact sticky top bar */}
      <header
        className="sticky top-0 z-30 border-b-2 safe-top safe-x"
        style={{ backgroundColor: 'var(--head)', borderColor: 'var(--line)' }}
      >
        <div className="mx-auto flex h-[54px] sm:h-[58px] max-w-[1220px] items-center justify-between gap-2 sm:gap-6 px-3.5 sm:px-6">
          <div className="flex flex-1 items-center gap-2 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBackToLibrary}
              title="Lưu tiến trình & quay lại mục lục"
              className="inline-flex items-center gap-1.5 rounded-full border-2 px-2.5 py-1 text-xs font-bold whitespace-nowrap shrink-0 transition-opacity hover:opacity-85"
              style={{
                backgroundColor: 'var(--slate-bg)',
                borderColor: 'var(--line)',
                color: 'var(--slate-text)',
              }}
            >
              <OldIcon name="book" onBrand className="h-5 w-5" />
              <span className="hidden sm:inline">Mục lục</span>
            </button>
            <span className="hidden sm:inline-flex shrink-0">
              <TomatoMascot size="sm" className="h-[30px] w-[32px]" />
            </span>
            <h1
              className="font-display text-[14.5px] sm:text-[16px] font-bold truncate min-w-0"
              style={{ color: 'var(--text)' }}
            >
              {examName}
            </h1>
          </div>

          <div
            className="hidden sm:flex items-center gap-2.5 text-xs font-bold tabular-nums whitespace-nowrap shrink-0"
            style={{ color: 'var(--muted)' }}
          >
            <span className="inline-flex items-center gap-1 font-mono" style={{ color: 'var(--text)' }}>
              <Clock className="h-3.5 w-3.5" style={{ color: 'var(--brand)' }} />
              {formatTimer(elapsedSec)}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Tiến độ {stats.answered}/{stats.total}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Đổi giao diện sáng/tối"
              className="pastel-btn flex h-9 w-9 items-center justify-center rounded-full border-2"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--line)',
                color: 'var(--text)',
              }}
            >
              <ThemeSvg isDark={isDark} />
            </button>
            <button
              type="button"
              onClick={onSubmitExam}
              className="pastel-btn inline-flex items-center gap-1.5 rounded-full px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold whitespace-nowrap"
              style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
            >
              <OldIcon name="check" bare className="h-3.5 w-3.5" />
              <span>{submitted ? 'Kết quả' : 'Nộp bài'}</span>
            </button>
          </div>
        </div>

        <div className="h-[5px] sm:h-[6px] w-full overflow-hidden" style={{ backgroundColor: 'var(--stat-bg)' }}>
          <div
            className="h-full w-full rounded-r-full transition-transform duration-200 origin-left"
            style={{
              backgroundColor: 'var(--brand)',
              transform: `scaleX(${stats.progressPct / 100})`,
            }}
          />
        </div>
      </header>

      {/* Main EduQuiz Two-Column Workspace */}
      <main className="mx-auto w-full max-w-[1220px] flex-1 safe-x px-3.5 sm:px-6 pt-4 sm:pt-7">
        {/* Mobile stats */}
        <div
          className="mb-3 flex sm:hidden items-center justify-between text-xs font-bold tabular-nums"
          style={{ color: 'var(--muted)' }}
        >
          <span className="inline-flex items-center gap-1 font-mono" style={{ color: 'var(--text)' }}>
            <Clock className="h-3.5 w-3.5" style={{ color: 'var(--brand)' }} />
            {formatTimer(elapsedSec)}
          </span>
          <span>
            Tiến độ {stats.answered}/{stats.total}
            {revealResults ? ` · Đúng ${stats.correct}` : ''}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          {/* Left Question Stage */}
          <section className="lg:col-span-8 min-w-0">
            {questions.length === 0 ? (
              <div className="pastel-card rounded-[22px] sm:rounded-[26px] p-8 sm:p-10 text-center text-sm font-semibold" style={{ color: 'var(--muted)' }}>
                Không có câu hỏi nào để hiển thị.
              </div>
            ) : layout === 'single' && activeQ ? (
              <>
                {renderQuestionCard(activeQ, currentIndex)}

                {/* Desktop navigation row */}
                <div className="mt-4 hidden lg:flex items-center justify-between gap-4">
                  <button
                    type="button"
                    disabled={currentIndex === 0}
                    onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                    className="pastel-btn inline-flex items-center gap-2 rounded-full border-2 px-4 py-2.5 text-sm font-bold disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--line)',
                      color: 'var(--text)',
                    }}
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Câu trước</span>
                  </button>

                  <span
                    className="hidden xl:inline text-xs font-semibold whitespace-nowrap"
                    style={{ color: 'var(--muted)' }}
                  >
                    Phím 1–4 chọn đáp án · ← → chuyển câu · F gắn cờ
                  </span>

                  {currentIndex < questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                      className="pastel-btn inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold whitespace-nowrap shrink-0"
                      style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                    >
                      <span>Câu tiếp theo</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onSubmitExam}
                      className="pastel-btn inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold whitespace-nowrap shrink-0"
                      style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                    >
                      <OldIcon name="star" onBrand className="h-6 w-6" />
                      <span>{submitted ? 'Xem kết quả' : 'Nộp bài'}</span>
                    </button>
                  )}
                </div>

                {/* Mobile submit button on last question */}
                {currentIndex === questions.length - 1 && (
                  <div className="mt-4 lg:hidden">
                    <button
                      type="button"
                      onClick={onSubmitExam}
                      className="pastel-btn w-full inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold"
                      style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                    >
                      <OldIcon name="star" onBrand className="h-6 w-6" />
                      <span>{submitted ? 'Xem kết quả' : 'Nộp bài'}</span>
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-4">
                {questions.map((q, idx) => {
                  const showPartHeader =
                    !shuffleQuestions &&
                    q.part &&
                    (idx === 0 || questions[idx - 1].part !== q.part);
                  return (
                    <React.Fragment key={idx}>
                      {showPartHeader && (
                        <div
                          className="rounded-[14px] px-4 py-2.5 font-display text-base font-extrabold"
                          style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                        >
                          {q.part}
                        </div>
                      )}
                      {renderQuestionCard(q, idx)}
                    </React.Fragment>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right Sticky Question Palette Sidebar (Desktop) */}
          <aside className="hidden lg:block lg:col-span-4 lg:sticky lg:top-[82px]">
            <div className="pastel-card rounded-[26px] p-5">{renderPaletteContent()}</div>
          </aside>
        </div>
      </main>

      {/* Mobile Compact Bottom Bar */}
      <div
        className="fixed bottom-0 inset-x-0 z-30 lg:hidden border-t-2 safe-bottom safe-x"
        style={{ backgroundColor: 'var(--head)', borderColor: 'var(--line)' }}
      >
        <div className="h-14 px-3 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={layout !== 'single' || currentIndex === 0}
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            className="inline-flex h-10 items-center justify-center gap-1 rounded-full border-2 px-3.5 text-xs font-bold disabled:opacity-40 whitespace-nowrap"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--line)',
              color: 'var(--text)',
            }}
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Trước</span>
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex h-10 flex-1 max-w-[200px] items-center justify-center gap-1.5 rounded-full border-2 px-3 text-xs font-bold tabular-nums whitespace-nowrap"
            style={{
              backgroundColor: 'var(--stat-bg)',
              borderColor: 'var(--line)',
              color: 'var(--text)',
            }}
          >
            <OldIcon name="chart" className="h-6 w-6" />
            <span>
              Câu {Math.min(currentIndex + 1, Math.max(1, questions.length))}/{questions.length}
            </span>
          </button>

          <button
            type="button"
            disabled={layout !== 'single' || currentIndex >= questions.length - 1}
            onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
            className="inline-flex h-10 items-center justify-center gap-1 rounded-full px-3.5 text-xs font-bold disabled:opacity-40 whitespace-nowrap"
            style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
          >
            <span>Sau</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Mobile Slide-Up Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex items-end bg-black/50 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <div
            className="w-full max-h-[86dvh] overflow-y-auto rounded-t-[28px] border-t-2 p-4 sm:p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] shadow-2xl animate-fade-in"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="font-display text-base font-bold" style={{ color: 'var(--text)' }}>
                Bảng câu hỏi & Cài đặt
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Đóng bảng câu hỏi"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border-2"
                style={{
                  backgroundColor: 'var(--stat-bg)',
                  borderColor: 'var(--line)',
                  color: 'var(--text)',
                }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderPaletteContent()}
          </div>
        </div>
      )}
    </div>
  );
};
