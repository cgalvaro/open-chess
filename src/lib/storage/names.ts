/**
 * Collection names double as file names in the sync repository
 * (records/<name>.json), so they are restricted to a safe pattern.
 */
const NAME_PATTERN = /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/;

export const isValidCollectionName = (name: string) => NAME_PATTERN.test(name);
