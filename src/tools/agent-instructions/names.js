// What each finding is called. Rule R9 in specs/agent-instructions.md.
export const FINDINGS = {
  stop: { nr: 1, name: 'No stop before it' },
  when: { nr: 2, name: "It doesn't say when" },
  judgment: { nr: 3, name: 'Left to its own judgment' },
  check: { nr: 4, name: 'A step that nobody can check' },
  outside: { nr: 5, name: 'Text from others' },
  key: { nr: 6, name: 'A password or a key' },
  never: { nr: 7, name: 'It asks for what it may never do' },
  long: { nr: 8, name: 'Very long' },
};
