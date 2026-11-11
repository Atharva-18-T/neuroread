import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * The focus ruler (brief section 4.12).
 *
 * A tinted band that sits behind one line at a time. It follows the sentence
 * being spoken, and otherwise moves with the arrow keys — the brief requires
 * it to be operable from the keyboard, which rules out the common
 * follow-the-mouse implementation as the only way to drive it.
 *
 * Purely decorative to assistive technology: it conveys nothing a screen
 * reader user needs, and announcing a moving band would be noise.
 */

export interface ReadingRulerProps {
  containerRef: React.RefObject<HTMLElement>;
  enabled: boolean;
  heightPx: number;
  opacity: number;
  tint: string;
  /** Element the ruler should snap to, when speech moves on. */
  followSelector: string | null;
}

const STEP_PX = 28;

export function ReadingRuler({
  containerRef,
  enabled,
  heightPx,
  opacity,
  tint,
  followSelector,
}: ReadingRulerProps) {
  const [top, setTop] = useState(0);
  const manuallyMoved = useRef(false);

  // Snap to whatever is being spoken, unless the reader has taken over.
  useEffect(() => {
    if (!enabled || !followSelector || manuallyMoved.current) return;

    const container = containerRef.current;
    const target = container?.querySelector<HTMLElement>(followSelector);
    if (!container || !target) return;

    const offset =
      target.getBoundingClientRect().top -
      container.getBoundingClientRect().top +
      container.scrollTop;
    setTop(Math.max(0, offset - (heightPx - target.offsetHeight) / 2));
  }, [containerRef, enabled, followSelector, heightPx]);

  const move = useCallback(
    (delta: number) => {
      manuallyMoved.current = true;
      const limit = containerRef.current?.scrollHeight ?? 0;
      setTop((current) => Math.max(0, Math.min(current + delta, Math.max(0, limit - heightPx))));
    },
    [containerRef, heightPx],
  );

  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (event: KeyboardEvent) => {
      // Only when the reader is not typing into something.
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;

      if (event.key === 'ArrowDown') {
        move(STEP_PX);
        event.preventDefault();
      } else if (event.key === 'ArrowUp') {
        move(-STEP_PX);
        event.preventDefault();
      } else if (event.key === 'Escape') {
        // Hand the ruler back to the speech position.
        manuallyMoved.current = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, move]);

  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top,
        height: heightPx,
        background: tint,
        opacity,
        pointerEvents: 'none',
        borderRadius: 4,
        transition: 'top 120ms ease',
      }}
    />
  );
}
