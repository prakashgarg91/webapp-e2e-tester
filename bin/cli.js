#!/usr/bin/env node
/**
 * WebApp E2E Tester CLI
 * 
 * Main entry point for the webapp-e2e-tester package.
 * Provides commands for running tests, generating tests, and analyzing results.
 * 
 * Enhanced with AI agent integration for recursive test improvement.
 */

const { Command } = require('commander');
const chalk = require('chalk');
const pkg = require('../package.json');
const { SmartRunner } = require('../lib/runner');
const { TestGenerator } = require('../lib/generator');
const { ReportAnalyzer } = require('../lib/analyzer');
const { RecursiveRunner } = require('../lib/recursive-runner');
const { AgentBridge } = require('../lib/agent-bridge');

const program = new Command();

program
  .name('webapp-e2e-test')
  .description('End-to-end web application testing with Playwright and AI agent integration')
  .version(pkg.version);

// Run command
program
  .command('run')
  .description('Run E2E tests with parallel execution and auto-correction')
  .option('-c, --config <path>', 'Playwright config file', 'playwright.config.ts')
  .option('-w, --workers <n>', 'Number of parallel workers', '4')
  .option('-r, --retries <n>', 'Number of retries for failed tests', '2')
  .option('--auto-correct', 'Enable AI-powered test auto-correction', false)
  .option('--agent-type <type>', 'AI agent type for fixes (kimi|claude|opencode|generic)', 'generic')
  .option('--report <types>', 'Report formats (html,json,junit)', 'html,json')
  .option('--screenshots <when>', 'Screenshot capture (on-failure|on|off)', 'on-failure')
  .option('--video <when>', 'Video capture (on-first-retry|on|off)', 'on-first-retry')
  .option('--project <name>', 'Run specific project (browser)')
  .option('--grep <pattern>', 'Run tests matching pattern')
  .option('--headed', 'Run in headed mode (visible browser)', false)
  .option('--debug', 'Enable debug logging', false)
  .option('--timeout <ms>', 'Test timeout in milliseconds', '30000')
  .option('-u, --update-snapshots', 'Update screenshot snapshots', false)
  .action(async (options) => {
    console.log(chalk.blue.bold('🚀 WebApp E2E Tester\n'));
    
    const runner = new SmartRunner({
      config: options.config,
      workers: parseInt(options.workers),
      retries: parseInt(options.retries),
      autoCorrect: options.autoCorrect,
      agentType: options.agentType,
      report: options.report.split(','),
      screenshots: options.screenshots,
      video: options.video,
      project: options.project,
      grep: options.grep,
      headed: options.headed,
      debug: options.debug,
      timeout: parseInt(options.timeout),
      updateSnapshots: options.updateSnapshots
    });

    try {
      const result = await runner.run();
      process.exit(result.success ? 0 : 1);
    } catch (error) {
      console.error(chalk.red('Error:'), error.message);
      process.exit(1);
    }
  });

// Generate command
program
  .command('generate')
  .description('Auto-discover and generate E2E tests from a web application')
  .requiredOption('-u, --url <url>', 'Target application URL')
  .option('-o, --output <dir>', 'Output directory for generated tests', './e2e/tests')
  .option('-f, --flows <types>', 'Flow types to generate (auth,crud,form,nav,all)', 'all')
  .option('--coverage <level>', 'Coverage level (basic|standard|comprehensive)', 'comprehensive')
  .option('-i, --interactive', 'Interactive mode - confirm each flow', false)
  .option('--skip-auth', 'Skip authentication flows', false)
  .action(async (options) => {
    console.log(chalk.blue.bold('🎯 Test Generator\n'));
    
    const generator = new TestGenerator({
      url: options.url,
      outputDir: options.output,
      flows: options.flows.split(','),
      coverage: options.coverage,
      interactive: options.interactive,
      skipAuth: options.skipAuth
    });

    try {
      await generator.generate();
      console.log(chalk.green('\n✅ Test generation complete!'));
      console.log(chalk.gray(`Generated tests in: ${options.output}`));
    } catch (error) {
      console.error(chalk.red('Error:'), error.message);
      process.exit(1);
    }
  });

// Analyze command
program
  .command('analyze')
  .description('Analyze test results and generate reports')
  .option('-i, --input <dir>', 'Input directory with test results', './e2e/results')
  .option('-f, --format <format>', 'Output format (summary|json|markdown|html)', 'summary')
  .option('-o, --output <file>', 'Output file for report')
  .option('--trends', 'Show trend analysis from historical data', true)
  .action(async (options) => {
    console.log(chalk.blue.bold('📊 Report Analyzer\n'));
    
    const analyzer = new ReportAnalyzer({
      inputDir: options.input,
      outputFormat: options.format,
      outputFile: options.output,
      showTrends: options.trends
    });

    try {
      await analyzer.analyze();
    } catch (error) {
      console.error(chalk.red('Error:'), error.message);
      process.exit(1);
    }
  });

// Init command
program
  .command('init')
  .description('Initialize Playwright project with E2E testing setup')
  .option('-d, --dir <directory>', 'Project directory', '.')
  .option('--typescript', 'Use TypeScript (default)', true)
  .option('--javascript', 'Use JavaScript instead of TypeScript', false)
  .option('--install', 'Install Playwright browsers', true)
  .action(async (options) => {
    console.log(chalk.blue.bold('🔧 Initialize Project\n'));
    
    const { ProjectInitializer } = require('../lib/init');
    const initializer = new ProjectInitializer({
      directory: options.dir,
      useTypeScript: !options.javascript,
      installBrowsers: options.install
    });

    try {
      await initializer.init();
      console.log(chalk.green('\n✅ Project initialized successfully!'));
      console.log(chalk.gray('\nNext steps:'));
      console.log(chalk.gray('  1. Generate tests: e2e-test generate --url <your-app-url>'));
      console.log(chalk.gray('  2. Run tests: e2e-test run'));
    } catch (error) {
      console.error(chalk.red('Error:'), error.message);
      process.exit(1);
    }
  });

// Quick command (runs generate + run)
program
  .command('quick')
  .description('Quick test - generate and run tests in one command')
  .requiredOption('-u, --url <url>', 'Target application URL')
  .option('--workers <n>', 'Number of parallel workers', '2')
  .option('--auto-correct', 'Enable auto-correction', true)
  .action(async (options) => {
    console.log(chalk.blue.bold('⚡ Quick Test Mode\n'));
    
    // Step 1: Generate tests
    console.log(chalk.yellow('Step 1: Generating tests...\n'));
    const generator = new TestGenerator({
      url: options.url,
      outputDir: './e2e/tests',
      flows: ['auth', 'crud'],
      coverage: 'standard'
    });
    await generator.generate();
    
    // Step 2: Run tests
    console.log(chalk.yellow('\nStep 2: Running tests...\n'));
    const runner = new SmartRunner({
      workers: parseInt(options.workers),
      autoCorrect: options.autoCorrect,
      retries: 2
    });
    
    const result = await runner.run();
    process.exit(result.success ? 0 : 1);
  });

// Recursive command (NEW - AI agent recursive improvement)
program
  .command('recursive')
  .description('Run recursive test improvement loop (AI agent mode)')
  .requiredOption('-u, --url <url>', 'Target application URL')
  .option('--max-iterations <n>', 'Maximum improvement iterations', '10')
  .option('--target-pass-rate <n>', 'Target pass rate percentage', '95')
  .option('--no-auto-apply', 'Do not auto-apply fixes (manual mode)')
  .option('--agent-type <type>', 'AI agent type (kimi|claude|opencode|generic)', 'generic')
  .option('--regenerate', 'Regenerate tests even if they exist')
  .option('--flows <types>', 'Flow types to generate', 'all')
  .action(async (options) => {
    console.log(chalk.blue.bold('🔄 Recursive Test Improvement\n'));
    console.log(chalk.gray('This command runs an autonomous improvement loop:'));
    console.log(chalk.gray('  1. Run tests → 2. Analyze failures → 3. Apply fixes → 4. Repeat\n'));

    const runner = new RecursiveRunner({
      maxIterations: parseInt(options.maxIterations),
      targetPassRate: parseInt(options.targetPassRate),
      autoApplyFixes: options.autoApply,
      agentType: options.agentType,
      onIteration: (data) => {
        console.log(chalk.gray(`\n[Iteration ${data.iteration}] Duration: ${data.endTime - data.startTime}ms`));
      },
      onFix: (fix) => {
        console.log(chalk.green(`  ✓ Applied fix: ${fix.file}`));
      },
      onComplete: (report) => {
        console.log(chalk.blue('\n📊 Final Report:'));
        console.log(chalk.gray(`  Iterations: ${report.summary.iterations}`));
        console.log(chalk.gray(`  Final Pass Rate: ${report.summary.finalPassRate}`));
        console.log(chalk.gray(`  Fixes Applied: ${report.summary.fixesApplied}`));
      }
    });

    try {
      await runner.run(options.url, {
        regenerate: options.regenerate,
        flows: options.flows.split(',')
      });
    } catch (error) {
      console.error(chalk.red('Error:'), error.message);
      process.exit(1);
    }
  });

// Agent command (NEW - Bridge for AI agents)
program
  .command('agent')
  .description('Agent bridge mode - for AI coding agent integration')
  .option('--action <action>', 'Action to perform (generate_tests|run_tests|analyze_failures|suggest_fixes|apply_fix)', 'run_tests')
  .option('--url <url>', 'Target application URL')
  .option('--output-format <format>', 'Output format (agent-json|markdown|xml)', 'agent-json')
  .option('--agent-type <type>', 'AI agent type (kimi|claude|opencode|generic)', 'generic')
  .option('--params <json>', 'Additional parameters as JSON string', '{}')
  .action(async (options) => {
    // Output in agent-friendly format (no decorative logs)
    const bridge = new AgentBridge({
      outputFormat: options.outputFormat,
      agentType: options.agentType
    });

    try {
      // Initialize session if URL provided
      if (options.url) {
        await bridge.initSession(options.url);
      } else {
        // Try to load existing session
        await bridge.loadSessionState();
      }

      // Parse additional params
      const params = JSON.parse(options.params);

      // Execute action
      const result = await bridge.processAction(options.action, params);

      // Output result
      if (options.outputFormat === 'markdown') {
        console.log(result);
      } else if (options.outputFormat === 'xml') {
        console.log(result);
      } else {
        console.log(JSON.stringify(result, null, 2));
      }

      // Exit with appropriate code
      process.exit(result.type === 'error' ? 1 : 0);
    } catch (error) {
      const errorResult = bridge.formatForAgent({
        type: 'error',
        message: error.message
      });
      
      if (options.outputFormat === 'agent-json') {
        console.log(JSON.stringify(errorResult, null, 2));
      } else {
        console.error(error.message);
      }
      process.exit(1);
    }
  });

// Fix command (NEW - AI-assisted fixing)
program
  .command('fix')
  .description('AI-assisted test fixing')
  .option('--file <path>', 'Specific test file to fix')
  .option('--all', 'Fix all failing tests')
  .option('--agent-type <type>', 'AI agent type for prompts', 'generic')
  .option('--dry-run', 'Show fixes without applying')
  .action(async (options) => {
    console.log(chalk.blue.bold('🔧 AI-Assisted Test Fixing\n'));

    const { AIFixEngine } = require('../lib/ai-fix-engine');
    const { ReportAnalyzer } = require('../lib/analyzer');

    try {
      // First, analyze failures
      const analyzer = new ReportAnalyzer({
        outputFormat: 'json'
      });
      
      const analysis = await analyzer.analyze();
      
      if (analysis.failures.count === 0) {
        console.log(chalk.green('✅ No failures to fix!'));
        process.exit(0);
      }

      console.log(chalk.yellow(`Found ${analysis.failures.count} failures to analyze\n`));

      // Generate fix suggestions
      const fixEngine = new AIFixEngine({
        agentType: options.agentType
      });

      const suggestions = await fixEngine.analyzeFailures(analysis.failures);

      if (suggestions.length === 0) {
        console.log(chalk.yellow('No automatic fixes available for these failures.'));
        process.exit(0);
      }

      console.log(chalk.blue(`Generated ${suggestions.length} fix suggestions:\n`));

      // Display suggestions
      for (let i = 0; i < suggestions.length; i++) {
        const s = suggestions[i];
        console.log(chalk.cyan(`${i + 1}. ${s.file}:${s.line}`));
        console.log(chalk.gray(`   Issue: ${s.issue}`));
        console.log(chalk.gray(`   Fix: ${s.description}\n`));
      }

      if (options.dryRun) {
        console.log(chalk.yellow('Dry run mode - no changes applied.'));
        process.exit(0);
      }

      // Apply fixes
      console.log(chalk.blue('Applying fixes...\n'));

      for (const suggestion of suggestions) {
        if (options.file && !suggestion.file.includes(options.file)) {
          continue;
        }

        const result = await fixEngine.applyFix(suggestion);
        
        if (result.success) {
          console.log(chalk.green(`✓ Fixed: ${suggestion.file}`));
        } else {
          console.log(chalk.red(`✗ Failed: ${suggestion.file} - ${result.error}`));
        }
      }

      console.log(chalk.blue('\n📝 Next steps:'));
      console.log(chalk.gray('  1. Review the applied fixes'));
      console.log(chalk.gray('  2. Run tests again: e2e-test run'));
      console.log(chalk.gray('  3. If issues persist, restore backups from ./e2e/.backups/'));

    } catch (error) {
      console.error(chalk.red('Error:'), error.message);
      process.exit(1);
    }
  });

// Doctor command - check setup
program
  .command('doctor')
  .description('Check environment and diagnose issues')
  .action(async () => {
    console.log(chalk.blue.bold('🔍 Environment Check\n'));
    
    const { Doctor } = require('../lib/doctor');
    const doctor = new Doctor();
    
    try {
      const healthy = await doctor.check();
      process.exit(healthy ? 0 : 1);
    } catch (error) {
      console.error(chalk.red('Error:'), error.message);
      process.exit(1);
    }
  });

// Show help if no command provided
if (process.argv.length === 2) {
  program.help();
}

program.parse();
