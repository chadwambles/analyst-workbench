// The tools in the left rail, in the order from PRODUCT.md.
// Set available to true to turn a tool into a link.
export const tools = [
  {
    id: 'user-story-writer',
    name: 'User story writer',
    description:
      'Write stories with Given, When, Then checks, and see what each one is missing',
    available: true,
  },
  {
    id: 'test-case-generator',
    name: 'Test case generator',
    description: 'Turn checks into positive, negative and boundary test cases',
    available: false,
  },
  {
    id: 'traceability-matrix',
    name: 'Traceability matrix',
    description: 'Link requirements, stories and tests, and spot the gaps',
    available: false,
  },
  {
    id: 'data-profile-queries',
    name: 'Data profile queries',
    description: 'List your columns and get quality checks written as SQL',
    available: false,
  },
  {
    id: 'prioritization-scorer',
    name: 'Prioritization scorer',
    description:
      'Score your options with RICE, WSJF or MoSCoW and get a ranked list',
    available: false,
  },
  {
    id: 'stakeholder-map',
    name: 'Stakeholder map',
    description:
      'Place people by influence and interest, and note beliefs to test',
    available: false,
  },
  {
    id: 'process-map',
    name: 'Process map',
    description: 'Type the steps and who does them, and get a diagram',
    available: false,
  },
  {
    id: 'kpi-cards',
    name: 'KPI cards',
    description:
      "Record each measure's baseline, target, owner and calculation",
    available: false,
  },
  {
    id: 'readout-builder',
    name: 'Readout builder',
    description: 'Shape the same facts for a sponsor and for a delivery team',
    available: false,
  },
];

export function toolPath(tool) {
  return `/tools/${tool.id}`;
}
