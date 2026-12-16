/**
 * Command-pattern undo/redo shared by every Aionic app.
 * A command is a reversible mutation of some document state.
 */
export interface Command<S> {
  readonly label: string;
  execute(state: S): S;
  undo(state: S): S;
}

export interface History<S> {
  readonly state: S;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  /**
   * Apply a command. If `coalesceKey` matches the last command and it happened within
   * `coalesceMs`, the two merge into one undo step: the original undo is kept, the new execute is used.
   */
  dispatch(command: Command<S>, coalesceKey?: string): void;
  undo(): void;
  redo(): void;
}

interface Entry<S> {
  command: Command<S>;
  key?: string;
  at: number;
}

export function createHistory<S>(initial: S, limit = 500, coalesceMs = 1500): History<S> {
  let state = initial;
  let past: Entry<S>[] = [];
  let future: Entry<S>[] = [];

  const api: History<S> = {
    get state() { return state; },
    get canUndo() { return past.length > 0; },
    get canRedo() { return future.length > 0; },
    dispatch(command, coalesceKey) {
      state = command.execute(state);
      const now = Date.now();
      const last = past[past.length - 1];
      if (coalesceKey && last && last.key === coalesceKey && now - last.at < coalesceMs) {
        past[past.length - 1] = {
          command: { label: last.command.label, execute: command.execute, undo: last.command.undo },
          key: coalesceKey,
          at: now,
        };
      } else {
        past.push({ command, key: coalesceKey, at: now });
        if (past.length > limit) past.shift();
      }
      future = [];
    },
    undo() {
      const entry = past.pop();
      if (!entry) return;
      state = entry.command.undo(state);
      future.push(entry);
    },
    redo() {
      const entry = future.pop();
      if (!entry) return;
      state = entry.command.execute(state);
      past.push({ ...entry, at: 0 });
    },
  };
  return api;
}
