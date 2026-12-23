// Reads a tool's SKILL.md: a settings block between two "---" lines, then the
// instructions.

export function readSkill(file) {
  const [, settings, instructions] =
    file.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n\s*([\s\S]*)$/) ?? [];
  const get = (key) =>
    settings?.match(new RegExp(`^${key}:(.*)$`, 'm'))?.[1].trim() ?? '';
  return {
    name: get('name'),
    description: get('description'),
    instructions: instructions ?? '',
  };
}

// Why an agent would refuse the skill, or null.
export function skillProblem(file) {
  const { name, description, instructions } = readSkill(file);
  if (name.length > 64) return 'The name is over 64 characters.';
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) {
    return 'The name needs lowercase letters, numbers and hyphens only.';
  }
  if (!description) return 'The description is empty.';
  if (description.length > 200) {
    return 'The description is over 200 characters.';
  }
  // Without quotes, agents read a colon as the start of another setting, and
  // some signs at the start as something else than text.
  const isQuoted = /^"[^"\\]*"$/.test(description);
  if (!isQuoted && /:( |$)| #|^[^\p{L}\p{N}]/u.test(description)) {
    return 'The description needs quotes around it.';
  }
  return instructions.trim() ? null : 'There are no instructions.';
}
