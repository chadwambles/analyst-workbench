import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'agent-instructions',
  toolName: 'agent instructions writer', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Instruction set template',
    format: 'Excel file',
    href: template,
    fileName: 'instruction-set-template.xlsx',
  },
};
