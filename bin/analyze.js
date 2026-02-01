#!/usr/bin/env node
/**
 * e2e-analyze CLI
 * 
 * Standalone command for analyzing test results.
 */

const { Command } = require('commander');
const chalk = require('chalk');
const { ReportAnalyzer } = require('../lib/analyzer');

const program = new Command();

program
  .name('e2e-analyze')
  .description('Analyze test results and generate reports')
  .option('-i, --input <dir>', 'Input directory', './e2e/results')
  .option('-f, --format <format>', 'Output format', 'summary')
  .option('-o, --output <file>', 'Output file')
  .parse();

const options = program.opts();

console.log(chalk.blue('📊 Report Analyzer\n'));

const analyzer = new ReportAnalyzer({
  inputDir: options.input,
  outputFormat: options.format,
  outputFile: options.output
});

analyzer.analyze().catch(err => {
  console.error(chalk.red('Error:'), err.message);
  process.exit(1);
});
