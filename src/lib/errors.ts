/** Logs to the console only; nothing leaves the browser. */
export const logError = (
  error: unknown,
  context?: Record<string, unknown>
): void => {
  if (context === undefined) console.error(error);
  else console.error(error, context);
};
