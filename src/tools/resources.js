import dataProfile from './data-profile-queries/resources.js';
import rankings from './prioritization-scorer/resources.js';
import cards from './kpi-cards/resources.js';
import maps from './stakeholder-map/resources.js';
import processes from './process-map/resources.js';
import readouts from './readout-builder/resources.js';
import testCases from './test-case-generator/resources.js';
import matrices from './traceability-matrix/resources.js';
import storyWriter from './user-story-writer/resources.js';
import requirementChecker from './requirement-checker/resources.js';
import decisionTable from './decision-table/resources.js';
import statusMap from './status-map/resources.js';
import accessMatrix from './access-matrix/resources.js';
import releaseForecaster from './release-forecaster/resources.js';
import storySplitter from './story-splitter/resources.js';
import csvInspector from './csv-inspector/resources.js';
import fieldMapping from './field-mapping/resources.js';
import experimentPlanner from './experiment-planner/resources.js';
import businessCase from './business-case/resources.js';
import interviewPlanner from './interview-planner/resources.js';
import dataDictionary from './data-dictionary/resources.js';
import goNoGo from './go-no-go/resources.js';
import riskLog from './risk-log/resources.js';
import raciChecker from './raci-checker/resources.js';
import storyMap from './story-map/resources.js';
import outcomeRoadmap from './outcome-roadmap/resources.js';
import releaseNotes from './release-notes/resources.js';
import surveyChecker from './survey-checker/resources.js';
import joinChecker from './join-checker/resources.js';
import metricTree from './metric-tree/resources.js';
import chartChooser from './chart-chooser/resources.js';
import dataRequest from './data-request/resources.js';
import dashboardPlanner from './dashboard-planner/resources.js';
import bugReport from './bug-report/resources.js';
import findingWriter from './finding-writer/resources.js';
import useCaseWriter from './use-case-writer/resources.js';
import gapAnalysis from './gap-analysis/resources.js';
import uatPlanner from './uat-planner/resources.js';
import vendorScorecard from './vendor-scorecard/resources.js';
import assumptionTester from './assumption-tester/resources.js';
import capacityPlanner from './capacity-planner/resources.js';
import backlogHealth from './backlog-health/resources.js';
import testResultReader from './test-result-reader/resources.js';
import categoryCleaner from './category-cleaner/resources.js';
import fileComparer from './file-comparer/resources.js';
import timelineBuilder from './timeline-builder/resources.js';
import testDataMaker from './test-data-maker/resources.js';
import tableDiagram from './table-diagram/resources.js';
import windowFunctionBuilder from './window-function-builder/resources.js';
import queryChecker from './query-checker/resources.js';
import sqlTranslator from './sql-translator/resources.js';
import definitionOfDone from './definition-of-done/resources.js';
import scopeLine from './scope-line/resources.js';
import qualityRequirements from './quality-requirements/resources.js';
import dataLineage from './data-lineage/resources.js';
import formulaExplainer from './formula-explainer/resources.js';
import formulaError from './formula-error/resources.js';
import lookupBuilder from './lookup-builder/resources.js';
import conditionalFormula from './conditional-formula/resources.js';
import columnFixer from './column-fixer/resources.js';
import pivotPlanner from './pivot-planner/resources.js';
import workbookChecker from './workbook-checker/resources.js';
import formulaConverter from './formula-converter/resources.js';
import promptChecker from './prompt-checker/resources.js';
import safeToPaste from './safe-to-paste/resources.js';
import answerChecker from './answer-checker/resources.js';
import agentInstructions from './agent-instructions/resources.js';
import aiFit from './ai-fit/resources.js';
import aiTestSet from './ai-test-set/resources.js';
import aiRequirements from './ai-requirements/resources.js';
import aiCost from './ai-cost/resources.js';

// The guide and template of every available tool, in the order of the
// registry. The Guides and Templates pages list what is here.
export const resources = [
  storyWriter,
  testCases,
  matrices,
  dataProfile,
  rankings,
  maps,
  processes,
  cards,
  readouts,
  requirementChecker,
  decisionTable,
  statusMap,
  accessMatrix,
  releaseForecaster,
  storySplitter,
  csvInspector,
  fieldMapping,
  experimentPlanner,
  businessCase,
  interviewPlanner,
  dataDictionary,
  goNoGo,
  riskLog,
  raciChecker,
  storyMap,
  outcomeRoadmap,
  releaseNotes,
  surveyChecker,
  joinChecker,
  metricTree,
  chartChooser,
  dataRequest,
  dashboardPlanner,
  bugReport,
  findingWriter,
  useCaseWriter,
  gapAnalysis,
  uatPlanner,
  vendorScorecard,
  assumptionTester,
  capacityPlanner,
  backlogHealth,
  testResultReader,
  categoryCleaner,
  fileComparer,
  timelineBuilder,
  testDataMaker,
  tableDiagram,
  windowFunctionBuilder,
  queryChecker,
  sqlTranslator,
  definitionOfDone,
  scopeLine,
  qualityRequirements,
  dataLineage,
  formulaExplainer,
  formulaError,
  lookupBuilder,
  conditionalFormula,
  columnFixer,
  pivotPlanner,
  workbookChecker,
  formulaConverter,
  promptChecker,
  safeToPaste,
  answerChecker,
  agentInstructions,
  aiFit,
  aiTestSet,
  aiRequirements,
  aiCost,
];
