// R7 in specs/survey-checker.md. The answers people can choose from. A semicolon
// lets an answer have a comma. The comma in 25,000 is part of the number.
const COMMA = /,(?!(?<=\d,)\d{3}(?!\d))/;
export const answersOf = ({ answers }) =>
  answers
    .split(answers.includes(';') ? ';' : COMMA)
    .map((answer) => answer.trim())
    .filter(Boolean);
