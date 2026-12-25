import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'survey-checker',
  toolName: 'survey checker', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Survey template',
    format: 'Excel file',
    href: template,
    fileName: 'survey-template.xlsx',
  },
};
