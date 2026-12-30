"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import type { SaveResult } from "@/app/(vault)/notes/actions"

type Pending<T> = { value: T; version: string }
type Status = "Saved" | "Unsaved" | "Saving…" | "Couldn’t save" | "Review draft"

export function useAutosave<T>(key: string, initial: T, initialVersion: string, save: (version: string, value: T) => Promise<SaveResult>) {
  const [value, setValue] = useState(initial)
  const [status, setStatus] = useState<Status>("Saved")
  const [error, setError] = useState("")
  const [recovery, setRecovery] = useState<T | null>(null)
  const current = useRef(initial)
  const version = useRef(initialVersion)
  const latestServerVersion = useRef(initialVersion)
  const dirty = useRef(false)
  const saving = useRef(false)
  const blocked = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const saveRef = useRef(save)
  const mounted = useRef(false)

  useEffect(() => { saveRef.current = save }, [save])
  useEffect(() => { latestServerVersion.current = initialVersion }, [initialVersion])

  const remember = useCallback((draft: T) => {
    try { localStorage.setItem(key, JSON.stringify({ value: draft, version: version.current })) }
    catch { setError("This browser could not store a recovery copy. Keep this tab open until the note saves.") }
  }, [key])

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current)
    if (saving.current || !dirty.current || blocked.current) return
    saving.current = true
    while (dirty.current && !blocked.current) {
      const snapshot = current.current
      setStatus("Saving…")
      let result: SaveResult
      try { result = await saveRef.current(version.current, snapshot) }
      catch { result = { error: "Connection lost. Your draft is saved on this device." } }
      if (!result.updatedAt) {
        blocked.current = !!result.conflict
        setStatus(result.conflict ? "Review draft" : "Couldn’t save")
        setError(result.error ?? "Try saving again.")
        if (result.conflict) setRecovery(current.current)
        break
      }
      version.current = result.updatedAt
      if (Object.is(snapshot, current.current)) {
        dirty.current = false
        try { localStorage.removeItem(key) } catch {}
        setStatus("Saved")
        setError("")
      } else {
        remember(current.current)
      }
    }
    saving.current = false
  }, [key, remember])

  const change = useCallback((update: (previous: T) => T) => {
    const next = update(current.current)
    current.current = next
    dirty.current = true
    setValue(next)
    remember(next)
    if (blocked.current) { setRecovery(next); return }
    setStatus("Unsaved")
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => { void flush() }, 700)
  }, [flush, remember])

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true
      let stored: Pending<T> | null = null
      try {
        const saved = localStorage.getItem(key)
        if (saved) stored = JSON.parse(saved) as Pending<T>
      } catch {}
      if (stored) {
        const draft = stored
        queueMicrotask(() => {
          if (draft.version === version.current) change(() => draft.value)
          else {
            blocked.current = true
            setRecovery(draft.value)
            setStatus("Review draft")
            setError("A local draft is available. Review the current note before applying it.")
          }
        })
      }
    }
    function preventLoss(event: BeforeUnloadEvent) {
      if (dirty.current) { event.preventDefault(); event.returnValue = "" }
    }
    function retry() { void flush() }
    function visibility() { if (document.visibilityState === "hidden") retry() }
    window.addEventListener("beforeunload", preventLoss)
    window.addEventListener("online", retry)
    document.addEventListener("visibilitychange", visibility)
    return () => {
      window.removeEventListener("beforeunload", preventLoss)
      window.removeEventListener("online", retry)
      document.removeEventListener("visibilitychange", visibility)
      if (timer.current) clearTimeout(timer.current)
    }
  }, [change, flush, key])

  function applyRecovery() {
    if (!recovery) return
    const draft = recovery
    blocked.current = false
    version.current = latestServerVersion.current
    setRecovery(null)
    change(() => draft)
  }

  return { value, status, error, change, flush, recovery, applyRecovery }
}
