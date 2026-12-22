// The tools in the left rail, in the order from PRODUCT.md.
// Set available to true to turn a tool into a link.
export const tools = [
  { id: 'user-story-writer', name: 'User story writer', available: true },
  { id: 'test-case-generator', name: 'Test case generator', available: false },
  { id: 'traceability-matrix', name: 'Traceability matrix', available: false },
  {
    id: 'data-profile-queries',
    name: 'Data profile queries',
    available: false,
  },
  {
    id: 'prioritization-scorer',
    name: 'Prioritization scorer',
    available: false,
  },
  { id: 'stakeholder-map', name: 'Stakeholder map', available: false },
  { id: 'process-map', name: 'Process map', available: false },
  { id: 'kpi-cards', name: 'KPI cards', available: false },
  { id: 'readout-builder', name: 'Readout builder', available: false },
];

export function toolPath(tool) {
  return `/tools/${tool.id}`;
}
