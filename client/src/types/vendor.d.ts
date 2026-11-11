/**
 * The browser build of mammoth ships no types of its own. The node entry does,
 * but it reaches for `fs`, so the browser build is the one to import and this
 * declares the sliver of it we use.
 */
declare module 'mammoth/mammoth.browser.js' {
  export interface ExtractResult {
    value: string;
    messages: Array<{ type: string; message: string }>;
  }

  export function extractRawText(input: { arrayBuffer: ArrayBuffer }): Promise<ExtractResult>;
}

declare module '*?url' {
  const url: string;
  export default url;
}
