// jsdom ships no types and @types/jsdom is not installed: the harness only
// needs the constructor and the window.
declare module "jsdom" {
  export class JSDOM {
    constructor(html?: string, options?: Record<string, unknown>);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    window: any;
  }
}
