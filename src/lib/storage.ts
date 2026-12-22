import type { ExamRecord, Question, RawQuestion, SavedProgress } from '../types/quiz';

export const LIB_KEY = 'onthi_library_v2';
export const OLD_KEY = 'onthi_question_bank_v1';
export const PROG_KEY = 'onthi_progress_v1_';
export const LAST_KEY = 'onthi_last_exam';
export const THEME_KEY = 'theme';

export function readLibrary(): ExamRecord[] {
  try {
    let lib = JSON.parse(localStorage.getItem(LIB_KEY) || 'null') as ExamRecord[] | null;
    if (!Array.isArray(lib)) {
      lib = [];
      const old = JSON.parse(localStorage.getItem(OLD_KEY) || 'null') as RawQuestion[] | null;
      if (Array.isArray(old) && old.length) {
        lib.push({ id: 'old', name: 'Đề đã lưu trước đó', date: Date.now(), questions: old });
      }
      localStorage.setItem(LIB_KEY, JSON.stringify(lib));
      localStorage.removeItem(OLD_KEY);
    }
    return lib;
  } catch {
    return [];
  }
}

export function writeLibrary(lib: ExamRecord[]): boolean {
  try {
    localStorage.setItem(LIB_KEY, JSON.stringify(lib));
    return true;
  } catch {
    return false;
  }
}

export function readProgress(examId: string): SavedProgress | null {
  try {
    const raw = localStorage.getItem(PROG_KEY + examId);
    if (!raw) return null;
    return JSON.parse(raw) as SavedProgress;
  } catch {
    return null;
  }
}

export function writeProgress(examId: string, progress: SavedProgress): boolean {
  try {
    localStorage.setItem(PROG_KEY + examId, JSON.stringify(progress));
    localStorage.setItem(LAST_KEY, examId);
    return true;
  } catch {
    return false;
  }
}

export function removeProgress(examId: string) {
  try {
    localStorage.removeItem(PROG_KEY + examId);
  } catch {
    // ignore
  }
}

export function getLastExamId(): string | null {
  try {
    return localStorage.getItem(LAST_KEY);
  } catch {
    return null;
  }
}

export function clearLastExamId() {
  try {
    localStorage.removeItem(LAST_KEY);
  } catch {
    // ignore
  }
}

export function stripImg(t: string): string {
  return t.replace(/\[\[IMG:[^\]]+\]\]/g, '');
}

export function hasChoiceReference(choices: string[]): boolean {
  const re = /(tất cả|các đáp án|các ý trên|đều đúng|đều sai|không có đáp án)/i;
  const re2 = /(\b[A-Z]\s*([Vv]à|,|&|[Hh]oặc)\s*[A-Z]\b|\b[Cc]ả\s+[A-Z]\b)/;
  return choices.some((c) => {
    const t = stripImg(c).replace(/^[A-Z]\.\s*/, '');
    return re.test(t) || re2.test(t);
  });
}

export function applyOrder(q: Question, shuffleEnabled: boolean, savedOrder?: number[]): Question {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const order = savedOrder ? savedOrder.slice() : q.orig.choices.map((_, i) => i);

  if (!savedOrder && shuffleEnabled && !q.lockOrder) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
  }

  const items = order
    .filter((i) => i >= 0 && i < q.orig.choices.length)
    .map((i) => q.orig.choices[i])
    .map((c) => ({
      key: c.trim().charAt(0).toUpperCase(),
      body: c.replace(/^[A-Z]\.\s*/, ''),
    }));

  const choices = items.map((it, i) => `${letters[i]}. ${it.body}`);
  const idx = items.findIndex((it) => it.key === q.orig.answer);
  const answer = idx >= 0 ? letters[idx] : q.orig.answer;

  return {
    ...q,
    order,
    choices,
    answer,
  };
}

export function hydrateQuestions(rawList: RawQuestion[], shuffleEnabled = false): Question[] {
  return rawList.map((raw) => {
    const orig = { choices: raw.choices.slice(), answer: raw.answer };
    const lockOrder = hasChoiceReference(orig.choices);
    const q: Question = {
      text: raw.text,
      choices: raw.choices.slice(),
      answer: raw.answer,
      note: raw.note || '',
      part: raw.part || '',
      orig,
      order: orig.choices.map((_, i) => i),
      lockOrder,
      userAnswer: null,
      selectedKey: null,
      flagged: false,
    };
    return applyOrder(q, shuffleEnabled);
  });
}

export function formatTimer(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function splitQuestionNumber(text: string): { label: string | null; body: string } {
  const m = text.match(/^(Câu\s+\d+)\s*[:.]?\s*([\s\S]*)$/i);
  if (m) return { label: m[1], body: m[2] };
  return { label: null, body: text };
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function formatSavedTime(timestamp?: number): string {
  if (!timestamp || !Number.isFinite(timestamp)) return '';
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) return `${hh}:${mm}`;
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mo} ${hh}:${mm}`;
}

export const SAMPLE_EXAM: RawQuestion[] = [
  {
    part: 'PHẦN 1. Kiến thức cơ bản',
    text: 'Câu 1: Giao thức nào hoạt động ở tầng Vận chuyển (Transport Layer) và đảm bảo truyền dữ liệu tin cậy theo đúng thứ tự?',
    choices: ['A. UDP', 'B. TCP', 'C. IP', 'D. ICMP'],
    answer: 'B',
    note: 'TCP thiết lập kết nối 3 bước, kiểm soát lỗi và sắp xếp gói tin đúng thứ tự.',
  },
  {
    part: 'PHẦN 1. Kiến thức cơ bản',
    text: 'Câu 2: Trong cơ sở dữ liệu quan hệ, khóa ngoại (Foreign Key) dùng để làm gì?',
    choices: [
      'A. Đảm bảo giá trị duy nhất trong cùng một bảng',
      'B. Tăng tốc độ sắp xếp văn bản tự động',
      'C. Liên kết và đảm bảo toàn vẹn tham chiếu giữa hai bảng',
      'D. Mã hóa dữ liệu nhạy cảm của người dùng',
    ],
    answer: 'C',
    note: 'Khóa ngoại trỏ tới khóa chính (hoặc khóa duy nhất) của bảng khác để duy trì toàn vẹn dữ liệu.',
  },
  {
    part: 'PHẦN 1. Kiến thức cơ bản',
    text: 'Câu 3: Độ phức tạp thời gian trung bình của thuật toán Tìm kiếm nhị phân (Binary Search) trên mảng đã sắp xếp gồm n phần tử là:',
    choices: ['A. O(1)', 'B. O(log n)', 'C. O(n)', 'D. O(n log n)'],
    answer: 'B',
    note: 'Mỗi bước tìm kiếm loại bỏ một nửa không gian tìm kiếm nên độ phức tạp là O(log n).',
  },
  {
    part: 'PHẦN 2. Vận dụng và phân tích',
    text: 'Câu 4: Trong HTTP, mã trạng thái nào cho biết tài nguyên yêu cầu không tồn tại trên máy chủ?',
    choices: ['A. 200 OK', 'B. 301 Moved Permanently', 'C. 404 Not Found', 'D. 500 Internal Server Error'],
    answer: 'C',
    note: 'Nhóm 4xx là lỗi phía client; 404 nghĩa là máy chủ không tìm thấy đường dẫn được yêu cầu.',
  },
  {
    part: 'PHẦN 2. Vận dụng và phân tích',
    text: 'Câu 5: Chọn nhận định đúng về cấu trúc dữ liệu Ngăn xếp (Stack):',
    choices: [
      'A. Hoạt động theo nguyên tắc FIFO (Vào trước, ra trước)',
      'B. Hoạt động theo nguyên tắc LIFO (Vào sau, ra trước)',
      'C. Chỉ cho phép xóa phần tử ở giữa danh sách',
      'D. Không thể cài đặt bằng mảng tĩnh',
    ],
    answer: 'B',
    note: 'Stack đẩy (push) và lấy ra (pop) đều ở cùng một đầu đỉnh (top) theo thứ tự LIFO.',
  },
  {
    part: 'PHẦN 2. Vận dụng và phân tích',
    text: 'Câu 6: Khi phát triển giao diện web, những yếu tố nào giúp cải thiện khả năng tiếp cận (accessibility)?',
    choices: [
      'A. Độ tương phản màu chữ đạt chuẩn',
      'B. Hỗ trợ điều hướng đầy đủ bằng bàn phím',
      'C. Gắn nhãn mô tả (alt) cho hình ảnh minh họa',
      'D. Tất cả các đáp án trên',
    ],
    answer: 'D',
    note: 'Câu này có lựa chọn "Tất cả các đáp án trên" nên hệ thống tự động khóa không đảo đáp án.',
  },
];
