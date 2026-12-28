'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { driver, type DriveStep, type Driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import { createClient } from '@/lib/supabase/client';
import { useCsc } from '@/components/csc-provider';
import { getTourIdForPath, TOURS, type TourId } from '@/lib/tours';

interface TourContextValue {
  startTour: (tourId: TourId) => void;
  replayCurrentTour: () => void;
}

const TourContext = createContext<TourContextValue | null>(null);

const MOBILE_QUERY = '(max-width: 1023px)';
const AUTH_EXEMPT_PREFIXES = [
  '/login',
  '/admin/login',
  '/forgot-password',
  '/reset-password',
  '/account/change-password',
  '/account/confirm-student-number',
  '/privacy',
];

function setMobileNav(open: boolean) {
  window.dispatchEvent(new CustomEvent('csc:tour-mobile-nav', { detail: { open } }));
}

function isElementVisible(el: Element): boolean {
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

export function TourProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { currentProfile, privacyAcknowledged, loading } = useCsc();
  const driverRef = useRef<Driver | null>(null);
  const autoCheckedRef = useRef<Set<TourId>>(new Set());

  const persistTourState = useCallback(async (tourId: TourId, skipped: boolean) => {
    const supabase = createClient();
    if (!supabase) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from('user_tours').upsert(
      {
        user_id: user.id,
        tour_id: tourId,
        completed_at: new Date().toISOString(),
        skipped,
      },
      { onConflict: 'user_id,tour_id' }
    );
  }, []);

  const destroyActiveTour = useCallback(() => {
    if (driverRef.current) {
      driverRef.current.destroy();
      driverRef.current = null;
    }
    setMobileNav(false);
  }, []);

  const startTour = useCallback(
    (tourId: TourId) => {
      const config = TOURS[tourId];
      if (!config) return;

      destroyActiveTour();

      const isMobile = window.matchMedia(MOBILE_QUERY).matches;
      const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const needsSidebarOpen = isMobile && config.steps.some((s) => s.mobileOpenSidebar);

      if (needsSidebarOpen) {
        setMobileNav(true);
      }

      const launch = () => {
        const eligibleSteps = config.steps.filter((step) => {
          if (
            step.requiredRole &&
            (currentProfile === 'NO_ACCESS' || !step.requiredRole.includes(currentProfile))
          ) {
            return false;
          }
          const el = document.querySelector(step.selector);
          if (!el) return false;
          return isElementVisible(el);
        });

        if (eligibleSteps.length === 0) {
          if (needsSidebarOpen) setMobileNav(false);
          return;
        }

        const total = eligibleSteps.length;
        let finishedNormally = false;
        let skipped = false;

        const driverSteps: DriveStep[] = eligibleSteps.map((step, index) => ({
          element: step.selector,
          popover: {
            title: step.title,
            description: step.description,
            progressText: `${index + 1} of ${total}`,
            nextBtnText: index === total - 1 ? 'Done' : 'Next',
            prevBtnText: 'Prev',
            showButtons: index === 0 ? ['next', 'close'] : ['previous', 'next', 'close'],
            onPrevClick: () => {
              const prevStep = eligibleSteps[index - 1];
              if (isMobile && prevStep) {
                setMobileNav(Boolean(prevStep.mobileOpenSidebar));
                window.setTimeout(() => driverRef.current?.movePrevious(), 60);
              } else {
                driverRef.current?.movePrevious();
              }
            },
            onNextClick: () => {
              if (index === total - 1) {
                finishedNormally = true;
                driverRef.current?.destroy();
                return;
              }
              const nextStep = eligibleSteps[index + 1];
              if (isMobile && nextStep) {
                setMobileNav(Boolean(nextStep.mobileOpenSidebar));
                window.setTimeout(() => driverRef.current?.moveNext(), 60);
              } else {
                driverRef.current?.moveNext();
              }
            },
            onCloseClick: () => {
              skipped = true;
              driverRef.current?.destroy();
            },
          },
        }));

        const d = driver({
          animate: !prefersReducedMotion,
          smoothScroll: !prefersReducedMotion,
          allowClose: true,
          allowKeyboardControl: true,
          overlayOpacity: 0.55,
          stagePadding: 6,
          stageRadius: 12,
          showProgress: true,
          progressText: '{{current}} of {{total}}',
          nextBtnText: 'Next',
          prevBtnText: 'Prev',
          doneBtnText: 'Done',
          popoverClass: 'csc-driver-popover',
          onPopoverRender: (popover) => {
            if (popover.closeButton) {
              popover.closeButton.textContent = 'Skip tutorial';
              popover.closeButton.setAttribute('aria-label', 'Skip tutorial');
            }
          },
          onDestroyed: () => {
            driverRef.current = null;
            setMobileNav(false);
            if (finishedNormally) {
              void persistTourState(tourId, false);
            } else {
              void persistTourState(tourId, skipped || !finishedNormally);
            }
          },
          steps: driverSteps,
        });

        driverRef.current = d;
        const firstStep = eligibleSteps[0];
        if (isMobile && firstStep && !firstStep.mobileOpenSidebar) {
          setMobileNav(false);
        }
        d.drive();
      };

      if (needsSidebarOpen) {
        window.setTimeout(launch, 120);
      } else {
        window.setTimeout(launch, 200);
      }
    },
    [currentProfile, destroyActiveTour, persistTourState]
  );

  const replayCurrentTour = useCallback(() => {
    const tourId = getTourIdForPath(pathname) ?? 'welcome';
    startTour(tourId);
  }, [pathname, startTour]);

  useEffect(() => {
    if (loading || privacyAcknowledged !== true) return;
    if (AUTH_EXEMPT_PREFIXES.some((p) => pathname.startsWith(p))) return;

    const tourId = getTourIdForPath(pathname);
    if (!tourId || autoCheckedRef.current.has(tourId)) return;
    autoCheckedRef.current.add(tourId);

    let cancelled = false;
    (async () => {
      const supabase = createClient();
      if (!supabase) return;
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || cancelled) return;

      const { data, error } = await supabase
        .from('user_tours')
        .select('tour_id')
        .eq('user_id', user.id)
        .eq('tour_id', tourId)
        .maybeSingle();

      if (cancelled || error || data) return;
      startTour(tourId);
    })();

    return () => {
      cancelled = true;
    };
  }, [loading, privacyAcknowledged, pathname, startTour]);

  useEffect(() => {
    return () => {
      destroyActiveTour();
    };
  }, [destroyActiveTour]);

  return (
    <TourContext.Provider value={{ startTour, replayCurrentTour }}>
      {children}
    </TourContext.Provider>
  );
}

export function useTour() {
  const ctx = useContext(TourContext);
  if (!ctx) {
    return {
      startTour: () => {},
      replayCurrentTour: () => {},
    };
  }
  return ctx;
}
