// The known risks: R9 in specs/ai-requirements.md. A newer list means new codes and names
// here, a new day, and the one that is here now under OLDER.
export const OWASP = {
  name: 'OWASP Top 10 for LLM Applications',
  year: 2026,
  address: 'https://genai.owasp.org/top-10-for-llm-applications-2026/',
  license: 'https://creativecommons.org/licenses/by-sa/4.0/',
  read: '2027-01-01',
  lookAgain: '2028-01-01',
  credit:
    'Codes and names from the OWASP Top 10 for LLM Applications 2026, by the OWASP GenAI Security Project, CC BY-SA 4.0. The questions are ours. OWASP has not checked or approved this tool.',
  // topic: the one of the 13 that asks the same.
  risks: [
    {
      code: 'LLM01:2026',
      name: 'Prompt Injection',
      question:
        'Which texts does it read that somebody else wrote, and what is the most that an order hidden in one could make it do?',
      topic: 'trick',
    },
    {
      code: 'LLM02:2026',
      name: 'Sensitive Information Disclosure',
      question:
        'Which private or secret things can it get at, and who could see them in an answer or in a log?',
      topic: '',
    },
    {
      code: 'LLM03:2026',
      name: 'Excessive Agency',
      question:
        "What can it change, send or delete by itself, and which of those doesn't it need?",
      topic: 'alone',
    },
    {
      code: 'LLM04:2026',
      name: 'Supply Chain',
      question:
        'Who makes the model and the other parts, why do you trust them, and how do you hear that one has changed or has a problem?',
      topic: '',
    },
    {
      code: 'LLM05:2026',
      name: 'Data and Model Poisoning',
      question:
        'Who can add to or change what it learns from or looks things up in, and who would notice something planted there?',
      topic: '',
    },
    {
      code: 'LLM06:2026',
      name: 'Unbounded Consumption',
      question:
        'What stops one person, or a loop, from using so much that it gets very expensive or stops for everybody?',
      topic: '',
    },
    {
      code: 'LLM07:2026',
      name: 'Misinformation',
      question:
        'What happens when a wrong answer sounds right and somebody, or another system, acts on it?',
      topic: 'wrong',
    },
    {
      code: 'LLM08:2026',
      name: 'Hidden Context Exposure',
      question:
        'If everybody could read its hidden instructions tomorrow, and everything else that it is given, what would go wrong?',
      topic: '',
    },
    {
      code: 'LLM09:2026',
      name: 'Vector and Embedding Weaknesses',
      question:
        'When it searches your documents, can somebody get an answer from one that they may not open, or change what it finds by adding one?',
      topic: '',
    },
    {
      code: 'LLM10:2026',
      name: 'Improper Output Handling',
      question:
        'Where does its answer go next, and what checks it before a page, a database or a program uses it?',
      topic: '',
    },
  ],
};
// Read on the same day at https://genai.owasp.org/llm-top-10/, and only to show what an
// older feature has.
export const OLDER = [
  { code: 'LLM01:2025', name: 'Prompt Injection' },
  { code: 'LLM02:2025', name: 'Sensitive Information Disclosure' },
  { code: 'LLM03:2025', name: 'Supply Chain' },
  { code: 'LLM04:2025', name: 'Data and Model Poisoning' },
  { code: 'LLM05:2025', name: 'Improper Output Handling' },
  { code: 'LLM06:2025', name: 'Excessive Agency' },
  { code: 'LLM07:2025', name: 'System Prompt Leakage' },
  { code: 'LLM08:2025', name: 'Vector and Embedding Weaknesses' },
  { code: 'LLM09:2025', name: 'Misinformation' },
  { code: 'LLM10:2025', name: 'Unbounded Consumption' },
];

export const riskWith = (code) => OWASP.risks.find((one) => one.code === code);
export const isOlder = (code) => OLDER.some((one) => one.code === code);
export const nameOf = (code) =>
  (riskWith(code) ?? OLDER.find((one) => one.code === code))?.name ?? '';
// "LLM01:2026 Prompt Injection"
export const fullName = (code) => `${code} ${nameOf(code)}`.trim();
