// The title and description of every public page. The build also writes them
// into a file for each page, because sites that preview links don't run it.

import { readyTools } from '../tools/registry.js';

export const SITE = 'Analyst Workbench';
export const ADDRESS = 'https://www.analystworkbench.app';

const titled = (name) => `${name} | ${SITE}`;

export const NOT_FOUND_TITLE = titled('Page not found');

export const pageMeta = [
  {
    path: '/',
    title: `${SITE}: tools for analysts and product owners`,
    description:
      'Small, separate tools for the documents and checks you produce every week. Free, no account, and your work stays on your device.',
  },
  {
    path: '/tools/user-story-writer',
    title: titled('User story writer'),
    description:
      'Write user stories with Given, When, Then checks, and see what each one is missing. No account, nothing uploaded.',
  },
  {
    path: '/tools/user-story-writer/guide',
    title: titled('Why every story needs a check that refuses'),
    description:
      'A two-minute read on finding the case your user story should turn away, before the demo finds it for you.',
  },
  {
    path: '/tools/user-story-writer/sample',
    title: titled('User story writer with sample stories'),
    description:
      'Try the user story writer with 12 sample stories already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/test-case-generator',
    title: titled('Test case generator'),
    description:
      'Turn a rule into positive, negative and boundary test cases, and see which ones are missing. No account, nothing uploaded.',
  },
  {
    path: '/tools/test-case-generator/guide',
    title: titled('Why every limit needs a test on each side'),
    description:
      'A two-minute read on testing the exact point where the answer changes, which is where mistakes hide.',
  },
  {
    path: '/tools/test-case-generator/sample',
    title: titled('Test case generator with sample test sets'),
    description:
      'Try the test case generator with 12 sample test sets already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/traceability-matrix',
    title: titled('Traceability matrix'),
    description:
      'Link requirements, stories and tests, and see what is missing and what nobody asked for. No account, nothing uploaded.',
  },
  {
    path: '/tools/traceability-matrix/guide',
    title: titled('Why every story needs someone who asked for it'),
    description:
      'A two-minute read on finding the requirement nobody picked up, and the story nobody asked for.',
  },
  {
    path: '/tools/traceability-matrix/sample',
    title: titled('Traceability matrix with sample matrices'),
    description:
      'Try the traceability matrix with 12 sample matrices already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/data-profile-queries',
    title: titled('Data profile queries'),
    description:
      "List a table's columns and what is allowed in each, and get SQL that counts what is wrong. No account, nothing uploaded.",
  },
  {
    path: '/tools/data-profile-queries/guide',
    title: titled('Why every column needs a rule that can fail'),
    description:
      'A two-minute read on saying what would be wrong in a table, so that a query can find it before a report does.',
  },
  {
    path: '/tools/data-profile-queries/sample',
    title: titled('Data profile queries with sample tables'),
    description:
      'Try data profile queries with 12 sample tables already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/prioritization-scorer',
    title: titled('Prioritization scorer'),
    description:
      'Score options with RICE, WSJF or MoSCoW, and get them in order with the reasons. No account, nothing uploaded.',
  },
  {
    path: '/tools/prioritization-scorer/guide',
    title: titled('Why every score needs a reason'),
    description:
      'A two-minute read on scoring options so that the order holds up when someone asks about it.',
  },
  {
    path: '/tools/prioritization-scorer/sample',
    title: titled('Prioritization scorer with sample rankings'),
    description:
      'Try the prioritization scorer with 12 sample rankings already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/stakeholder-map',
    title: titled('Stakeholder map'),
    description:
      'Place the people your work touches by influence and interest, and write beliefs you can test. No account, nothing uploaded.',
  },
  {
    path: '/tools/stakeholder-map/guide',
    title: titled('What you think about people is a guess'),
    description:
      'A three-minute read on who to list, how to test what you believe about them, and what to keep private.',
  },
  {
    path: '/tools/stakeholder-map/sample',
    title: titled('Stakeholder map with sample maps'),
    description:
      'Try the stakeholder map with 12 sample maps already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/process-map',
    title: titled('Process map'),
    description:
      'List the steps and who does them, and get a swimlane diagram that asks what happens when the answer is no. No account, nothing uploaded.',
  },
  {
    path: '/tools/process-map/guide',
    title: titled('Half the process is what happens when it goes wrong'),
    description:
      'A three-minute read on writing steps, asking yes or no questions, and looking at the handoffs first.',
  },
  {
    path: '/tools/process-map/sample',
    title: titled('Process map with sample maps'),
    description:
      'Try the process map with 12 sample maps already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/kpi-cards',
    title: titled('KPI cards'),
    description:
      'Define a measure with its calculation, baseline, target and owner, and ask what could get worse. Free, and your work stays in your browser.',
  },
  {
    path: '/tools/kpi-cards/guide',
    title: titled('A target can be met while things get worse'),
    description:
      'A four-minute read on defining a measure, finding its baseline, and asking what could get worse.',
  },
  {
    path: '/tools/kpi-cards/sample',
    title: titled('KPI cards with sample cards'),
    description:
      'Try the KPI cards with 14 sample cards already in them. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/readout-builder',
    title: titled('Readout builder'),
    description:
      'List the facts once, and get one version for your sponsor and one for your team. Free, and your work stays in your browser.',
  },
  {
    path: '/tools/readout-builder/guide',
    title: titled('Two versions, one story'),
    description:
      'A four-minute read on telling your sponsor and your team the same facts, and saying what is going wrong.',
  },
  {
    path: '/tools/readout-builder/sample',
    title: titled('Readout builder with sample readouts'),
    description:
      'Try the readout builder with 14 sample readouts already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/requirement-checker',
    title: titled('Requirement checker'),
    description:
      'Paste your requirements and find the ones nobody can test: vague words, missing numbers and two needs in one. Free, and your work stays in your browser.',
  },
  {
    path: '/tools/requirement-checker/guide',
    title: titled('Fast is not a requirement'),
    description:
      'A four-minute read on writing requirements that two people understand the same way.',
  },
  {
    path: '/tools/requirement-checker/sample',
    title: titled('Requirement checker with sample lists'),
    description:
      'Try the requirement checker with 12 sample lists already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/decision-table',
    title: titled('Decision table'),
    description:
      'List the conditions and outcomes of a business rule and see every combination, its gaps and the rows that disagree. Free, and your work stays in your browser.',
  },
  {
    path: '/tools/decision-table/guide',
    title: titled('The case nobody decided'),
    description:
      'A four-minute read on finding the case that a business rule leaves open.',
  },
  {
    path: '/tools/decision-table/sample',
    title: titled('Decision table with sample rules'),
    description:
      'Try the decision table with 13 sample rules already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/status-map',
    title: titled('Status map'),
    description:
      'List the statuses of an order and the moves between them. See a diagram, the dead ends and every move to refuse. Free, and your work stays in your browser.',
  },
  {
    path: '/tools/status-map/guide',
    title: titled('What must be refused'),
    description:
      'A four-minute read on statuses, dead ends and the moves nobody thought to refuse.',
  },
  {
    path: '/tools/status-map/sample',
    title: titled('Status map with sample maps'),
    description:
      'Try the status map with 14 sample maps already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/access-matrix',
    title: titled('Access matrix'),
    description:
      'Set who can see, create, change, approve and delete each thing in a system. Find what nobody decided. Free, and your work stays in your browser.',
  },
  {
    path: '/tools/access-matrix/guide',
    title: titled('Who can do what'),
    description:
      'A four-minute read on roles, permissions, and why nobody should approve their own work.',
  },
  {
    path: '/tools/access-matrix/sample',
    title: titled('Access matrix with sample matrices'),
    description:
      'Try the access matrix with 13 sample matrices already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/release-forecaster',
    title: titled('Release forecaster'),
    description:
      'Type what the team finished each week and how much is left. Get a range of dates and how sure each one is. Free, and your work stays in your browser.',
  },
  {
    path: '/tools/release-forecaster/guide',
    title: titled('When will it be done?'),
    description:
      'A four-minute read on why one date is always wrong, and what to say instead.',
  },
  {
    path: '/tools/release-forecaster/sample',
    title: titled('Release forecaster with sample forecasts'),
    description:
      'Try the release forecaster with 13 sample forecasts already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/story-splitter',
    title: titled('Story splitter'),
    description:
      'Cut a user story that is too big into slices that each do something useful for someone, not into layers. Free, and your work stays in your browser.',
  },
  {
    path: '/tools/story-splitter/guide',
    title: titled('Cut the cake, not the layers'),
    description:
      'A four-minute read on five ways to cut a big story, and why "build the database" is not one of them.',
  },
  {
    path: '/tools/story-splitter/sample',
    title: titled('Story splitter with sample stories'),
    description:
      'Try the story splitter with 13 sample stories already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/csv-inspector',
    title: titled('CSV inspector'),
    description:
      'Open a CSV file and get a question for everything odd in it: blanks, duplicates, mixed types and outliers. Free, and the file never leaves your browser.',
  },
  {
    path: '/tools/csv-inspector/guide',
    title: titled('Ask before you fix it'),
    description:
      'A four-minute read on what to look for in a CSV file, and why to ask the owner before you fix it.',
  },
  {
    path: '/tools/csv-inspector/sample',
    title: titled('CSV inspector with sample inspections'),
    description:
      'Try the CSV inspector with 13 sample inspections already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/field-mapping',
    title: titled('Field mapping'),
    description:
      'Map the fields of an old system to a new one. Finds required fields with no source, text that gets cut off, and codes with no match. Free and private.',
  },
  {
    path: '/tools/field-mapping/guide',
    title: titled('The field nobody talks about'),
    description:
      'A four-minute read on what goes wrong when data moves to a new system, and the second pass that finds it.',
  },
  {
    path: '/tools/field-mapping/sample',
    title: titled('Field mapping with sample mappings'),
    description:
      'Try field mapping with 13 sample mappings already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/experiment-planner',
    title: titled('Experiment planner'),
    description:
      'Plan an A/B test before it starts: how many people and days it takes, and what you will do for each result. Free, and nothing leaves your browser.',
  },
  {
    path: '/tools/experiment-planner/guide',
    title: titled('Would the result change anything?'),
    description:
      'A four-minute read on the two questions to ask before a test starts, and what to do when it would never finish.',
  },
  {
    path: '/tools/experiment-planner/sample',
    title: titled('Experiment planner with sample plans'),
    description:
      'Try the experiment planner with 13 sample plans already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/business-case',
    title: titled('Business case'),
    description:
      'Write a business case with low, likely and high numbers. See when it pays back, what doing nothing costs, and which guess matters most. Free and private.',
  },
  {
    path: '/tools/business-case/guide',
    title: titled('One guess decides it'),
    description:
      'A four-minute read on guessing in ranges, finding the one number that decides it, and what doing nothing costs.',
  },
  {
    path: '/tools/business-case/sample',
    title: titled('Business case with sample cases'),
    description:
      'Try the business case tool with 14 sample cases already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/interview-planner',
    title: titled('Interview planner'),
    description:
      'Plan questions for a stakeholder from what you need to learn. Finds leading questions, two questions in one, and "would you use it". Free and private.',
  },
  {
    path: '/tools/interview-planner/guide',
    title: titled('Would you use it?'),
    description:
      'A four-minute read on why people say yes to your idea, and how to ask about last week instead.',
  },
  {
    path: '/tools/interview-planner/sample',
    title: titled('Interview planner with sample interviews'),
    description:
      'Try the interview planner with 13 sample interviews already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/data-dictionary',
    title: titled('Data dictionary'),
    description:
      'Define the terms and fields your team uses. Finds a term with two meanings, two terms with the same meaning, and codes nobody explained. Free and private.',
  },
  {
    path: '/tools/data-dictionary/guide',
    title: titled('Two people, one word, two numbers'),
    description:
      'A four-minute read on why two people count the same thing and get two numbers, and how one line of text fixes it.',
  },
  {
    path: '/tools/data-dictionary/sample',
    title: titled('Data dictionary with sample dictionaries'),
    description:
      'Try the data dictionary with 13 sample dictionaries already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/go-no-go',
    title: titled('Go or no-go checklist'),
    description:
      "List what a launch needs, who makes sure of it and how you know it's done. See what is still open, and record who decided. Free, private, no account.",
  },
  {
    path: '/tools/go-no-go/guide',
    title: titled('Done, according to whom?'),
    description:
      'A four-minute read on why "done" is not enough on launch day, and how to write a checklist people can decide on.',
  },
  {
    path: '/tools/go-no-go/sample',
    title: titled('Go or no-go checklist with sample checklists'),
    description:
      'Try the go or no-go checklist with 13 sample checklists already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/risk-log',
    title: titled('Risk log'),
    description:
      'Write risks people can act on, with a cause, an event and an effect. Finds vague worries, issues in disguise and high risks with no next step.',
  },
  {
    path: '/tools/risk-log/guide',
    title: titled('Budget is not a risk'),
    description:
      'A four-minute read on why "budget" in a risk log helps nobody, and how to write a risk in three parts that someone can act on.',
  },
  {
    path: '/tools/risk-log/sample',
    title: titled('Risk log with sample logs'),
    description:
      'Try the risk log with 13 sample logs already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/raci-checker',
    title: titled('RACI checker'),
    description:
      'Say who does each task, who answers for it, who is asked and who is told. Finds tasks nobody answers for, and roles with too much on them. Free, no account.',
  },
  {
    path: '/tools/raci-checker/guide',
    title: titled('Two people in charge is nobody in charge'),
    description:
      'A four-minute read on RACI charts in plain words: who does it, who answers for it, who is asked first and who is told after.',
  },
  {
    path: '/tools/raci-checker/sample',
    title: titled('RACI checker with sample charts'),
    description:
      'Try the RACI checker with 13 sample charts already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/story-map',
    title: titled('Story map'),
    description:
      'Put your stories in the order people use them, then split them into releases. Shows where people get stuck in the first one. Free, no account.',
  },
  {
    path: '/tools/story-map/guide',
    title: titled("A list of stories doesn't show you what is missing"),
    description:
      'A four-minute read on story maps: activities, steps and stories, and a first release that people can use from start to finish.',
  },
  {
    path: '/tools/story-map/sample',
    title: titled('Story map with sample maps'),
    description:
      'Try the story map with 13 sample maps already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/outcome-roadmap',
    title: titled('Outcome roadmap'),
    description:
      "Write a roadmap with now, next and later that says what changes for people. Finds items that are only a feature, and dates you can't promise. Free, no account.",
  },
  {
    path: '/tools/outcome-roadmap/guide',
    title: titled('Nobody wants your feature. They want what it does for them'),
    description:
      'A four-minute read on roadmaps about results: what changes for people, how you will see it, and why "later" has no dates.',
  },
  {
    path: '/tools/outcome-roadmap/sample',
    title: titled('Outcome roadmap with sample roadmaps'),
    description:
      'Try the outcome roadmap with 13 sample roadmaps already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/release-notes',
    title: titled('Release notes'),
    description:
      'Turn a list of changes into notes your customers understand. Flags team jargon, ticket numbers, and changes people need to act on. Free, no account.',
  },
  {
    path: '/tools/release-notes/guide',
    title: titled('"Various bug fixes and improvements" tells nobody anything'),
    description:
      'A four-minute read on release notes: what is different, who it is for, and what people need to do by when.',
  },
  {
    path: '/tools/release-notes/sample',
    title: titled('Release notes with sample releases'),
    description:
      'Try the release notes tool with 13 sample releases already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/survey-checker',
    title: titled('Survey checker'),
    description:
      'Check survey questions before you send them. Finds questions that give the answer away, uneven scales, and ranges that overlap. Free, no account.',
  },
  {
    path: '/tools/survey-checker/guide',
    title: titled(
      '94 percent said the visit was great. We had asked "How great was your visit?"',
    ),
    description:
      'A four-minute read on survey questions: five things that go wrong, and how to fix each one before you send it.',
  },
  {
    path: '/tools/survey-checker/sample',
    title: titled('Survey checker with sample surveys'),
    description:
      'Try the survey checker with 13 sample surveys already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/join-checker',
    title: titled('Join checker'),
    description:
      'See what an SQL join does to your rows. Finds rows that repeat or disappear, and totals that count twice, with SQL to prove it. Free, no account.',
  },
  {
    path: '/tools/join-checker/guide',
    title: titled(
      'Sales went up 40 percent overnight. Nobody had sold anything',
    ),
    description:
      'A five-minute read on joins: why a total counts twice, how a filter undoes a left join, and how to prove yours is right.',
  },
  {
    path: '/tools/join-checker/sample',
    title: titled('Join checker with sample joins'),
    description:
      'Try the join checker with 14 sample joins already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/metric-tree',
    title: titled('Metric tree'),
    description:
      'Break one number into the parts that drive it. Checks the math, draws the tree, and finds missing parts and sources. Free, no account.',
  },
  {
    path: '/tools/metric-tree/guide',
    title: titled('Nobody can change "sales." They can change what drives it'),
    description:
      'A four-minute read on metric trees: parts that add up or multiply, math that has to work, and parts your team can change.',
  },
  {
    path: '/tools/metric-tree/sample',
    title: titled('Metric tree with sample trees'),
    description:
      'Try the metric tree with 16 sample trees already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/chart-chooser',
    title: titled('Chart chooser'),
    description:
      'Say what people should see and get one chart that shows it, with the reason. Warns about cut axes, crowded pies and two scales. Free, no account.',
  },
  {
    path: '/tools/chart-chooser/guide',
    title: titled('Nobody ever said "I wish this pie had more slices"'),
    description:
      'A four-minute read on choosing a chart: start with the message, learn six kinds of message, and avoid four ways to mislead people.',
  },
  {
    path: '/tools/chart-chooser/sample',
    title: titled('Chart chooser with sample charts'),
    description:
      'Try the chart chooser with 14 sample charts already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/data-request',
    title: titled('Data request form'),
    description:
      'Write a data request that starts with a question. Finds "all the data", two questions in one, and requests with no decision behind them. Free and private.',
  },
  {
    path: '/tools/data-request/guide',
    title: titled('"All the data" is not a question'),
    description:
      'A four-minute read on why "all the data" never helps, and what to ask before anyone pulls a number.',
  },
  {
    path: '/tools/data-request/sample',
    title: titled('Data request form with sample requests'),
    description:
      'Try the data request form with 13 sample requests already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/dashboard-planner',
    title: titled('Dashboard planner'),
    description:
      'Plan a dashboard before you build it. Finds charts nobody would act on, two charts with the same question, and pages with too much on them.',
  },
  {
    path: '/tools/dashboard-planner/guide',
    title: titled('Nobody needs a chart just to look at'),
    description:
      'A four-minute read on choosing the charts for a dashboard, and on the one question that can cut the list in half.',
  },
  {
    path: '/tools/dashboard-planner/sample',
    title: titled('Dashboard planner with sample dashboards'),
    description:
      'Try the dashboard planner with 13 sample dashboards already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/bug-report',
    title: titled('Bug report writer'),
    description:
      'Write a bug report others can follow, with steps, what you expected and what happened. Finds vague steps, two bugs in one and private details.',
  },
  {
    path: '/tools/bug-report/guide',
    title: titled('"It doesn\'t work" is only the start'),
    description:
      'A four-minute read on writing a bug report that someone can act on, without a single "it doesn\'t work".',
  },
  {
    path: '/tools/bug-report/sample',
    title: titled('Bug report writer with sample reports'),
    description:
      'Try the bug report writer with 14 sample reports already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/finding-writer',
    title: titled('Finding writer'),
    description:
      'Write a finding people can trust, with facts, sources and limits. Flags "caused" without a test, claims that are too sure, and claims without a number.',
  },
  {
    path: '/tools/finding-writer/guide',
    title: titled('Say what you saw, not what you think caused it'),
    description:
      'A four-minute read on writing a finding that holds up when someone asks a hard question.',
  },
  {
    path: '/tools/finding-writer/sample',
    title: titled('Finding writer with sample findings'),
    description:
      'Try the finding writer with 14 sample findings already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/use-case-writer',
    title: titled('Use case writer'),
    description:
      "Write a use case with its main path and what else can happen at each step. Flags screen details and steps that don't say who does them.",
  },
  {
    path: '/tools/use-case-writer/guide',
    title: titled('What if the card is declined?'),
    description:
      'A three-minute read on writing a use case: the way it goes when all goes well, and all the ways it can go otherwise.',
  },
  {
    path: '/tools/use-case-writer/sample',
    title: titled('Use case writer with sample use cases'),
    description:
      'Try the use case writer with 16 sample use cases already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/gap-analysis',
    title: titled('Gap analysis'),
    description:
      'Compare how work goes now with how it should go. Flags a gap that is really a solution, a "now" with no source, and a gap with no owner.',
  },
  {
    path: '/tools/gap-analysis/guide',
    title: titled('"We need a new system" is not a gap'),
    description:
      'A three-minute read on gap analysis: see how the work really goes, name what goes wrong, and decide which gaps to leave.',
  },
  {
    path: '/tools/gap-analysis/sample',
    title: titled('Gap analysis with sample gap analyses'),
    description:
      'Try the gap analysis with 15 sample gap analyses already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/uat-planner',
    title: titled('UAT planner'),
    description:
      'Plan user acceptance testing: who tests what, when and with which data. Adds up the time, and flags areas that no real user tests.',
  },
  {
    path: '/tools/uat-planner/guide',
    title: titled("The people who built it can't test it for you"),
    description:
      'A three-minute read on planning user acceptance testing with real users, real data and enough time.',
  },
  {
    path: '/tools/uat-planner/sample',
    title: titled('UAT planner with sample test plans'),
    description:
      'Try the UAT planner with 19 sample test plans already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/vendor-scorecard',
    title: titled('Vendor scorecard'),
    description:
      'Compare two to four products against what you need, with proof for each score. Shows missing must-haves, and totals too close to call.',
  },
  {
    path: '/tools/vendor-scorecard/guide',
    title: titled('Decide what you need before the demo'),
    description:
      'A three-minute read on comparing products by what you need, with proof, and without fooling yourself.',
  },
  {
    path: '/tools/vendor-scorecard/sample',
    title: titled('Vendor scorecard with sample scorecards'),
    description:
      'Try the vendor scorecard with 14 sample scorecards already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/assumption-tester',
    title: titled('Assumption tester'),
    description:
      "List what has to be true for an idea to work, and see what to test first. Flags guesses written as facts, and tests that can't fail.",
  },
  {
    path: '/tools/assumption-tester/guide',
    title: titled('Test the guess that scares you'),
    description:
      'A three-minute read on finding the guess that can sink your idea, and testing it before you build.',
  },
  {
    path: '/tools/assumption-tester/sample',
    title: titled('Assumption tester with sample ideas'),
    description:
      'Try the assumption tester with 16 sample ideas already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/capacity-planner',
    title: titled('Capacity planner'),
    description:
      'Work out how much your team can take on, after days off, meetings and surprises. Flags a plan that is too full, and work only one person can do.',
  },
  {
    path: '/tools/capacity-planner/guide',
    title: titled('Ten workdays are not ten days of work'),
    description:
      'A three-minute read on planning how much a team can take on, with room for sick days, questions and surprises.',
  },
  {
    path: '/tools/capacity-planner/sample',
    title: titled('Capacity planner with sample capacity plans'),
    description:
      'Try the capacity planner with 21 sample capacity plans already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/backlog-health',
    title: titled('Backlog health check'),
    description:
      "Check a backlog for items that are old, vague, duplicated, too big or stuck, or that don't say why they matter. Your file stays on your device.",
  },
  {
    path: '/tools/backlog-health/guide',
    title: titled('Nobody will miss item 214'),
    description:
      'A three-minute read on cleaning up a backlog: what to close, what to split and what to ask.',
  },
  {
    path: '/tools/backlog-health/sample',
    title: titled('Backlog health check with sample backlogs'),
    description:
      'Try the backlog health check with 16 sample backlogs already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/test-result-reader',
    title: titled('Test result reader'),
    description:
      "Type the counts of an A/B test. See the difference, its 95 percent range, what you can and can't say, and whether the test was run well.",
  },
  {
    path: '/tools/test-result-reader/guide',
    title: titled('It was ahead on Tuesday'),
    description:
      'A three-minute read on reading an A/B test: the range, the size of the groups, stopping early and picking a winner.',
  },
  {
    path: '/tools/test-result-reader/sample',
    title: titled('Test result reader with sample test results'),
    description:
      'Try the test result reader with 20 sample test results already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/category-cleaner',
    title: titled('Category cleaner'),
    description:
      'Group the spellings of the same thing in one column, such as "NY" and "New York". Get a lookup table and SQL. Your file stays on your device.',
  },
  {
    path: '/tools/category-cleaner/guide',
    title: titled('NY, N.Y. and New York walk into a report'),
    description:
      'A three-minute read on cleaning up a column with many spellings: what to group, what to keep apart and where to keep the result.',
  },
  {
    path: '/tools/category-cleaner/sample',
    title: titled('Category cleaner with sample cleanups'),
    description:
      'Try the category cleaner with 15 sample cleanups already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/file-comparer',
    title: titled('File comparer'),
    description:
      "Compare two CSV files, such as last month's export and this month's. See which rows were added, removed or changed. Your files stay on your device.",
  },
  {
    path: '/tools/file-comparer/guide',
    title: titled('The total is right. The rows are not.'),
    description:
      'A three-minute read on comparing two exports: what makes a row unique, which differences are real and what to tell people.',
  },
  {
    path: '/tools/file-comparer/sample',
    title: titled('File comparer with sample comparisons'),
    description:
      'Try the file comparer with 15 sample comparisons already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/timeline-builder',
    title: titled('Timeline builder'),
    description:
      "Turn dated events into a timeline in six layouts, and see which dates can't be right. Save a picture, a web page or slides. No account.",
  },
  {
    path: '/tools/timeline-builder/guide',
    title: titled('Which date is wrong?'),
    description:
      'A three-minute read on putting events in order: dates that nobody is sure of, what came before what, and what to ask.',
  },
  {
    path: '/tools/timeline-builder/sample',
    title: titled('Timeline builder with sample timelines'),
    description:
      'Try the timeline builder with 15 sample timelines already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/test-data-maker',
    title: titled('Test data maker'),
    description:
      'Make test data as a CSV file or SQL: up to 10,000 made-up rows, with empty values, very long text, accents and quotes mixed in. No real people. No account.',
  },
  {
    path: '/tools/test-data-maker/guide',
    title: titled('It worked for John Smith'),
    description:
      'A three-minute read on test data: why neat rows hide bugs, which rows to always try and why real customer data is a bad idea.',
  },
  {
    path: '/tools/test-data-maker/sample',
    title: titled('Test data maker with sample data sets'),
    description:
      'Try the test data maker with 15 sample data sets already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/table-diagram',
    title: titled('Table diagram'),
    description:
      'Draw a diagram of database tables from a list of columns. Finds tables without a key and links that go nowhere. Save it as a picture. No account.',
  },
  {
    path: '/tools/table-diagram/guide',
    title: titled('Which table has the customer?'),
    description:
      'A three-minute read on table diagrams: what a key is, how many rows go with each row, and the in-between table that people forget.',
  },
  {
    path: '/tools/table-diagram/sample',
    title: titled('Table diagram with sample diagrams'),
    description:
      'Try the table diagram with 17 sample diagrams already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/window-function-builder',
    title: titled('Window function builder'),
    description:
      'Build SQL for a running total, a rank, the row before, a moving average or a share of the total. See what it returns. No account.',
  },
  {
    path: '/tools/window-function-builder/guide',
    title: titled('The answer was different on Tuesday'),
    description:
      'A three-minute read on running totals and ranks in SQL: the three questions to ask first, and why the same query can give two answers.',
  },
  {
    path: '/tools/window-function-builder/sample',
    title: titled('Window function builder with sample queries'),
    description:
      'Try the window function builder with 17 sample queries already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/query-checker',
    title: titled('Query checker'),
    description:
      'Paste a SQL query and see the common traps in it: the line, why it matters and what to check. It is never run. No account.',
  },
  {
    path: '/tools/query-checker/guide',
    title: titled('It ran without an error'),
    description:
      'A three-minute read on SQL that runs fine and gives the wrong number: empty values, last days, joins, and a habit that catches them.',
  },
  {
    path: '/tools/query-checker/sample',
    title: titled('Query checker with sample queries'),
    description:
      'Try the query checker with 16 sample queries already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/sql-translator',
    title: titled('SQL translator'),
    description:
      'Paste a SQL query and read in plain words what it does, step by step, and what is easy to miss. It is never run. No account.',
  },
  {
    path: '/tools/sql-translator/guide',
    title: titled('Read it out loud'),
    description:
      'A three-minute read on reading a query you did not write: where to start, what one row is and what it leaves out.',
  },
  {
    path: '/tools/sql-translator/sample',
    title: titled('SQL translator with sample queries'),
    description:
      'Try the SQL translator with sample queries already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/definition-of-done',
    title: titled('Definition of done'),
    description:
      'Build a definition of done: the checklist every piece of work has to pass, and who checks it. Flags vague checks and long lists. No account.',
  },
  {
    path: '/tools/definition-of-done/guide',
    title: titled('Done, except for one thing'),
    description:
      'A two-minute read on writing a definition of done that a team really uses: yes or no, one person who looks, and ten checks at most.',
  },
  {
    path: '/tools/definition-of-done/sample',
    title: titled('Definition of done with sample checklists'),
    description:
      'Try the definition of done with 16 sample checklists already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/scope-line',
    title: titled('Scope line'),
    description:
      'Write down what is in scope, what is out and what is undecided, with a reason and who agreed. Points out what is out without anyone being told. No account.',
  },
  {
    path: '/tools/scope-line/guide',
    title: titled('We thought that was included'),
    description:
      'A two-minute read on project scope: why the list of what is out matters most, and who has to hear about it.',
  },
  {
    path: '/tools/scope-line/sample',
    title: titled('Scope line with sample scopes'),
    description:
      'Try the scope line with 17 sample scopes already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/quality-requirements',
    title: titled('Quality requirements'),
    description:
      'Go through speed, uptime, security, privacy and six more topics. Write what is needed for each, or why nothing is. Flags a need with no number. No account.',
  },
  {
    path: '/tools/quality-requirements/guide',
    title: titled('Nobody asked for it, and everyone expects it'),
    description:
      'A two-minute read on quality requirements: ten topics that people forget to ask for, and how to put a number on them.',
  },
  {
    path: '/tools/quality-requirements/sample',
    title: titled('Quality requirements with sample products'),
    description:
      'Try the quality requirements tool with 18 sample products already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/data-lineage',
    title: titled('Data lineage map'),
    description:
      'Map where the numbers in a report come from. Find steps nobody owns, files updated by hand and sources nobody can name. Save it as a picture. No account.',
  },
  {
    path: '/tools/data-lineage/guide',
    title: titled('Where does that number come from?'),
    description:
      'A two-minute read on data lineage: how to trace a report back to its sources, and which weak spots to look for on the way.',
  },
  {
    path: '/tools/data-lineage/sample',
    title: titled('Data lineage map with sample maps'),
    description:
      'Try the data lineage map with 20 sample maps already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/formula-explainer',
    title: titled('Formula explainer'),
    description:
      'Paste a formula from Excel or Google Sheets and read in plain words what it does, step by step, and which traps are in it. No account.',
  },
  {
    path: '/tools/formula-explainer/guide',
    title: titled('The formula nobody dares to touch'),
    description:
      'A three-minute read on taking over a formula you did not write: where to start, and how to find the trap in it.',
  },
  {
    path: '/tools/formula-explainer/sample',
    title: titled('Formula explainer with sample formulas'),
    description:
      'Try the formula explainer with 14 sample formulas already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/formula-error',
    title: titled('Formula error helper'),
    description:
      'Choose the error you see, such as #N/A or #VALUE!, paste the formula, and get what to check first. It never hides the error. No account.',
  },
  {
    path: '/tools/formula-error/guide',
    title: titled("The cell isn't being rude"),
    description:
      'A three-minute read on what #N/A, #REF! and #VALUE! try to tell you, and why to find the cause before you hide it.',
  },
  {
    path: '/tools/formula-error/sample',
    title: titled('Formula error helper with sample errors'),
    description:
      'Try the formula error helper with 14 sample errors already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/lookup-builder',
    title: titled('Lookup builder'),
    description:
      'Paste two tables and get the XLOOKUP, INDEX and MATCH or VLOOKUP, and see which values have no match or are there twice. No account.',
  },
  {
    path: '/tools/lookup-builder/guide',
    title: titled('The value is in the other list'),
    description:
      'A three-minute read on bringing a value over from another list, and the two things a lookup never tells you.',
  },
  {
    path: '/tools/lookup-builder/sample',
    title: titled('Lookup builder with sample lookups'),
    description:
      'Try the lookup builder with 12 sample lookups already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/conditional-formula',
    title: titled('Conditional formula builder'),
    description:
      'Fill in a small table of rules and get one IF, IFS, SUMIFS or COUNTIFS. See the case that no rule covers. No account.',
  },
  {
    path: '/tools/conditional-formula/guide',
    title: titled('What about exactly 100?'),
    description:
      'A three-minute read on rules in a formula: the value right on the border, the case nobody decided, and the order.',
  },
  {
    path: '/tools/conditional-formula/sample',
    title: titled('Conditional formula builder with sample rule sets'),
    description:
      'Try the conditional formula builder with 14 sample rule sets already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/column-fixer',
    title: titled('Date and number fixer'),
    description:
      'Paste a column of dates or numbers and get clean values, with a formula that does the same. It never guesses between March 4 and April 3. No account.',
  },
  {
    path: '/tools/column-fixer/guide',
    title: titled('Is that March or April?'),
    description:
      'A three-minute read on dates that can be two days, why your sheet can turn them around, and what a comma means in a number.',
  },
  {
    path: '/tools/column-fixer/sample',
    title: titled('Date and number fixer with sample columns'),
    description:
      'Try the date and number fixer with 12 sample columns already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/pivot-planner',
    title: titled('Pivot planner'),
    description:
      'Say what you want to know, and get what goes in rows, columns and values, with the steps for Excel and Google Sheets. No account.',
  },
  {
    path: '/tools/pivot-planner/guide',
    title: titled('What goes where in a pivot table?'),
    description:
      'A three-minute read on the four empty boxes of a pivot table, and the totals that mean nothing.',
  },
  {
    path: '/tools/pivot-planner/sample',
    title: titled('Pivot planner with sample pivots'),
    description:
      'Try the pivot planner with 12 sample pivots already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/workbook-checker',
    title: titled('Workbook checker'),
    description:
      'Open an Excel file and see what could be wrong in it, such as a number typed over a formula or a hidden sheet. The file stays on your device.',
  },
  {
    path: '/tools/workbook-checker/guide',
    title: titled('"I only changed one number"'),
    description:
      "A three-minute read on what you can't see in a workbook that someone else made, and what to ask its owner.",
  },
  {
    path: '/tools/workbook-checker/sample',
    title: titled('Workbook checker with sample workbooks'),
    description:
      'Try the workbook checker with 10 sample workbooks already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/formula-converter',
    title: titled('Formula converter'),
    description:
      'Turn a formula from Excel or Google Sheets into the other one, SQL or DAX, and see what will give another answer. No account.',
  },
  {
    path: '/tools/formula-converter/guide',
    title: titled('The query ran. The number was wrong'),
    description:
      'A three-minute read on moving a formula to another program: what gives another answer, and what has no equal.',
  },
  {
    path: '/tools/formula-converter/sample',
    title: titled('Formula converter with sample formulas'),
    description:
      'Try the formula converter with 16 sample formulas already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/prompt-checker',
    title: titled('Prompt checker'),
    description:
      'Paste a prompt and see what is vague, missing or contradictory, with words to add. It uses written rules, not an AI. No account.',
  },
  {
    path: '/tools/prompt-checker/guide',
    title: titled("Your prompt isn't bad. It's half of a conversation"),
    description:
      'A three-minute read on what you leave out when you ask an AI something, and how to put it back.',
  },
  {
    path: '/tools/prompt-checker/sample',
    title: titled('Prompt checker with sample prompts'),
    description:
      'Try the prompt checker with 12 sample prompts already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/safe-to-paste',
    title: titled('Safe to paste'),
    description:
      'Put made-up words in place of private things before you give a text to an AI. It can miss some, so read the text yourself too. Nothing is uploaded.',
  },
  {
    path: '/tools/safe-to-paste/guide',
    title: titled("The name is easy. The rest of the story isn't"),
    description:
      'A three-minute read on what still points to a person after you take out the name.',
  },
  {
    path: '/tools/safe-to-paste/sample',
    title: titled('Safe to paste with sample lists'),
    description:
      'Try Safe to paste with 6 sample lists already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/answer-checker',
    title: titled('AI answer checker'),
    description:
      'Split the answer of an AI into claims you can look up, and keep track of which ones a person checked. No account.',
  },
  {
    path: '/tools/answer-checker/guide',
    title: titled('The sentence that sounds right is the one to check'),
    description:
      'A three-minute read on which sentences of an AI answer to check, and what counts as a check.',
  },
  {
    path: '/tools/answer-checker/sample',
    title: titled('AI answer checker with sample answers'),
    description:
      'Try the AI answer checker with 10 sample answers already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/agent-instructions',
    title: titled('Agent instructions writer'),
    description:
      "Write a skill or instructions for an AI agent, and see which steps may need a stop because they can't be undone. No account.",
  },
  {
    path: '/tools/agent-instructions/guide',
    title: titled('An agent does what you wrote, not what you meant'),
    description:
      "A three-minute read on the steps of an agent that can't be taken back, and what to put in front of them.",
  },
  {
    path: '/tools/agent-instructions/sample',
    title: titled('Agent instructions writer with sample sets'),
    description:
      'Try the agent instructions writer with 10 sample sets already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/ai-fit',
    title: titled('AI fit check'),
    description:
      'Answer eight questions about one job, and see what speaks for AI, for a simple rule or for a person. No account.',
  },
  {
    path: '/tools/ai-fit/guide',
    title: titled('First ask what a mistake costs'),
    description:
      'A three-minute read on what a mistake costs, and why a rule is often enough.',
  },
  {
    path: '/tools/ai-fit/sample',
    title: titled('AI fit check with sample jobs'),
    description:
      'Try the AI fit check with 10 sample jobs already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/ai-test-set',
    title: titled('AI test set builder'),
    description:
      'Collect questions with what a good answer must have, and compare two versions of a prompt or model fairly. No account.',
  },
  {
    path: '/tools/ai-test-set/guide',
    title: titled('Write down what right is, before you ask'),
    description:
      'A four-minute read on writing down what is right before you ask, and on when a better score is only chance.',
  },
  {
    path: '/tools/ai-test-set/sample',
    title: titled('AI test set builder with sample sets'),
    description:
      'Try the AI test set builder with 8 sample sets already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/ai-requirements',
    title: titled('AI feature requirements'),
    description:
      'Decide what happens when the AI in a feature is wrong, unsure, slow or down, with 13 topics that people forget. No account.',
  },
  {
    path: '/tools/ai-requirements/guide',
    title: titled('What happens when the AI is wrong?'),
    description:
      'A four-minute read on the requirements that only a feature with AI needs.',
  },
  {
    path: '/tools/ai-requirements/sample',
    title: titled('AI feature requirements with sample features'),
    description:
      'Try the AI feature requirements tool with 9 sample features already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/tools/ai-cost',
    title: titled('AI cost estimator'),
    description:
      'Estimate the cost of a month from prices that you look up yourself, as low, likely and high, with the time to check. No account.',
  },
  {
    path: '/tools/ai-cost/guide',
    title: titled('The price of one answer is the small number'),
    description:
      'A three-minute read on why the price of one answer is often a small part of the cost.',
  },
  {
    path: '/tools/ai-cost/sample',
    title: titled('AI cost estimator with sample estimates'),
    description:
      'Try the AI cost estimator with 8 sample estimates already in it. Change anything you like. Nothing is uploaded.',
  },
  {
    path: '/your-work',
    title: titled('Your work'),
    description:
      'Everything you saved in every tool, and one backup file of all of it. It is read in your browser and never uploaded.',
  },
  {
    path: '/guides',
    title: titled('Guides'),
    description:
      'Short reads on doing analyst work well. None takes more than four minutes.',
  },
  {
    path: '/templates',
    title: titled('Templates'),
    description:
      "Blank templates for analysts and product owners, for when you can't use the site.",
  },
  {
    path: '/about',
    title: titled('About'),
    description: `${readyTools.length} free tools for analysts and product owners, made by Chad Wambles. Your work stays on your device.`,
  },
];

// Also finds a page when its address ends with a slash.
export const findMeta = (path) =>
  pageMeta.find((page) => page.path === (path.replace(/\/+$/, '') || '/'));
