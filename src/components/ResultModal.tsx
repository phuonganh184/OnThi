import React, { useEffect } from 'react';
import { formatTimer } from '../lib/storage';
import { OldIcon, TomatoMascot } from './OldIcons';

interface ResultModalProps {
  open: boolean;
  examName: string;
  total: number;
  correct: number;
  wrong: number;
  unanswered: number;
  elapsedSec: number;
  onReview: () => void;
  onRedoWrong: () => void;
  onRestart: () => void;
  onExit: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  open,
  examName,
  total,
  correct,
  wrong,
  unanswered,
  elapsedSec,
  onReview,
  onRedoWrong,
  onRestart,
  onExit,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onReview();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onReview]);

  if (!open) return null;

  const score = total ? parseFloat(((correct / total) * 10).toFixed(2)) : 0;
  const redoCount = total - correct;
  const message =
    score >= 8 ? 'Xuất sắc!' : score >= 5 ? 'Khá tốt, cố gắng thêm nhé!' : 'Cần ôn tập thêm nhé!';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[3px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onReview();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-[400px] max-h-[90dvh] overflow-y-auto rounded-[24px] sm:rounded-[28px] border-2 p-5 sm:p-7 text-center shadow-2xl animate-fade-in"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)', color: 'var(--text)' }}
      >
        <TomatoMascot size="lg" className="mx-auto mb-1.5" />
        <h2 className="flex items-center justify-center gap-2 font-display text-[21px] font-bold">
          <OldIcon name="grad" className="h-7 w-7" />
          <span>Hoàn thành bài thi rồi!</span>
          <OldIcon name="star" className="h-7 w-7" />
        </h2>
        <p className="mt-1 text-sm font-semibold truncate" style={{ color: 'var(--muted)' }}>
          {examName} · {message}
        </p>

        <div
          className="mt-2 font-display text-[62px] font-extrabold leading-[1.1] tracking-tight tabular-nums"
          style={{ color: 'var(--brand)', textShadow: '0 3px 0 rgba(120,60,50,0.12)' }}
        >
          {score}
          <small className="text-[20px] font-semibold" style={{ color: 'var(--muted)' }}>
            /10
          </small>
        </div>

        <div
          className="mt-3 mb-5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm font-semibold tabular-nums"
          style={{ color: 'var(--muted)' }}
        >
          <span>
            Đúng <b style={{ color: 'var(--ok-text)' }}>{correct}</b>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Sai <b style={{ color: 'var(--bad-text)' }}>{wrong}</b>
          </span>
          {unanswered > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>Chưa làm <b>{unanswered}</b></span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className="font-mono">{formatTimer(elapsedSec)}</span>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onReview}
            className="pastel-btn w-full inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold"
            style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
          >
            <OldIcon name="check" bare className="h-3.5 w-3.5" />
            <span>Xem lại bài làm</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="pastel-btn w-full inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold"
            style={{ backgroundColor: 'var(--indigo-bg)', color: 'var(--indigo-text)' }}
          >
            <OldIcon name="restart" onBrand className="h-6 w-6" />
            <span>Làm lại bài thi</span>
          </button>

          {redoCount > 0 && (
            <button
              type="button"
              onClick={onRedoWrong}
              className="pastel-btn w-full inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold"
              style={{ backgroundColor: 'var(--amber-bg)', color: 'var(--amber-text)' }}
            >
              <OldIcon name="redo" onBrand className="h-6 w-6" />
              <span>Làm lại câu sai ({redoCount})</span>
            </button>
          )}

          <button
            type="button"
            onClick={onExit}
            className="pastel-btn w-full inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold"
            style={{ backgroundColor: 'var(--slate-bg)', color: 'var(--slate-text)' }}
          >
            <OldIcon name="exit" onBrand className="h-6 w-6" />
            <span>Thoát</span>
          </button>
        </div>
      </div>
    </div>
  );
};
