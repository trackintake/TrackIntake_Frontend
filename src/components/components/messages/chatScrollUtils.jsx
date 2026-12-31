import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ArrowUp, ArrowDown, ChevronsDown } from 'lucide-react';

/**
 * Deduplicates and merges incoming message(s) into existing state while
 * preserving the exact `prevMessages` array reference whenever nothing changed.
 * Returning the same reference avoids unnecessary polling re-renders and layout jumps.
 */
export const deduplicateAndMergeMessages = (prevMessages, incoming) => {
  const incomingList = Array.isArray(incoming)
    ? incoming
    : incoming
    ? [incoming]
    : [];
  if (!incomingList.length) return prevMessages;

  let updated = null;
  const ensureCopy = () => {
    if (!updated) updated = [...prevMessages];
    return updated;
  };

  for (const newMsg of incomingList) {
    if (!newMsg || (!newMsg.text && !newMsg.message)) continue;
    const newIdStr = String(newMsg.id ?? '');
    const newText = (newMsg.text || newMsg.message || '').trim();
    const newSenderId = String(newMsg.sender_id || newMsg.sender?.id || '');

    const currentList = updated || prevMessages;
    const existingIndexById = currentList.findIndex(
      (m) =>
        m.id &&
        !String(m.id).startsWith('temp_') &&
        String(m.id) === newIdStr
    );

    if (existingIndexById !== -1) {
      const existing = currentList[existingIndexById];
      const existingText = (existing.text || existing.message || '').trim();
      const hasFieldDiff =
        existingText !== newText ||
        existing.timestamp !== newMsg.timestamp ||
        Boolean(existing.is_read) !== Boolean(newMsg.is_read) ||
        (newMsg.status && existing.status !== newMsg.status);

      if (hasFieldDiff) {
        ensureCopy()[existingIndexById] = { ...existing, ...newMsg };
      }
      continue;
    }

    const tempIndex = currentList.findIndex(
      (m) =>
        String(m.id).startsWith('temp_') &&
        String(m.sender_id || m.sender?.id || '') === newSenderId &&
        (m.text || '').trim() === newText
    );

    if (tempIndex !== -1) {
      ensureCopy()[tempIndex] = { ...newMsg, status: 'sent' };
    } else {
      ensureCopy().push(newMsg);
    }
  }

  if (!updated) return prevMessages;

  const seenIds = new Set();
  const finalMessages = [];
  for (const msg of updated) {
    const idKey = String(msg.id);
    if (!seenIds.has(idKey)) {
      seenIds.add(idKey);
      finalMessages.push(msg);
    }
  }

  return finalMessages.sort(
    (a, b) => new Date(a.timestamp) - new Date(b.timestamp)
  );
};

/**
 * Isolated chat scroll hook that operates strictly on `containerRef`
 * (never scrolling `window` or using `scrollIntoView`), prevents polling
 * re-scrolls when reading history, and provides Up / Down / Latest handlers.
 */
export const useChatScroll = ({
  containerRef,
  messages,
  isLoading,
  currentUserId,
  resetKey,
  nearBottomThreshold = 60,
}) => {
  const isNearBottomRef = useRef(true);
  const userScrolledAwayRef = useRef(false);
  const hasInitialScrolledRef = useRef(false);
  const autoScrollingRef = useRef(false);
  const autoScrollTimerRef = useRef(null);
  const manualUpLockUntilRef = useRef(0);
  const prevSnapshotRef = useRef({ count: 0, lastId: null });

  const [hasUnseenBelow, setHasUnseenBelow] = useState(false);
  const [scrollState, setScrollState] = useState({
    isScrollable: false,
    canScrollUp: false,
    canScrollDown: false,
    nearBottom: true,
  });

  const measureScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;

    const maxScrollTop = Math.max(0, el.scrollHeight - el.clientHeight);
    const distanceFromBottom = Math.max(0, maxScrollTop - el.scrollTop);
    const isScrollable = maxScrollTop > 24;
    const canScrollUp = isScrollable && el.scrollTop > 16;
    const canScrollDown = isScrollable && distanceFromBottom > 16;
    const nearBottom = distanceFromBottom <= nearBottomThreshold;
    const lockActive = Date.now() < manualUpLockUntilRef.current;

    setScrollState((prev) => {
      if (
        prev.isScrollable === isScrollable &&
        prev.canScrollUp === canScrollUp &&
        prev.canScrollDown === canScrollDown &&
        prev.nearBottom === nearBottom
      ) {
        return prev;
      }
      return { isScrollable, canScrollUp, canScrollDown, nearBottom };
    });

    if (!autoScrollingRef.current) {
      if (lockActive) {
        isNearBottomRef.current = false;
        userScrolledAwayRef.current = true;
      } else {
        isNearBottomRef.current = nearBottom;
        if (nearBottom) {
          userScrolledAwayRef.current = false;
          setHasUnseenBelow(false);
        } else if (isScrollable) {
          userScrolledAwayRef.current = true;
        }
      }
    } else if (nearBottom && !lockActive) {
      autoScrollingRef.current = false;
      clearTimeout(autoScrollTimerRef.current);
      isNearBottomRef.current = true;
      userScrolledAwayRef.current = false;
      setHasUnseenBelow(false);
    }
  }, [containerRef, nearBottomThreshold]);

  const cancelAutoScroll = useCallback(() => {
    autoScrollingRef.current = false;
    clearTimeout(autoScrollTimerRef.current);
  }, []);

  const scrollToBottom = useCallback(
    (smooth = true) => {
      const el = containerRef.current;
      if (!el) return;

      manualUpLockUntilRef.current = 0;
      isNearBottomRef.current = true;
      userScrolledAwayRef.current = false;
      setHasUnseenBelow(false);
      clearTimeout(autoScrollTimerRef.current);

      if (smooth) {
        autoScrollingRef.current = true;
        autoScrollTimerRef.current = setTimeout(() => {
          autoScrollingRef.current = false;
          measureScroll();
        }, 650);
      } else {
        autoScrollingRef.current = false;
      }

      el.scrollTo({
        top: el.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto',
      });
      requestAnimationFrame(measureScroll);
    },
    [containerRef, measureScroll]
  );

  const scrollChatStep = useCallback(
    (direction) => {
      const el = containerRef.current;
      if (!el) return;

      cancelAutoScroll();
      const step = Math.max(Math.round(el.clientHeight * 0.72), 200);
      const maxTop = Math.max(0, el.scrollHeight - el.clientHeight);
      const nextTop =
        direction === 'up'
          ? Math.max(0, el.scrollTop - step)
          : Math.min(maxTop, el.scrollTop + step);

      if (direction === 'up') {
        manualUpLockUntilRef.current = Date.now() + 700;
        isNearBottomRef.current = false;
        userScrolledAwayRef.current = true;
      } else {
        manualUpLockUntilRef.current = 0;
      }

      el.scrollTo({
        top: nextTop,
        behavior: 'smooth',
      });
    },
    [containerRef, cancelAutoScroll]
  );

  // Reset tracking when switching conversations / closing popup
  useEffect(() => {
    cancelAutoScroll();
    hasInitialScrolledRef.current = false;
    isNearBottomRef.current = true;
    userScrolledAwayRef.current = false;
    prevSnapshotRef.current = { count: 0, lastId: null };
    setHasUnseenBelow(false);
    setScrollState({
      isScrollable: false,
      canScrollUp: false,
      canScrollDown: false,
      nearBottom: true,
    });
  }, [resetKey, cancelAutoScroll]);

  // Interrupt smooth auto-scroll immediately if user interacts with container
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleUserInput = () => {
      if (autoScrollingRef.current) {
        cancelAutoScroll();
        measureScroll();
      }
    };

    el.addEventListener('wheel', handleUserInput, { passive: true });
    el.addEventListener('touchstart', handleUserInput, { passive: true });
    el.addEventListener('pointerdown', handleUserInput, { passive: true });

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        measureScroll();
      });
      resizeObserver.observe(el);
    }

    return () => {
      el.removeEventListener('wheel', handleUserInput);
      el.removeEventListener('touchstart', handleUserInput);
      el.removeEventListener('pointerdown', handleUserInput);
      resizeObserver?.disconnect();
    };
  }, [containerRef, cancelAutoScroll, measureScroll, resetKey, isLoading]);

  useEffect(() => () => clearTimeout(autoScrollTimerRef.current), []);

  // Scroll only on initial non-empty load OR genuine new message when at bottom / sent by self
  useEffect(() => {
    if (isLoading) return;

    const currCount = messages.length;
    const latestMsg = currCount > 0 ? messages[currCount - 1] : null;
    const currLastId = latestMsg ? String(latestMsg.id ?? '') : null;
    const prev = prevSnapshotRef.current;
    prevSnapshotRef.current = { count: currCount, lastId: currLastId };

    if (!hasInitialScrolledRef.current && currCount > 0) {
      hasInitialScrolledRef.current = true;
      requestAnimationFrame(() => {
        scrollToBottom(false);
        requestAnimationFrame(() => {
          if (!userScrolledAwayRef.current) {
            scrollToBottom(false);
          } else {
            measureScroll();
          }
        });
      });
      return;
    }

    const isGenuineAddition = currCount > prev.count;
    if (isGenuineAddition && latestMsg) {
      const msgSenderId = String(
        latestMsg.sender_id ?? latestMsg.sender?.id ?? ''
      );
      const sentByMe =
        Boolean(currentUserId) && msgSenderId === String(currentUserId);

      if (sentByMe || (isNearBottomRef.current && !userScrolledAwayRef.current)) {
        requestAnimationFrame(() => scrollToBottom(true));
      } else {
        setHasUnseenBelow(true);
        requestAnimationFrame(measureScroll);
      }
      return;
    }

    requestAnimationFrame(measureScroll);
  }, [messages, isLoading, currentUserId, scrollToBottom, measureScroll]);

  return {
    scrollState,
    hasUnseenBelow,
    handleMessagesScroll: measureScroll,
    scrollToBottom,
    scrollChatUp: () => scrollChatStep('up'),
    scrollChatDown: () => scrollChatStep('down'),
  };
};

/**
 * Floating Up / Down + Jump-to-Latest controls anchored inside the chat panel.
 * Scrolls strictly the chat message viewport — never the surrounding page.
 */
export const ChatScrollControls = ({
  scrollState,
  hasUnseenBelow,
  onScrollUp,
  onScrollDown,
  onScrollToBottom,
  compact = false,
}) => {
  if (!scrollState?.isScrollable) return null;

  const { canScrollUp, canScrollDown, nearBottom } = scrollState;
  const showLatestPill = hasUnseenBelow || (!nearBottom && canScrollDown);

  return (
    <div
      className={`pointer-events-none absolute ${
        compact ? 'right-3 bottom-3' : 'right-3 sm:right-5 bottom-3 sm:bottom-4'
      } z-20 flex flex-col items-end gap-2`}
    >
      <div className="pointer-events-auto flex flex-col rounded-2xl bg-[var(--color-bg-surface)]/95 backdrop-blur-md border border-[var(--color-border-default)] shadow-lg overflow-hidden">
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onScrollUp();
          }}
          disabled={!canScrollUp}
          aria-label="Scroll chat up"
          title="Scroll chat up"
          className={`${
            compact ? 'p-1.5' : 'p-2 sm:p-2.5'
          } flex items-center justify-center border-b border-[var(--color-border-default)] transition-colors ${
            canScrollUp
              ? 'text-[var(--color-text-strong)] hover:bg-[var(--color-primary)] hover:text-white cursor-pointer'
              : 'text-[var(--color-text-muted)] opacity-35 cursor-not-allowed'
          }`}
        >
          <ArrowUp size={compact ? 14 : 16} />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onScrollDown();
          }}
          disabled={!canScrollDown}
          aria-label="Scroll chat down"
          title="Scroll chat down"
          className={`${
            compact ? 'p-1.5' : 'p-2 sm:p-2.5'
          } flex items-center justify-center transition-colors ${
            canScrollDown
              ? 'text-[var(--color-text-strong)] hover:bg-[var(--color-primary)] hover:text-white cursor-pointer'
              : 'text-[var(--color-text-muted)] opacity-35 cursor-not-allowed'
          }`}
        >
          <ArrowDown size={compact ? 14 : 16} />
        </button>
      </div>

      {showLatestPill && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onScrollToBottom();
          }}
          aria-label="Jump to latest messages"
          className={`pointer-events-auto inline-flex items-center gap-1.5 ${
            compact ? 'px-2.5 py-1 text-[11px]' : 'px-3.5 py-2 text-xs'
          } rounded-full bg-[var(--color-primary)] text-white font-bold shadow-lg hover:bg-[var(--color-primary-hover)] transition-all cursor-pointer`}
        >
          <ChevronsDown size={compact ? 13 : 14} />
          <span>{hasUnseenBelow ? 'New messages' : 'Latest'}</span>
        </button>
      )}
    </div>
  );
};
