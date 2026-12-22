import { useEffect, useRef, useState } from "react";
import { addPostLikes, getPostLikes } from "./post-likes";

const maxLikes = 5;
const batchDelay = 500;
const staleAfter = 60_000;
const retries = 3;

/** Counts seen this visit, so returning to an article shows its likes straight away. */
const counts = new Map<string, { count: number; at: number }>();

export function usePostLikes(postKey: string) {
  const [total, setTotal] = useState(() => counts.get(postKey)?.count);
  const [pending, setPending] = useState(total === undefined);
  const [taps, setTaps] = useState(0);
  const [confirmedTaps, setConfirmedTaps] = useState(0);
  const [lastTap, setLastTap] = useState(0);
  const [limited, setLimited] = useState(false);
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const tapsRef = useRef(0);
  const mounted = useRef(true);
  /** Taps waiting to be sent, and taps in the request that's on its way. */
  const queued = useRef(0);
  const sending = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const limitTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  function setCount(count: number) {
    counts.set(postKey, { count, at: Date.now() });
    setTotal(count);
  }

  function addToCount(amount: number) {
    setCount(Math.max(0, (counts.get(postKey)?.count ?? 0) + amount));
  }

  function rollBack() {
    const amount = sending.current + queued.current;
    queued.current = 0;
    tapsRef.current -= amount;
    setTaps(tapsRef.current);
    addToCount(-amount);
  }

  async function flush() {
    if (queued.current === 0 || sending.current > 0) return;
    clearTimeout(timer.current);
    const amount = queued.current;
    queued.current = 0;
    sending.current = amount;
    setSaving(true);
    try {
      const saved = await addPostLikes({ data: { postKey, amount } });
      if (saved === null) {
        rollBack();
        setLimited(true);
        if (mounted.current) {
          clearTimeout(limitTimer.current);
          limitTimer.current = setTimeout(() => setLimited(false), 60_000);
        }
      } else {
        setConfirmedTaps((current) => current + amount);
        // Include taps made while this request was saving.
        setCount(saved + queued.current);
      }
    } catch {
      rollBack();
      setError(true);
    }
    sending.current = 0;
    if (queued.current > 0) void flush();
    else setSaving(false);
  }

  useEffect(() => {
    const seen = counts.get(postKey);
    if (seen && Date.now() - seen.at < staleAfter) return;
    let cancelled = false;
    let retry: ReturnType<typeof setTimeout>;
    const load = (attempt: number) => {
      getPostLikes({ data: { postKey } }).then(
        (count) => {
          if (cancelled) return;
          setCount(count + sending.current + queued.current);
          setPending(false);
        },
        () => {
          if (cancelled) return;
          if (attempt < retries) retry = setTimeout(load, 1000 * 2 ** attempt, attempt + 1);
          else setPending(false);
        },
      );
    };
    load(0);
    return () => {
      cancelled = true;
      clearTimeout(retry);
    };
  }, [postKey]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
      clearTimeout(limitTimer.current);
      // Don't lose a queued like when the reader leaves the article.
      void flush();
    };
  }, []);

  function sendLike() {
    if (pending || limited || tapsRef.current >= maxLikes) return;
    tapsRef.current += 1;
    setTaps(tapsRef.current);
    setLastTap(Date.now());
    setError(false);
    addToCount(1);
    queued.current += 1;
    clearTimeout(timer.current);
    if (tapsRef.current === maxLikes) void flush();
    else timer.current = setTimeout(flush, batchDelay);
  }

  return {
    likes: { taps, total: total ?? 0 },
    sendLike,
    done: taps === maxLikes,
    pending,
    saving,
    limited,
    error,
    confirmedTaps,
    lastTap,
  };
}
