import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'story-splitter',
  toolName: 'story splitter', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Story splitting template',
    format: 'Excel file',
    href: template,
    fileName: 'story-splitting-template.xlsx',
  },
};
