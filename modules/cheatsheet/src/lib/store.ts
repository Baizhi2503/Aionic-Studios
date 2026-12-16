import { useSyncExternalStore } from "react";
import { createHistory, type Command, type History } from "@aionic/core";
import type { Cheatsheet } from "../schema/cheatsheet";

/** Wraps the shared history in a React-subscribable store. */
export interface Store {
  readonly history: History<Cheatsheet>;
  /** Increments on every change. React compares this, so each edit triggers a re-render. */
  readonly version: number;
  subscribe(listener: () => void): () => void;
  dispatch(command: Command<Cheatsheet>, coalesceKey?: string): void;
  undo(): void;
  redo(): void;
  replace(next: Cheatsheet): void;
}

export function createStore(initial: Cheatsheet): Store {
  let history = createHistory(initial);
  let version = 0;
  const listeners = new Set<() => void>();
  const emit = () => {
    version += 1;
    listeners.forEach((l) => l());
  };
  return {
    get history() { return history; },
    get version() { return version; },
    subscribe(l) { listeners.add(l); return () => listeners.delete(l); },
    dispatch(cmd, key) { history.dispatch(cmd, key); emit(); },
    undo() { history.undo(); emit(); },
    redo() { history.redo(); emit(); },
    /** Loading a file resets history: it is a new document, not an edit. */
    replace(next) { history = createHistory(next); emit(); },
  };
}

/** Subscribes a component to the store. Returns the current history, re-rendering on every change. */
export function useStore(store: Store) {
  useSyncExternalStore(store.subscribe, () => store.version, () => store.version);
  return store.history;
}
