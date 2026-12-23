import guide from './guide.md?raw';
// TO WRITE: make template.xlsx. Nothing uses this file until it is listed in
// src/tools/resources.js.
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'traceability-matrix',
  toolName: 'traceability matrix', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Matrix template',
    format: 'Excel file',
    href: template,
    fileName: 'matrix-template.xlsx',
  },
};
