/**
 * WebApp E2E Tester
 * 
 * Main entry point for the npm package.
 * Exports all modules for programmatic usage.
 */

const { SmartRunner, AutoCorrector } = require('./runner');
const { TestGenerator } = require('./generator');
const { ReportAnalyzer } = require('./analyzer');
const { ProjectInitializer } = require('./init');
const { Doctor } = require('./doctor');
const { AgentBridge } = require('./agent-bridge');
const { RecursiveRunner } = require('./recursive-runner');
const { AIFixEngine } = require('./ai-fix-engine');
const { AgentPrompts } = require('./agent-prompts');

module.exports = {
  // Main classes
  SmartRunner,
  AutoCorrector,
  TestGenerator,
  ReportAnalyzer,
  ProjectInitializer,
  Doctor,
  
  // AI Agent Integration
  AgentBridge,
  RecursiveRunner,
  AIFixEngine,
  AgentPrompts,
  
  // Version
  version: require('../package.json').version
};
