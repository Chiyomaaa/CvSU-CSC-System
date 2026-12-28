'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CornerDownLeft, Terminal, X } from 'lucide-react';

interface TerminalSearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  prefix?: string;
  shortcutHint?: string;
  className?: string;
  onSubmit?: (value: string) => void;
}

export function TerminalSearch({
  value,
  onChange,
  placeholder = 'search name, student no. or committee...',
  prefix = 'csc@roster:~$',
  shortcutHint = '/',
  className = '',
  onSubmit,
}: TerminalSearchProps) {
  const shouldReduceMotion = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);

  // Press `/` outside inputs to focus the terminal prompt
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if (!isTyping && e.key === shortcutHint && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shortcutHint]);

  return (
    <motion.div
      animate={
        shouldReduceMotion
          ? undefined
          : {
              borderColor: focused ? 'var(--border-strong)' : 'var(--border-color)',
            }
      }
      transition={{ duration: 0.16, ease: 'easeOut' }}
      className={`glass-panel group relative flex items-center gap-2 rounded-[2px] border px-3 py-2 font-mono text-xs transition-colors ${
        focused ? 'bg-[var(--surface-muted)]/85' : 'bg-[var(--surface-muted)]/55'
      } ${className}`}
    >
      {/* Subtle top scanline glow on focus */}
      <motion.span
        aria-hidden="true"
        initial={false}
        animate={
          shouldReduceMotion
            ? { opacity: focused ? 1 : 0 }
            : { opacity: focused ? 1 : 0, scaleX: focused ? 1 : 0.25 }
        }
        transition={{ duration: 0.22, ease: 'easeOut' }}
        className="pointer-events-none absolute inset-x-0 top-0 h-px origin-left bg-gradient-to-r from-cyan-400/70 via-[var(--foreground)]/40 to-transparent"
      />

      <Terminal
        className={`h-3.5 w-3.5 shrink-0 transition-colors ${
          focused ? 'text-cyan-400' : 'text-[var(--muted)]'
        }`}
        aria-hidden="true"
      />

      <span className="hidden shrink-0 select-none text-[11px] text-cyan-400/90 sm:inline">
        {prefix}
      </span>

      <div className="relative flex min-w-0 flex-1 items-center">
        <input
          ref={inputRef}
          type="text"
          value={value}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              if (value) {
                onChange('');
              } else {
                inputRef.current?.blur();
              }
            } else if (e.key === 'Enter' && onSubmit) {
              onSubmit(value);
            }
          }}
          aria-label={placeholder}
          placeholder={placeholder}
          className="w-full min-w-0 bg-transparent font-mono text-xs text-[var(--foreground)] caret-transparent placeholder:text-[var(--muted)] focus:outline-none"
        />

        {/* Animated block cursor when focused & empty (or trailing indicator) */}
        <AnimatePresence>
          {focused && value.length === 0 && (
            <motion.span
              aria-hidden="true"
              initial={shouldReduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              className="terminal-cursor pointer-events-none absolute left-0 ml-[0.5px]"
            />
          )}
        </AnimatePresence>
      </div>

      {/* Clear button when query exists, otherwise shortcut / enter hint */}
      <AnimatePresence mode="wait">
        {value.length > 0 ? (
          <motion.button
            key="clear"
            type="button"
            aria-label="Clear search"
            onClick={() => {
              onChange('');
              inputRef.current?.focus();
            }}
            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.12 }}
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[2px] border border-[var(--border-color)] text-[var(--muted)] hover:border-[var(--border-strong)] hover:text-[var(--foreground)]"
          >
            <X className="h-3 w-3" />
          </motion.button>
        ) : focused ? (
          <motion.span
            key="enter"
            initial={shouldReduceMotion ? false : { opacity: 0, x: 4 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 4 }}
            transition={{ duration: 0.14 }}
            className="hidden shrink-0 items-center gap-1 rounded-[2px] border border-[var(--border-color)] bg-[var(--surface)]/80 px-1.5 py-0.5 text-[10px] text-[var(--muted)] sm:inline-flex"
          >
            <CornerDownLeft className="h-2.5 w-2.5" />
            ESC
          </motion.span>
        ) : (
          <motion.kbd
            key="hint"
            initial={shouldReduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="hidden shrink-0 rounded-[2px] border border-[var(--border-color)] bg-[var(--surface)]/70 px-1.5 py-0.5 text-[10px] text-[var(--muted)] sm:inline-block"
          >
            {shortcutHint}
          </motion.kbd>
        )}
      </AnimatePresence>
    </motion.div>
  );
}