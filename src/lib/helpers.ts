/** Two-digit month style padding: values below 10 become "0n", others stay numbers. */
export const getPaddedNumber = (month: number): string | number =>
  month < 10 ? `0${month}` : month;

export const capitalize = (s: string): string =>
  s.length === 0 ? s : s.charAt(0).toUpperCase() + s.slice(1);

/** Vertical check only: the element lies fully between the top and bottom of the window. */
export const isInViewport = (element: HTMLElement): boolean => {
  const { top, bottom } = element.getBoundingClientRect();
  const height = window.innerHeight || document.documentElement.clientHeight;
  return top >= 0 && bottom <= height;
};

export const sleep = (ms: number): Promise<unknown> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export const logMessageIfLocalhost = (message: string): void => {
  if (typeof window === "undefined" || !window) return;
  if (window.location.hostname !== "localhost") return;
  console.log(message);
};
