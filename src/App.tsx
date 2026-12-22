import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DialogConfig, ExamRecord, Question, QuizMode, ViewLayout } from './types/quiz';
import { parseDocxFile } from './lib/docxParser';
import {
  SAMPLE_EXAM,
  THEME_KEY,
  applyOrder,
  clearLastExamId,
  getLastExamId,
  hydrateQuestions,
  readLibrary,
  readProgress,
  removeProgress,
  shuffleArray,
  writeLibrary,
  writeProgress,
} from './lib/storage';
import { LibraryView } from './components/LibraryView';
import { QuizWorkspace } from './components/QuizWorkspace';
import { ResultModal } from './components/ResultModal';
import { DialogModal, ImageZoomModal } from './components/DialogModal';

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );
  const [library, setLibrary] = useState<ExamRecord[]>(() => readLibrary());
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Active quiz state
  const [examId, setExamId] = useState<string | null>(null);
  const [examName, setExamName] = useState('');
  const [fullQuestions, setFullQuestions] = useState<Question[]>([]);
  const [activePart, setActivePart] = useState<number>(-1);
  const [currentIndices, setCurrentIndices] = useState<number[]>([]);
  const [currentPos, setCurrentPos] = useState<number>(0);
  const [shuffleEnabled, setShuffleEnabled] = useState(false);
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(false);
  const [mode, setMode] = useState<QuizMode>('study');
  const [layout, setLayout] = useState<ViewLayout>('single');
  const [submitted, setSubmitted] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [resultOpen, setResultOpen] = useState(false);

  // Modals
  const [dialogConfig, setDialogConfig] = useState<DialogConfig | null>(null);
  const dialogResolverRef = useRef<((val: string | boolean | null) => void) | null>(null);
  const [zoomSrc, setZoomSrc] = useState<string | null>(null);
  const saveWarnedRef = useRef(false);
  const resultTimerRef = useRef<number | null>(null);
  const latestStateRef = useRef<{
    examId: string | null;
    fullQuestions: Question[];
    activePart: number;
    currentIndices: number[];
    currentPos: number;
    shuffleEnabled: boolean;
    shuffleQuestions: boolean;
    autoAdvance: boolean;
    mode: QuizMode;
    layout: ViewLayout;
    submitted: boolean;
    elapsedSec: number;
  }>({
    examId: null,
    fullQuestions: [],
    activePart: -1,
    currentIndices: [],
    currentPos: 0,
    shuffleEnabled: false,
    shuffleQuestions: false,
    autoAdvance: false,
    mode: 'study',
    layout: 'single',
    submitted: false,
    elapsedSec: 0,
  });

  const openDialog = useCallback((config: DialogConfig) => {
    return new Promise<string | boolean | null>((resolve) => {
      dialogResolverRef.current = resolve;
      setDialogConfig(config);
    });
  }, []);

  const resolveDialog = useCallback((value: string | boolean | null) => {
    const resolver = dialogResolverRef.current;
    dialogResolverRef.current = null;
    setDialogConfig(null);
    if (resolver) resolver(value);
  }, []);

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      try {
        localStorage.setItem(THEME_KEY, next ? 'dark' : 'light');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const partList = useMemo(() => {
    return Array.from(new Set(fullQuestions.map((q) => q.part).filter(Boolean)));
  }, [fullQuestions]);

  const allScopeIndices = useMemo(() => {
    if (activePart < 0 || activePart >= partList.length) {
      return fullQuestions.map((_, i) => i);
    }
    const targetPart = partList[activePart];
    return fullQuestions
      .map((q, i) => (q.part === targetPart ? i : -1))
      .filter((i) => i >= 0);
  }, [fullQuestions, activePart, partList]);

  const currentQuestions = useMemo(() => {
    return currentIndices.map((idx) => fullQuestions[idx]).filter(Boolean);
  }, [currentIndices, fullQuestions]);

  const allScopeQuestions = useMemo(() => {
    return allScopeIndices.map((idx) => fullQuestions[idx]).filter(Boolean);
  }, [allScopeIndices, fullQuestions]);

  const openExamByRecord = useCallback((record: ExamRecord, id: string | null) => {
    const hydrated = hydrateQuestions(record.questions, false);
    const saved = id ? readProgress(id) : null;
    let nextShuffle = false;
    let nextShuffleQuestions = false;
    let nextAutoAdvance = false;
    let nextPart = -1;
    let nextIndices = hydrated.map((_, i) => i);
    let nextCurrentPos = 0;
    let nextMode: QuizMode = 'study';
    let nextLayout: ViewLayout = 'single';
    let nextElapsed = 0;
    let nextSubmitted = false;
    let restoredQuestions = hydrated;

    if (saved && Array.isArray(saved.q) && saved.q.length === hydrated.length) {
      nextShuffle = !!saved.shuffle;
      nextShuffleQuestions = !!saved.shuffleQuestions;
      nextAutoAdvance = !!saved.autoAdvance;
      nextMode = saved.mode === 'exam' ? 'exam' : 'study';
      nextLayout = saved.layout === 'list' ? 'list' : 'single';
      nextElapsed = typeof saved.elapsedSec === 'number' ? saved.elapsedSec : 0;
      nextSubmitted = !!saved.submitted;
      restoredQuestions = hydrated.map((q, i) => {
        const entry = saved.q[i];
        if (!entry) return q;
        const [order, userAnswer, selectedKey, flagged] = entry;
        const ordered = applyOrder(q, nextShuffle, Array.isArray(order) ? order : undefined);
        return {
          ...ordered,
          userAnswer: userAnswer ?? null,
          selectedKey: selectedKey ?? null,
          flagged: !!flagged,
        };
      });
      const parts = Array.from(new Set(restoredQuestions.map((q) => q.part).filter(Boolean)));
      nextPart = typeof saved.part === 'number' && saved.part < parts.length ? saved.part : -1;
      if (Array.isArray(saved.current) && saved.current.length > 0) {
        const seen = new Set<number>();
        const valid = saved.current.filter((idx) => {
          if (typeof idx !== 'number' || idx < 0 || idx >= restoredQuestions.length || seen.has(idx)) {
            return false;
          }
          seen.add(idx);
          return true;
        });
        if (valid.length > 0) nextIndices = valid;
      }
      if (
        typeof saved.currentPos === 'number' &&
        Number.isInteger(saved.currentPos) &&
        saved.currentPos >= 0 &&
        saved.currentPos < nextIndices.length
      ) {
        nextCurrentPos = saved.currentPos;
      } else {
        const firstUnanswered = nextIndices.findIndex((idx) => restoredQuestions[idx]?.selectedKey === null);
        nextCurrentPos = firstUnanswered >= 0 ? firstUnanswered : 0;
      }
    }

    if (resultTimerRef.current) {
      window.clearTimeout(resultTimerRef.current);
      resultTimerRef.current = null;
    }

    setExamId(id);
    setExamName(record.name);
    setFullQuestions(restoredQuestions);
    setActivePart(nextPart);
    setCurrentIndices(nextIndices);
    setCurrentPos(nextCurrentPos);
    setShuffleEnabled(nextShuffle);
    setShuffleQuestions(nextShuffleQuestions);
    setAutoAdvance(nextAutoAdvance);
    setMode(nextMode);
    setLayout(nextLayout);
    setElapsedSec(nextElapsed);
    setSubmitted(nextSubmitted);
    setResultOpen(false);
    setUploadError(null);
    saveWarnedRef.current = false;
    window.scrollTo({ top: 0 });
  }, []);

  const openExamById = useCallback(
    (id: string) => {
      const record = readLibrary().find((e) => e.id === id);
      if (record) openExamByRecord(record, id);
    },
    [openExamByRecord]
  );

  // Restore last active exam automatically (same behavior as original HTML app)
  const bootedRef = useRef(false);
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    const lastId = getLastExamId();
    if (lastId) {
      openExamById(lastId);
    }
  }, [openExamById]);

  // Keep latest state snapshot synced for synchronous exit flushes
  latestStateRef.current = {
    examId,
    fullQuestions,
    activePart,
    currentIndices,
    currentPos,
    shuffleEnabled,
    shuffleQuestions,
    autoAdvance,
    mode,
    layout,
    submitted,
    elapsedSec,
  };

  const flushProgress = useCallback(() => {
    const s = latestStateRef.current;
    if (!s.examId || s.fullQuestions.length === 0) return true;
    return writeProgress(s.examId, {
      shuffle: s.shuffleEnabled,
      shuffleQuestions: s.shuffleQuestions,
      part: s.activePart,
      current: s.currentIndices,
      currentPos: s.currentPos,
      q: s.fullQuestions.map((q) => [q.order, q.userAnswer, q.selectedKey, !!q.flagged]),
      mode: s.mode,
      layout: s.layout,
      elapsedSec: s.elapsedSec,
      submitted: s.submitted,
      autoAdvance: s.autoAdvance,
      updatedAt: Date.now(),
    });
  }, []);

  // Persist progress whenever exam state changes
  useEffect(() => {
    if (!examId || fullQuestions.length === 0) return;
    const ok = flushProgress();
    if (!ok && !saveWarnedRef.current) {
      saveWarnedRef.current = true;
      void openDialog({
        title: 'Không lưu được tiến trình',
        message: 'Bộ nhớ trình duyệt đầy hoặc bị chặn. Nếu thoát bây giờ, bài đang làm có thể bị mất.',
        okText: 'Đã hiểu',
      });
    }
  }, [
    examId,
    fullQuestions,
    activePart,
    currentIndices,
    currentPos,
    shuffleEnabled,
    shuffleQuestions,
    autoAdvance,
    mode,
    layout,
    submitted,
    elapsedSec,
    flushProgress,
    openDialog,
  ]);

  // Synchronously flush progress when the user leaves, hides, or closes the app/tab
  useEffect(() => {
    const onExit = () => {
      flushProgress();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushProgress();
      }
    };
    window.addEventListener('pagehide', onExit);
    window.addEventListener('beforeunload', onExit);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', onExit);
      window.removeEventListener('beforeunload', onExit);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (resultTimerRef.current) {
        window.clearTimeout(resultTimerRef.current);
      }
    };
  }, [flushProgress]);

  // Live count-up timer during active quiz
  useEffect(() => {
    if (!examId && fullQuestions.length === 0) return;
    if (resultOpen || submitted) return;
    const timer = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [examId, fullQuestions.length, resultOpen, submitted]);

  const handleUploadFile = async (file: File) => {
    setIsUploading(true);
    setUploadError(null);
    try {
      const parsed = await parseDocxFile(file);
      const id = 'e' + Date.now();
      const newRecord: ExamRecord = {
        id,
        name: parsed.name,
        date: Date.now(),
        questions: parsed.questions,
      };
      const nextLib = [...readLibrary(), newRecord];
      const savedOk = writeLibrary(nextLib);
      setLibrary(nextLib);
      openExamByRecord(newRecord, savedOk ? id : null);
    } catch (err) {
      setUploadError(
        err instanceof Error ? 'Lỗi đọc file DOCX: ' + err.message : 'Không đọc được file, hãy thử lại.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleTrySample = () => {
    const sampleId = 'sample_demo';
    const existing = readLibrary().find((e) => e.id === sampleId);
    if (existing) {
      openExamByRecord(existing, sampleId);
      return;
    }
    const sampleRecord: ExamRecord = {
      id: sampleId,
      name: 'Đề mẫu: Kiến thức Lập trình & Cơ sở dữ liệu',
      date: Date.now(),
      questions: SAMPLE_EXAM,
    };
    const nextLib = [sampleRecord, ...readLibrary()];
    const savedOk = writeLibrary(nextLib);
    setLibrary(nextLib);
    openExamByRecord(sampleRecord, savedOk ? sampleId : null);
  };

  const handleRenameExam = async (id: string) => {
    const currentLib = readLibrary();
    const target = currentLib.find((e) => e.id === id);
    if (!target) return;
    const nextName = await openDialog({
      title: 'Đổi tên đề thi',
      inputValue: target.name,
      okText: 'Lưu tên mới',
    });
    if (typeof nextName === 'string' && nextName.trim()) {
      const updated = currentLib.map((e) => (e.id === id ? { ...e, name: nextName.trim() } : e));
      writeLibrary(updated);
      setLibrary(updated);
      if (examId === id) setExamName(nextName.trim());
    }
  };

  const handleDeleteExam = async (id: string) => {
    const currentLib = readLibrary();
    const target = currentLib.find((e) => e.id === id);
    if (!target) return;
    const confirmed = await openDialog({
      title: 'Xóa đề thi',
      message: `Xóa đề "${target.name}" khỏi mục lục? Toàn bộ tiến trình đã lưu của đề này cũng sẽ bị xóa.`,
      okText: 'Xóa đề',
      danger: true,
    });
    if (!confirmed) return;
    const updated = currentLib.filter((e) => e.id !== id);
    if (writeLibrary(updated)) removeProgress(id);
    setLibrary(updated);
  };

  const handleSelectAnswer = (localIdx: number, choiceKey: string) => {
    const globalIdx = currentIndices[localIdx];
    if (globalIdx === undefined) return;

    setFullQuestions((prev) => {
      const next = prev.map((q, i) => {
        if (i !== globalIdx) return q;
        const isCorrect = q.answer ? choiceKey === q.answer : null;
        return {
          ...q,
          selectedKey: choiceKey,
          userAnswer: isCorrect === null ? false : isCorrect,
        };
      });

      if (mode === 'study' && next.every((q) => q.userAnswer !== null)) {
        if (resultTimerRef.current) window.clearTimeout(resultTimerRef.current);
        resultTimerRef.current = window.setTimeout(() => setResultOpen(true), 420);
      }
      return next;
    });
  };

  const handleToggleFlag = (localIdx: number) => {
    const globalIdx = currentIndices[localIdx];
    if (globalIdx === undefined) return;
    setFullQuestions((prev) =>
      prev.map((q, i) => (i === globalIdx ? { ...q, flagged: !q.flagged } : q))
    );
  };

  const handleChangeMode = (nextMode: QuizMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    if (nextMode === 'study') {
      setSubmitted(false);
    }
  };

  const handleChangePart = (partIdx: number) => {
    setActivePart(partIdx);
    const nextScope =
      partIdx < 0 || partIdx >= partList.length
        ? fullQuestions.map((_, i) => i)
        : fullQuestions
            .map((q, i) => (q.part === partList[partIdx] ? i : -1))
            .filter((i) => i >= 0);
    setCurrentIndices(shuffleQuestions ? shuffleArray(nextScope) : nextScope);
    setCurrentPos(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleShuffle = (on: boolean) => {
    setShuffleEnabled(on);
    setFullQuestions((prev) =>
      prev.map((q) => (q.userAnswer === null ? applyOrder(q, on) : q))
    );
  };

  const shuffleIndicesDistinct = (indices: number[]): number[] => {
    if (indices.length <= 1) return indices.slice();
    let next = shuffleArray(indices);
    if (next.every((v, i) => v === indices[i])) {
      next = shuffleArray(indices);
      if (next.every((v, i) => v === indices[i])) {
        next = [...indices.slice(1), indices[0]];
      }
    }
    return next;
  };

  const handleToggleShuffleQuestions = (on: boolean) => {
    setShuffleQuestions(on);
    if (on) {
      setCurrentIndices((prev) => shuffleIndicesDistinct(prev));
      setCurrentPos(0);
    } else {
      const activeGlobal = currentIndices[currentPos];
      const sorted = [...currentIndices].sort((a, b) => a - b);
      setCurrentIndices(sorted);
      const nextPos = sorted.indexOf(activeGlobal);
      setCurrentPos(nextPos >= 0 ? nextPos : 0);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReshuffleQuestions = () => {
    setCurrentIndices((prev) => shuffleIndicesDistinct(prev));
    setCurrentPos(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRedoWrong = (fromResult = false) => {
    const baseIndices = fromResult ? fullQuestions.map((_, i) => i) : currentIndices;
    const redoIndices = baseIndices
      .filter((idx) => fullQuestions[idx]?.userAnswer !== true)
      .sort((a, b) => a - b);
    if (redoIndices.length === 0) return;

    if (fromResult) {
      setActivePart(-1);
    }

    const redoSet = new Set(redoIndices);
    setFullQuestions((prev) =>
      prev.map((q, i) => {
        if (!redoSet.has(i)) return q;
        return applyOrder(
          { ...q, userAnswer: null, selectedKey: null },
          shuffleEnabled
        );
      })
    );
    setCurrentIndices(shuffleQuestions ? shuffleArray(redoIndices) : redoIndices);
    setCurrentPos(0);
    setSubmitted(false);
    setResultOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const doRestart = (fullReset: boolean) => {
    const targetIndices = fullReset ? fullQuestions.map((_, i) => i) : allScopeIndices;
    const targetSet = new Set(targetIndices);
    if (fullReset) setActivePart(-1);

    setFullQuestions((prev) =>
      prev.map((q, i) => {
        if (!targetSet.has(i)) return q;
        return applyOrder(
          { ...q, userAnswer: null, selectedKey: null, flagged: false },
          shuffleEnabled
        );
      })
    );
    setCurrentIndices(shuffleQuestions ? shuffleArray(targetIndices) : targetIndices);
    setCurrentPos(0);
    setElapsedSec(0);
    setSubmitted(false);
    setResultOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRestartExam = async () => {
    const hasAnswered = allScopeQuestions.some((q) => q.selectedKey !== null);
    if (hasAnswered) {
      const yes = await openDialog({
        title: 'Làm lại bài thi',
        message: 'Làm lại toàn bộ bài thi từ đầu? Kết quả hiện tại sẽ bị xóa.',
        okText: 'Làm lại',
      });
      if (!yes) return;
    }
    doRestart(false);
  };

  const handleSubmitExam = () => {
    if (mode === 'exam' && !submitted) {
      setSubmitted(true);
    }
    setResultOpen(true);
  };

  const handleBackToLibrary = () => {
    if (resultTimerRef.current) {
      window.clearTimeout(resultTimerRef.current);
      resultTimerRef.current = null;
    }
    flushProgress();
    clearLastExamId();
    setExamId(null);
    setFullQuestions([]);
    setCurrentIndices([]);
    setCurrentPos(0);
    setResultOpen(false);
    setLibrary(readLibrary());
    window.scrollTo({ top: 0 });
  };

  const resultStats = useMemo(() => {
    const total = fullQuestions.length;
    const correct = fullQuestions.filter((q) => q.userAnswer === true).length;
    const wrong = fullQuestions.filter((q) => q.userAnswer === false).length;
    const unanswered = fullQuestions.filter((q) => q.selectedKey === null).length;
    return { total, correct, wrong, unanswered };
  }, [fullQuestions]);

  const inQuiz = fullQuestions.length > 0;

  return (
    <>
      {inQuiz ? (
        <QuizWorkspace
          examName={examName}
          questions={currentQuestions}
          allScopeQuestions={allScopeQuestions}
          partList={partList}
          activePart={activePart}
          mode={mode}
          layout={layout}
          submitted={submitted}
          currentIndex={currentPos}
          onChangeCurrentIndex={setCurrentPos}
          shuffleEnabled={shuffleEnabled}
          shuffleQuestions={shuffleQuestions}
          autoAdvance={autoAdvance}
          elapsedSec={elapsedSec}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          onBackToLibrary={handleBackToLibrary}
          onSelectAnswer={handleSelectAnswer}
          onToggleFlag={handleToggleFlag}
          onChangeMode={handleChangeMode}
          onChangeLayout={setLayout}
          onChangePart={handleChangePart}
          onToggleShuffle={handleToggleShuffle}
          onToggleShuffleQuestions={handleToggleShuffleQuestions}
          onReshuffleQuestions={handleReshuffleQuestions}
          onToggleAutoAdvance={setAutoAdvance}
          onSubmitExam={handleSubmitExam}
          onRedoWrong={() => handleRedoWrong(false)}
          onRestartExam={handleRestartExam}
          onZoomImage={setZoomSrc}
          modalOpen={resultOpen || !!dialogConfig || !!zoomSrc}
        />
      ) : (
        <LibraryView
          library={library}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          onUploadFile={handleUploadFile}
          uploadError={uploadError}
          isUploading={isUploading}
          onOpenExam={openExamById}
          onRenameExam={handleRenameExam}
          onDeleteExam={handleDeleteExam}
          onTrySample={handleTrySample}
        />
      )}

      <ResultModal
        open={resultOpen}
        examName={examName}
        total={resultStats.total}
        correct={resultStats.correct}
        wrong={resultStats.wrong}
        unanswered={resultStats.unanswered}
        elapsedSec={elapsedSec}
        onReview={() => setResultOpen(false)}
        onRedoWrong={() => handleRedoWrong(true)}
        onRestart={() => doRestart(true)}
        onExit={handleBackToLibrary}
      />

      <DialogModal config={dialogConfig} onResolve={resolveDialog} />
      <ImageZoomModal src={zoomSrc} onClose={() => setZoomSrc(null)} />
    </>
  );
}
