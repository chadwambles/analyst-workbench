import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'go-no-go',
  toolName: 'go or no-go checklist', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Go or no-go checklist template',
    format: 'Excel file',
    href: template,
    fileName: 'go-no-go-template.xlsx',
  },
};
