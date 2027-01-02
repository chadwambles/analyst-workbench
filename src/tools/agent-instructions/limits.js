// What a skill can be called, and how long it can be. Rule R11 in
// specs/agent-instructions.md. These can change, so each has its address and the day it was
// read there.
const SPECIFICATION = {
  address: 'https://agentskills.io/specification',
  day: '2027-01-01',
  who: 'The Agent Skills specification',
};
export const LIMITS = [
  { id: 'name', value: 64, ...SPECIFICATION },
  { id: 'description', value: 1024, ...SPECIFICATION },
  { id: 'lines', value: 500, ...SPECIFICATION },
  { id: 'tokens', value: 5000, ...SPECIFICATION },
  {
    id: 'names',
    value: { parts: ['claude', 'anthropic'], whole: ['synced'] },
    address:
      'https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview',
    day: '2027-01-01',
    who: 'The makers of some agents',
  },
];
export const valueOf = (id) => LIMITS.find((limit) => limit.id === id).value;

export const isName = (name) =>
  name.length <= valueOf('name') &&
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) &&
  !name.includes('\n');
// Names that Windows keeps for itself. A folder can't have one.
const IS_KEPT = /^(?:con|prn|aux|nul|com\d|lpt\d)$/;
const isRefused = (name) => {
  const { parts, whole } = valueOf('names');
  return whole.includes(name) || parts.some((part) => name.includes(part));
};
// Why a name can't be used, in a line, or ''. An empty one has nothing wrong with it yet.
export function nameProblem(name) {
  if (name === '') return '';
  if (!isName(name))
    return 'Use small letters, numbers and single hyphens, and no hyphen at the start or the end.';
  if (IS_KEPT.test(name))
    return "Windows can't make a folder with this name. Choose another one.";
  return isRefused(name)
    ? 'Some agents refuse this name. Choose one without it.'
    : '';
}
export const canBeName = (name) => isName(name) && nameProblem(name) === '';

// The title as a name, or '' when nothing is left of it.
export const nameFrom = (title) =>
  title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-/, '')
    .slice(0, valueOf('name'))
    .replace(/-$/, '');
