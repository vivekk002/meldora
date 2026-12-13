"use client";

export const CONTEXT_EVENT_KEY = "meldora:context-change";
export function announceContextChange() {
  try { localStorage.setItem(CONTEXT_EVENT_KEY, `${Date.now()}:${Math.random()}`); } catch { /* Focus checks still work if storage is unavailable. */ }
}
