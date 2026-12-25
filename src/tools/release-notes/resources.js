import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'release-notes',
  toolName: 'release notes tool', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Release notes template',
    format: 'Excel file',
    href: template,
    fileName: 'release-notes-template.xlsx',
  },
};
