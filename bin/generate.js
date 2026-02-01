#!/usr/bin/env node
/**
 * e2e-generate CLI
 * 
 * Standalone command for generating tests.
 */

const { Command } = require('commander');
const chalk = require('chalk');
const { TestGenerator } = require('../lib/generator');

const program = new Command();

program
  .name('e2e-generate')
  .description('Generate E2E tests from a web application')
  .requiredOption('-u, --url <url>', 'Target application URL')
  .option('-o, --output <dir>', 'Output directory', './e2e/tests')
  .option('-f, --flows <types>', 'Flow types', 'all')
  .option('--coverage <level>', 'Coverage level', 'comprehensive')
  .parse();

const options = program.opts();

console.log(chalk.blue('🎯 Test Generator\n'));

const generator = new TestGenerator({
  url: options.url,
  outputDir: options.output,
  flows: options.flows.split(','),
  coverage: options.coverage
});

generator.generate().catch(err => {
  console.error(chalk.red('Error:'), err.message);
  process.exit(1);
});
