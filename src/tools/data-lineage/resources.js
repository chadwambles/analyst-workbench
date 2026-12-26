import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'data-lineage',
  toolName: 'data lineage map', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Data lineage template',
    format: 'Excel file',
    href: template,
    fileName: 'data-lineage-template.xlsx',
  },
};
