import SheetTool from '../../components/SheetTool.jsx';
import Found from './Found.jsx';
import { counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';
import Survey from './Survey.jsx';

const VIEW = {
  name: 'Survey checker',
  titleLabel: 'Name of the survey',
  csvName: 'surveys.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Will the answers tell you anything?',
    text: 'Write your questions and the answers people can choose from. The tool finds questions that give the answer away or ask two things, uneven scales, ranges that overlap, and a missing "other".',
  },
  skill: {
    text: skill,
    task: 'check a survey',
    item: 'a check of your survey',
  },
  nextStep,
  counts,
  layout: [
    {
      table: 'questions',
      heading: 'Questions',
      hints: [
        'Put a comma between the answers. If an answer has a comma in it, put semicolons between them.',
      ],
      wide: true,
      pasteHint:
        'A list of questions, or cells copied from a spreadsheet, with the columns in this order: question, kind, answers, keep it because.',
      columns: {
        text: { label: 'Question', prompt: 'such as How did you get here?' },
        kind: { label: 'Kind', size: 'longer' },
        answers: {
          label: 'Answers',
          prompt: ({ kind }) =>
            kind === 'words'
              ? 'none for this kind'
              : 'such as On foot, Bike, Car, Other',
        },
        keep: { label: 'Keep it because', prompt: 'optional', below: true },
      },
    },
    { Show: Found },
    { Show: Survey },
  ],
};

export default function SurveyChecker(props) {
  return (
    <SheetTool toolId="survey-checker" sheet={sheet} view={VIEW} {...props} />
  );
}
