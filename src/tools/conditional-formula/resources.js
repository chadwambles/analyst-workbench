import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'conditional-formula',
  toolName: 'conditional formula builder', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Rules template',
    format: 'Excel file',
    href: template,
    fileName: 'rules-template.xlsx',
  },
};
