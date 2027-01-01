"use client";

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";

export function useLocalStorageState<T>(
  key: string,
  defaultValue: T,
  validate?: (data: unknown) => data is T
): [T, Dispatch<SetStateAction<T>>, boolean] {
  const [state, setState] = useState<T>(defaultValue);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const defaultValueRef = useRef(defaultValue);
  const validateRef = useRef(validate);
  const hydrated = loadedKey === key;

  useEffect(() => {
    let next = defaultValueRef.current;
    try {
      const saved = localStorage.getItem(key);
      if (saved) {
        const parsed = JSON.parse(saved) as T;
        if (!validateRef.current || validateRef.current(parsed)) next = parsed;
      }
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate persisted state after mount so the server and first client render match
    setState(next);
    setLoadedKey(key);
  }, [key]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {}
  }, [key, state, hydrated]);

  return [state, setState, hydrated];
}
