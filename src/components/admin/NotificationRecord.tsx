"use client";

import { useEffect, useState } from "react";

export function useNotificationHighlight(recordId?: string) {
  const [highlightedId, setHighlightedId] = useState(recordId);

  useEffect(() => {
    if (!recordId) return;
    const timer = window.setTimeout(() => setHighlightedId(undefined), 5000);
    return () => window.clearTimeout(timer);
  }, [recordId]);

  return highlightedId;
}

/** Runs after the table and its initial pagination have rendered. */
export default function NotificationRecord({ recordId }: { recordId?: string }) {
  useEffect(() => {
    if (!recordId) return;
    const row = document.getElementById(`record-${recordId}`);
    if (!row) return;
    row.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
    row.focus({ preventScroll: true });
  }, [recordId]);

  return null;
}
