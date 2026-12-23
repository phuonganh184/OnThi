import React, { useEffect, useRef, useState } from 'react';
import type { DialogConfig } from '../types/quiz';
import { OldIcon } from './OldIcons';

interface DialogModalProps {
  config: DialogConfig | null;
  onResolve: (value: string | boolean | null) => void;
}

export const DialogModal: React.FC<DialogModalProps> = ({ config, onResolve }) => {
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (config && config.inputValue !== undefined) {
      setInput(config.inputValue);
      const t = window.setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 40);
      return () => window.clearTimeout(t);
    }
  }, [config]);

  useEffect(() => {
    if (!config) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onResolve(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [config, onResolve]);

  if (!config) return null;

  const isPrompt = config.inputValue !== undefined;

  const handleConfirm = () => {
    if (isPrompt) onResolve(input);
    else onResolve(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[3px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onResolve(null);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-[380px] max-h-[90dvh] overflow-y-auto rounded-[24px] sm:rounded-[28px] border-2 p-5 sm:p-6 shadow-2xl animate-fade-in"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)', color: 'var(--text)' }}
      >
        <h3 className="flex items-center gap-2 font-display text-[19px] font-bold">
          {config.danger ? (
            <OldIcon name="trash" className="h-7 w-7" />
          ) : isPrompt ? (
            <OldIcon name="pencil" className="h-7 w-7" />
          ) : (
            <OldIcon name="restart" className="h-7 w-7" />
          )}
          <span>{config.title}</span>
        </h3>
        {config.message && (
          <p className="mt-2 text-sm leading-relaxed break-words" style={{ color: 'var(--muted)' }}>
            {config.message}
          </p>
        )}
        {isPrompt && (
          <input
            ref={inputRef}
            type="text"
            maxLength={120}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleConfirm();
            }}
            className="mt-4 w-full rounded-[14px] border-2 px-3.5 py-2.5 text-sm font-semibold focus:outline-none"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--line)',
              color: 'var(--text)',
            }}
          />
        )}
        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => onResolve(null)}
            className="rounded-full border-2 px-4 py-2 text-sm font-bold whitespace-nowrap"
            style={{
              backgroundColor: 'transparent',
              borderColor: 'var(--line)',
              color: 'var(--text)',
            }}
          >
            {config.cancelText || 'Hủy'}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="pastel-btn rounded-full px-5 py-2 text-sm font-bold whitespace-nowrap"
            style={{
              backgroundColor: config.danger ? 'var(--bad)' : 'var(--brand)',
              color: config.danger ? '#fff' : 'var(--on-brand)',
            }}
          >
            {config.okText || 'OK'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface ImageZoomModalProps {
  src: string | null;
  onClose: () => void;
}

export const ImageZoomModal: React.FC<ImageZoomModalProps> = ({ src, onClose }) => {
  useEffect(() => {
    if (!src) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [src, onClose]);

  if (!src) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/82 p-4 cursor-zoom-out"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Đóng ảnh"
        className="absolute top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] flex h-10 w-10 items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30 transition-colors"
      >
        <OldIcon name="cross" bare className="h-4 w-4" />
      </button>
      <img
        src={src}
        alt="Ảnh phóng to"
        referrerPolicy="no-referrer"
        className="max-h-[90vh] max-w-[92vw] rounded-[12px] bg-white object-contain shadow-2xl"
      />
    </div>
  );
};
