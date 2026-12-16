let counter = 0;
/** Unique-enough id for blocks created in this session. Saved files keep their ids. */
export const newId = (prefix: string): string =>
  `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}`;
