import React, { useRef, useState } from 'react';
import type { ExamRecord } from '../types/quiz';
import { formatSavedTime, readProgress } from '../lib/storage';
import { OldIcon, ThemeSvg, TomatoMascot } from './OldIcons';

interface LibraryViewProps {
  library: ExamRecord[];
  isDark: boolean;
  onToggleTheme: () => void;
  onUploadFile: (file: File) => void;
  uploadError: string | null;
  isUploading: boolean;
  onOpenExam: (id: string) => void;
  onRenameExam: (id: string) => void;
  onDeleteExam: (id: string) => void;
  onTrySample: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  library,
  isDark,
  onToggleTheme,
  onUploadFile,
  uploadError,
  isUploading,
  onOpenExam,
  onRenameExam,
  onDeleteExam,
  onTrySample,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [activeTab, setActiveTab] = useState<'library' | 'guide'>('library');

  const triggerUpload = () => inputRef.current?.click();

  const handleFiles = (files: FileList | null) => {
    if (!files || !files.length) return;
    onUploadFile(files[0]);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className="min-h-screen flex flex-col">
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {/* Top header with original tomato mascot & graduation cap */}
      <header
        className="sticky top-0 z-30 border-b-2 safe-top safe-x"
        style={{ backgroundColor: 'var(--head)', borderColor: 'var(--line)' }}
      >
        <div className="mx-auto flex h-14 sm:h-16 max-w-[1160px] items-center justify-between gap-2.5 sm:gap-8 px-3.5 sm:px-6">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('library');
            }}
            className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5 font-display text-[17px] sm:text-[19px] font-bold tracking-tight"
            style={{ color: 'var(--text)' }}
          >
            <TomatoMascot size="sm" className="h-[30px] w-[32px] sm:h-[34px] sm:w-[36px]" />
            <span className="truncate">
              <span className="sm:hidden">Ôn Thi Trắc Nghiệm</span>
              <span className="hidden sm:inline">Hệ Thống Ôn Thi Trắc Nghiệm</span>
            </span>
            <span className="hidden sm:inline-flex shrink-0">
              <OldIcon name="grad" className="h-[26px] w-[26px]" />
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-bold shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('library')}
              className="whitespace-nowrap shrink-0 transition-opacity hover:opacity-80"
              style={{
                color: activeTab === 'library' ? 'var(--on-brand)' : 'var(--muted)',
                textDecoration: activeTab === 'library' ? 'underline' : 'none',
                textUnderlineOffset: '8px',
                textDecorationThickness: '2.5px',
                textDecorationColor: 'var(--brand)',
              }}
            >
              Mục lục đề
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('guide')}
              className="whitespace-nowrap shrink-0 transition-opacity hover:opacity-80"
              style={{
                color: activeTab === 'guide' ? 'var(--on-brand)' : 'var(--muted)',
                textDecoration: activeTab === 'guide' ? 'underline' : 'none',
                textUnderlineOffset: '8px',
                textDecorationThickness: '2.5px',
                textDecorationColor: 'var(--brand)',
              }}
            >
              Định dạng Word
            </button>
          </nav>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Đổi giao diện sáng/tối"
            title="Đổi giao diện sáng/tối"
            className="pastel-btn flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full border-2"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--line)',
              color: 'var(--text)',
            }}
          >
            <ThemeSvg isDark={isDark} />
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1160px] flex-1 safe-x px-3.5 sm:px-6 pt-4 sm:pt-7 lg:pt-9 pb-[calc(1.75rem+env(safe-area-inset-bottom,0px))]">
        {/* Mobile tabs */}
        <div
          className="mb-4 grid grid-cols-2 md:hidden items-center gap-1 rounded-full border-2 p-1 w-full sm:w-fit"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('library')}
            className="px-4 py-2 text-[13px] font-bold rounded-full whitespace-nowrap transition-colors"
            style={{
              backgroundColor: activeTab === 'library' ? 'var(--brand)' : 'transparent',
              color: activeTab === 'library' ? 'var(--on-brand)' : 'var(--muted)',
            }}
          >
            Mục lục đề
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('guide')}
            className="px-4 py-2 text-[13px] font-bold rounded-full whitespace-nowrap transition-colors"
            style={{
              backgroundColor: activeTab === 'guide' ? 'var(--brand)' : 'transparent',
              color: activeTab === 'guide' ? 'var(--on-brand)' : 'var(--muted)',
            }}
          >
            Định dạng Word
          </button>
        </div>

        {activeTab === 'library' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
            {/* Left column: Exam Library */}
            <section className="lg:col-span-8 pastel-card rounded-[22px] sm:rounded-[26px] p-4 sm:p-6">
              <div className="mb-4 sm:mb-5 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                <h2 className="flex items-center gap-2 sm:gap-2.5 font-display text-[18px] sm:text-xl font-bold" style={{ color: 'var(--text)' }}>
                  <OldIcon name="book" className="h-7 w-7 sm:h-8 sm:w-8" />
                  <span>Mục lục đề thi</span>
                </h2>
                <span className="text-[13px] sm:text-sm font-semibold tabular-nums" style={{ color: 'var(--muted)' }}>
                  {library.length} đề đã lưu
                </span>
              </div>

              {library.length === 0 ? (
                <div className="py-4 sm:py-8 text-center">
                  <div className="hidden lg:block mb-3">
                    <TomatoMascot size="md" className="mx-auto" />
                  </div>
                  <p className="font-display text-[17px] sm:text-lg font-bold leading-snug" style={{ color: 'var(--text)' }}>
                    Chưa có đề nào hết á!
                  </p>
                  <p className="mt-1.5 max-w-md mx-auto text-[13.5px] sm:text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                    Thêm file Word{' '}
                    <span className="lg:hidden">bên dưới</span>
                    <span className="hidden lg:inline">bên cạnh</span>{' '}
                    để bắt đầu, hoặc mở thử đề mẫu để trải nghiệm ngay.
                  </p>
                  <div className="mt-4 sm:mt-5 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                    <button
                      type="button"
                      onClick={triggerUpload}
                      className="hidden lg:inline-flex pastel-btn items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold whitespace-nowrap"
                      style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                    >
                      <span>Chọn file .docx</span>
                    </button>
                    <button
                      type="button"
                      onClick={onTrySample}
                      className="pastel-btn inline-flex items-center justify-center gap-2 rounded-full border-2 px-5 py-2.5 text-[13.5px] sm:text-sm font-bold whitespace-nowrap"
                      style={{
                        backgroundColor: 'var(--stat-bg)',
                        borderColor: 'var(--line)',
                        color: 'var(--text)',
                      }}
                    >
                      <OldIcon name="play" className="h-6 w-6" />
                      <span>Mở đề mẫu</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {library.map((exam) => {
                    const prog = readProgress(exam.id);
                    const total = exam.questions.length;
                    const validProg = prog && Array.isArray(prog.q) && prog.q.length === total;
                    const answered = validProg
                      ? prog.q.filter((entry) => entry[1] !== null).length
                      : 0;
                    const correct = validProg
                      ? prog.q.filter((entry) => entry[1] === true).length
                      : 0;
                    const flagged = validProg
                      ? prog.q.filter((entry) => !!entry[3]).length
                      : 0;
                    const scopeLen =
                      validProg && Array.isArray(prog.current) && prog.current.length > 0
                        ? prog.current.length
                        : total;
                    const savedPos =
                      validProg &&
                      typeof prog.currentPos === 'number' &&
                      prog.currentPos >= 0 &&
                      prog.currentPos < scopeLen
                        ? prog.currentPos
                        : 0;
                    const isSubmitted = validProg && !!prog.submitted;
                    const isShuffled = validProg && !!prog.shuffleQuestions;
                    const savedTime = validProg ? formatSavedTime(prog.updatedAt) : '';
                    const hasProgress =
                      validProg && (answered > 0 || flagged > 0 || savedPos > 0 || isSubmitted);
                    const pct = total ? Math.round((answered / total) * 100) : 0;
                    const dateStr = new Date(exam.date).toLocaleDateString('vi-VN');
                    const openLabel = isSubmitted
                      ? 'Xem lại'
                      : hasProgress
                      ? 'Tiếp tục'
                      : 'Mở';

                    return (
                      <article
                        key={exam.id}
                        className="rounded-[20px] border-2 p-4 transition-colors"
                        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                          <div className="min-w-0 flex-1">
                            <h3
                              className="font-display text-[17px] font-bold break-words leading-snug"
                              style={{ color: 'var(--text)' }}
                            >
                              {exam.name}
                            </h3>
                            <div
                              className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] font-semibold tabular-nums"
                              style={{ color: 'var(--muted)' }}
                            >
                              <span>{total} câu</span>
                              <span aria-hidden="true">·</span>
                              <span>{dateStr}</span>
                              {answered > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>Đã làm {answered}/{total} ({pct}%)</span>
                                  <span aria-hidden="true">·</span>
                                  <span style={{ color: 'var(--ok-text)' }}>Đúng {correct}</span>
                                </>
                              )}
                              {!isSubmitted && hasProgress && savedPos > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>Đang ở câu {savedPos + 1}/{scopeLen}</span>
                                </>
                              )}
                              {isShuffled && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>Đã đảo câu</span>
                                </>
                              )}
                              {hasProgress && savedTime && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>Lưu {savedTime}</span>
                                </>
                              )}
                            </div>
                            {answered > 0 && (
                              <div
                                className="mt-2.5 h-2 w-full max-w-sm rounded-full overflow-hidden"
                                style={{ backgroundColor: 'var(--stat-bg)' }}
                              >
                                <div
                                  className="h-full w-full rounded-full transition-transform duration-200 origin-left"
                                  style={{
                                    backgroundColor: 'var(--brand)',
                                    transform: `scaleX(${pct / 100})`,
                                  }}
                                />
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
                            <button
                              type="button"
                              onClick={() => onOpenExam(exam.id)}
                              className="pastel-btn flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] sm:text-sm font-bold whitespace-nowrap"
                              style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                            >
                              <OldIcon name="play" onBrand className="h-5 w-5 sm:h-6 sm:w-6" />
                              <span>{openLabel}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRenameExam(exam.id)}
                              className="inline-flex items-center justify-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-[13px] sm:text-sm font-semibold whitespace-nowrap transition-colors hover:opacity-85"
                              style={{
                                backgroundColor: 'transparent',
                                borderColor: 'var(--line)',
                                color: 'var(--text)',
                              }}
                            >
                              <OldIcon name="pencil" className="h-5 w-5 sm:h-6 sm:w-6" />
                              <span>Đổi tên</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteExam(exam.id)}
                              className="inline-flex items-center justify-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-[13px] sm:text-sm font-semibold whitespace-nowrap transition-colors hover:opacity-85"
                              style={{
                                backgroundColor: 'transparent',
                                borderColor: 'var(--line)',
                                color: 'var(--bad-text)',
                              }}
                            >
                              <OldIcon name="trash" className="h-5 w-5 sm:h-6 sm:w-6" />
                              <span>Xóa</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Right column: Original cute dashed upload box */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  handleFiles(e.dataTransfer.files);
                }}
                className="rounded-[22px] sm:rounded-[24px] border-[2.5px] border-dashed p-5 sm:p-6 text-center transition-colors"
                style={{
                  borderColor: 'var(--brand)',
                  backgroundColor: dragging ? 'var(--stat-bg)' : 'var(--hover)',
                  boxShadow: 'var(--shadow)',
                }}
              >
                <TomatoMascot size="md" className="mx-auto mb-2" />
                <h2 className="font-display text-[17px] sm:text-lg font-bold" style={{ color: 'var(--text)' }}>
                  Thêm đề mới từ file Word nè
                </h2>
                <p className="mt-1.5 text-[13px] font-semibold leading-relaxed" style={{ color: 'var(--muted)' }}>
                  Đáp án đúng được nhận diện qua màu nền highlight xanh lá hoặc dấu * đầu dòng trong file Word
                </p>

                <button
                  type="button"
                  disabled={isUploading}
                  onClick={triggerUpload}
                  className="pastel-btn mt-4 sm:mt-5 w-full rounded-full px-5 py-3 text-[14.5px] sm:text-[15px] font-bold disabled:opacity-60"
                  style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                >
                  {isUploading ? 'Đang đọc file...' : 'Chọn file .docx'}
                </button>

                {library.length > 0 && (
                  <button
                    type="button"
                    onClick={onTrySample}
                    className="mt-3 w-full inline-flex items-center justify-center gap-1.5 text-xs font-bold py-1.5 hover:underline"
                    style={{ color: 'var(--text)' }}
                  >
                    <OldIcon name="star" className="h-5 w-5" />
                    <span>Mở thử đề mẫu có sẵn</span>
                  </button>
                )}

                {uploadError && (
                  <div
                    className="mt-4 rounded-[14px] border-2 p-3 text-left text-xs font-bold leading-relaxed"
                    style={{
                      backgroundColor: 'var(--bad-bg)',
                      borderColor: 'var(--bad-line)',
                      color: 'var(--bad-text)',
                    }}
                  >
                    {uploadError}
                  </div>
                )}
              </div>
            </aside>
          </div>
        ) : (
          <section className="max-w-3xl pastel-card rounded-[22px] sm:rounded-[26px] p-4 sm:p-8">
            <h1 className="flex items-center gap-2 sm:gap-2.5 font-display text-[19px] sm:text-2xl font-bold leading-snug" style={{ color: 'var(--text)' }}>
              <OldIcon name="book" className="h-7 w-7 sm:h-8 sm:w-8" />
              <span>Hướng dẫn định dạng file Word (.docx)</span>
            </h1>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
              Ứng dụng hỗ trợ cả hai định dạng đề thi phổ biến và giữ nguyên hình ảnh minh họa được nhúng trong file Word.
            </p>

            <div className="mt-6 space-y-6">
              <div>
                <h2 className="font-display text-base font-bold" style={{ color: 'var(--text)' }}>
                  1. Định dạng chuẩn (Câu N: và A, B, C, D)
                </h2>
                <pre
                  className="mt-2.5 overflow-x-auto rounded-[16px] border-2 p-4 font-mono text-xs leading-relaxed"
                  style={{
                    backgroundColor: 'var(--stat-bg)',
                    borderColor: 'var(--line)',
                    color: 'var(--text)',
                  }}
                >
{`PHẦN 1. Kiến thức cơ bản
Câu 1: Thủ đô của Việt Nam là thành phố nào?
A. TP. Hồ Chí Minh
*B. Hà Nội
C. Đà Nẵng
D. Hải Phòng
(Ghi chú màu đỏ trong ngoặc sẽ hiện sau khi trả lời)`}
                </pre>
              </div>

              <div>
                <h2 className="font-display text-base font-bold" style={{ color: 'var(--text)' }}>
                  2. Định dạng khối (cách nhau bởi dòng trống)
                </h2>
                <pre
                  className="mt-2.5 overflow-x-auto rounded-[16px] border-2 p-4 font-mono text-xs leading-relaxed"
                  style={{
                    backgroundColor: 'var(--stat-bg)',
                    borderColor: 'var(--line)',
                    color: 'var(--text)',
                  }}
                >
{`Giao thức nào đảm bảo truyền dữ liệu tin cậy?
UDP
*TCP
ICMP
ARP`}
                </pre>
              </div>

              <div className="border-t-2 pt-5 text-sm space-y-2 leading-relaxed" style={{ borderColor: 'var(--line)', color: 'var(--text)' }}>
                <p>
                  <strong>Đáp án đúng:</strong> Dùng màu nền highlight xanh lá (Green) hoặc đặt dấu{' '}
                  <code className="font-mono text-xs px-1.5 py-0.5 rounded" style={{ backgroundColor: 'var(--stat-bg)' }}>*</code>{' '}
                  ngay trước đáp án.
                </p>
                <p>
                  <strong>Khóa đảo đáp án:</strong> Các câu có đáp án dạng &ldquo;Tất cả các đáp án trên&rdquo;, &ldquo;Cả A và B&rdquo; sẽ tự động giữ nguyên thứ tự kể cả khi bật đảo đáp án.
                </p>
                <p>
                  <strong>Lưu trữ riêng tư:</strong> Toàn bộ đề thi và tiến trình làm bài được lưu trực tiếp trên trình duyệt của bạn.
                </p>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
};
