export interface RawQuestion {
  text: string;
  choices: string[];
  answer: string;
  note?: string;
  part?: string;
}

export interface Question extends RawQuestion {
  note: string;
  part: string;
  orig: {
    choices: string[];
    answer: string;
  };
  order: number[];
  lockOrder: boolean;
  userAnswer: boolean | null;
  selectedKey: string | null;
  flagged?: boolean;
}

export interface ExamRecord {
  id: string;
  name: string;
  date: number;
  questions: RawQuestion[];
}

export type QuizMode = 'study' | 'exam';
export type ViewLayout = 'single' | 'list';

export interface SavedProgress {
  shuffle: boolean;
  shuffleQuestions?: boolean;
  part: number;
  current: number[];
  currentPos?: number;
  q: Array<[number[], boolean | null, string | null, boolean?]>;
  mode?: QuizMode;
  layout?: ViewLayout;
  elapsedSec?: number;
  submitted?: boolean;
  autoAdvance?: boolean;
  updatedAt?: number;
}

export interface DialogConfig {
  title: string;
  message?: string;
  inputValue?: string;
  okText?: string;
  cancelText?: string;
  danger?: boolean;
}
