import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'category-cleaner',
  toolName: 'category cleaner', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Category cleanup template',
    format: 'Excel file',
    href: template,
    fileName: 'category-cleanup-template.xlsx',
  },
};
