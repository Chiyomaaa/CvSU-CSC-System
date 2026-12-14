'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

const NORMAL_LIMIT_MS = 30 * 60 * 1000; // 30 minutes idle
const REMEMBER_LIMIT_MS = 4 * 60 * 60 * 1000; // "Remember me" sessions: 4 hours idle
const WARN_BEFORE_MS = 2 * 60 * 1000; // warn two minutes before sign-out
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'touchstart', 'scroll'] as const;

function rememberMeOn(): boolean {
  try {
    return document.cookie.split(';').some((c) => c.trim() === 'csc_remember_me=1');
  } catch {
    return false;
  }
}

// Signs the user out after idle time and warns first (UI item 14). Activity resets the timer.
export function IdleTimeout({ onTimeout }: { onTimeout: () => void }) {
  const lastActivity = useRef(0);
  const limitRef = useRef(NORMAL_LIMIT_MS);
  const [warning, setWarning] = useState(false);
  const onTimeoutRef = useRef(onTimeout);

  useEffect(() => {
    onTimeoutRef.current = onTimeout;
  }, [onTimeout]);

  useEffect(() => {
    lastActivity.current = Date.now();
    limitRef.current = rememberMeOn() ? REMEMBER_LIMIT_MS : NORMAL_LIMIT_MS;
    const mark = () => {
      lastActivity.current = Date.now();
    };
    ACTIVITY_EVENTS.forEach((ev) => window.addEventListener(ev, mark, { passive: true }));
    const tick = window.setInterval(() => {
      const idle = Date.now() - lastActivity.current;
      if (idle >= limitRef.current) {
        onTimeoutRef.current();
      } else {
        setWarning(idle >= limitRef.current - WARN_BEFORE_MS);
      }
    }, 10_000);
    return () => {
      ACTIVITY_EVENTS.forEach((ev) => window.removeEventListener(ev, mark));
      window.clearInterval(tick);
    };
  }, []);

  return (
    <Dialog
      open={warning}
      onClose={() => {
        lastActivity.current = Date.now();
        setWarning(false);
      }}
      title="Still there?"
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => onTimeoutRef.current()}>
            Sign out now
          </Button>
          <Button
            onClick={() => {
              lastActivity.current = Date.now();
              setWarning(false);
            }}
          >
            Stay signed in
          </Button>
        </div>
      }
    >
      <p className="text-sm text-slate-700">
        You have been inactive for a while. You will be signed out in about two minutes to protect officer records.
      </p>
    </Dialog>
  );
}
