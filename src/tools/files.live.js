// As files.previews.js, without the tools of spreadsheets.previews.js. These lists have
// to be written out, because Vite reads them without running the file.
export const pages = import.meta.glob([
  './*/{index,Guide,Sample}.jsx',
  '!./{column-fixer,pivot-planner,workbook-checker,formula-converter}/**',
]);
export const savedFiles = import.meta.glob([
  './*/saved.js',
  '!./{column-fixer,pivot-planner,workbook-checker,formula-converter}/**',
]);
