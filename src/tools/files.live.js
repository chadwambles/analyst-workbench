// As files.previews.js, without the tools of working-with-ai.previews.js. These lists
// have to be written out, because Vite reads them without running the file.
export const pages = import.meta.glob([
  './*/{index,Guide,Sample}.jsx',
  '!./{prompt-checker,safe-to-paste,answer-checker,agent-instructions}/**',
  '!./{ai-fit,ai-test-set,ai-requirements,ai-cost}/**',
]);
export const savedFiles = import.meta.glob([
  './*/saved.js',
  '!./{prompt-checker,safe-to-paste,answer-checker,agent-instructions}/**',
  '!./{ai-fit,ai-test-set,ai-requirements,ai-cost}/**',
]);
