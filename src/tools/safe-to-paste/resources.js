import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'safe-to-paste',
  toolName: 'Safe to paste tool', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Word list template',
    format: 'Excel file',
    href: template,
    fileName: 'word-list-template.xlsx',
  },
};
