/** Replace `{n}` in a header label with the page number. */
export const expandLabel = (template: string, n: number): string => template.split("{n}").join(String(n));
