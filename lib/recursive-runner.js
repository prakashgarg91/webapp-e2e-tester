/**
 * Recursive Test Runner
 * 
 * Implements a continuous improvement loop for E2E tests:
 * 1. Run tests → 2. Analyze failures → 3. Generate fixes → 4. Apply fixes → 5. Repeat
 * 
 * Designed for autonomous operation by AI coding agents.
 */

const fs = require('fs-extra');
const path = require('path');
const chalk = require('chalk');
const ora = require('ora');
const { AgentBridge } = require('./agent-bridge');
const { SmartRunner } = require('./runner');
const { AIFixEngine } = require('./ai-fix-engine');

/**
 * RecursiveRunner - Autonomous test improvement engine
 */
class RecursiveRunner {
  constructor(options = {}) {
    this.options = {
      maxIterations: options.maxIterations || 10,
      targetPassRate: options.targetPassRate || 95,
      autoApplyFixes: options.autoApplyFixes !== false,
      fixVerification: options.fixVerification !== false,
      stopOnEscalation: options.stopOnEscalation !== false,
      outputDir: options.outputDir || './e2e/results',
      agentType: options.agentType || 'generic',
      onIteration: options.onIteration || null,
      onFix: options.onFix || null,
      onComplete: options.onComplete || null
    };
    
    this.state = {
      iteration: 0,
      status: 'idle',
      testHistory: [],
      fixesApplied: [],
      fixesReverted: [],
      startTime: null,
      endTime: null
    };
    
    this.agentBridge = new AgentBridge({
      agentType: this.options.agentType,
      outputFormat: 'agent-json'
    });
  }

  /**
   * Start the recursive improvement loop
   */
  async run(appUrl, options = {}) {
    this.state.startTime = Date.now();
    this.state.status = 'running';
    
    console.log(chalk.blue.bold('\n🔄 Recursive Test Improvement Loop\n'));
    console.log(chalk.gray(`Target pass rate: ${this.options.targetPassRate}%`));
    console.log(chalk.gray(`Max iterations: ${this.options.maxIterations}`));
    console.log(chalk.gray(`Auto-apply fixes: ${this.options.autoApplyFixes ? 'yes' : 'no'}\n`));

    // Initialize session
    await this.agentBridge.initSession(appUrl);

    try {
      // Phase 1: Generate tests if needed
      const hasTests = await this.checkExistingTests();
      if (!hasTests || options.regenerate) {
        await this.phaseGenerateTests(appUrl, options);
      }

      // Phase 2: Recursive improvement loop
      while (this.shouldContinue()) {
        await this.runIteration();
      }

      // Phase 3: Finalize
      return await this.finalize();
      
    } catch (error) {
      this.state.status = 'error';
      this.state.error = error.message;
      throw error;
    }
  }

  /**
   * Check if test files already exist
   */
  async checkExistingTests() {
    const testDir = './e2e/tests';
    try {
      const files = await fs.readdir(testDir);
      return files.some(f => f.endsWith('.spec.ts') || f.endsWith('.spec.js'));
    } catch {
      return false;
    }
  }

  /**
   * Phase 1: Generate tests
   */
  async phaseGenerateTests(appUrl, options) {
    const spinner = ora('Phase 1: Generating tests...').start();
    
    try {
      const result = await this.agentBridge.processAction('generate_tests', {
        url: appUrl,
        flows: options.flows || ['all'],
        coverage: options.coverage || 'comprehensive'
      });

      spinner.succeed(`Generated ${result.files?.length || 0} test files`);
      this.state.testsGenerated = result.files || [];
    } catch (error) {
      spinner.fail(`Test generation failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * Run a single iteration of the improvement loop
   */
  async runIteration() {
    this.state.iteration++;
    const iteration = this.state.iteration;
    
    console.log(chalk.blue(`\n━━━ Iteration ${iteration}/${this.options.maxIterations} ━━━\n`));

    const iterationData = {
      iteration,
      startTime: Date.now(),
      testsRun: null,
      analysis: null,
      fixes: [],
      endTime: null
    };

    // Step 1: Run tests
    iterationData.testsRun = await this.stepRunTests(iteration);
    
    // Check if we've reached target
    const passRate = parseFloat(iterationData.testsRun.stats?.passRate || '0');
    if (passRate >= this.options.targetPassRate) {
      console.log(chalk.green(`\n✅ Target pass rate reached (${passRate}%)`));
      this.state.status = 'completed';
      iterationData.endTime = Date.now();
      this.state.testHistory.push(iterationData);
      return;
    }

    // Step 2: Analyze failures
    if (iterationData.testsRun.stats?.failed > 0) {
      iterationData.analysis = await this.stepAnalyzeFailures(iteration);
      
      // Step 3: Generate and apply fixes
      if (iterationData.analysis.fixSuggestions?.length > 0) {
        iterationData.fixes = await this.stepApplyFixes(
          iterationData.analysis.fixSuggestions,
          iteration
        );
      }
    }

    iterationData.endTime = Date.now();
    this.state.testHistory.push(iterationData);

    // Callback
    if (this.options.onIteration) {
      await this.options.onIteration(iterationData);
    }

    // Brief pause between iterations
    await this.sleep(1000);
  }

  /**
   * Step 1: Run tests
   */
  async stepRunTests(iteration) {
    const spinner = ora(`[${iteration}] Running tests...`).start();
    
    try {
      const runner = new SmartRunner({
        workers: 4,
        retries: 1, // Don't retry in recursive mode - we want to see failures
        autoCorrect: false // We'll handle fixes ourselves
      });

      const result = await runner.run();
      
      const status = result.success ? chalk.green('passed') : chalk.yellow('failed');
      spinner.succeed(`[${iteration}] Tests ${status} (${result.stats.passRate} pass rate)`);

      return {
        success: result.success,
        stats: result.stats
      };
    } catch (error) {
      spinner.fail(`[${iteration}] Test run error: ${error.message}`);
      return {
        success: false,
        error: error.message,
        stats: { total: 0, passed: 0, failed: 0, passRate: '0%' }
      };
    }
  }

  /**
   * Step 2: Analyze failures
   */
  async stepAnalyzeFailures(iteration) {
    const spinner = ora(`[${iteration}] Analyzing failures...`).start();
    
    try {
      const analysis = await this.agentBridge.processAction('analyze_failures', {});
      
      if (analysis.failures?.count > 0) {
        spinner.succeed(`[${iteration}] Found ${analysis.failures.count} failures`);
        
        // Log failure patterns
        for (const pattern of analysis.failures.patterns) {
          console.log(chalk.gray(`  • ${pattern.type}: ${pattern.count}`));
        }
      } else {
        spinner.info(`[${iteration}] No failures to analyze`);
      }

      return analysis;
    } catch (error) {
      spinner.fail(`[${iteration}] Analysis error: ${error.message}`);
      return { failures: { count: 0, patterns: [] } };
    }
  }

  /**
   * Step 3: Apply fixes
   */
  async stepApplyFixes(suggestions, iteration) {
    const fixes = [];
    
    console.log(chalk.blue(`[${iteration}] Processing ${suggestions.length} fix suggestions...`));

    for (const suggestion of suggestions) {
      const fixId = `fix-${iteration}-${fixes.length + 1}`;
      
      if (this.options.autoApplyFixes) {
        const spinner = ora(`[${fixId}] Applying: ${suggestion.description}`).start();
        
        try {
          const result = await this.agentBridge.processAction('apply_fix', {
            fix: suggestion
          });

          if (result.success) {
            spinner.succeed(`[${fixId}] Applied successfully`);
            fixes.push({
              id: fixId,
              file: suggestion.file,
              type: suggestion.type,
              success: true,
              backupPath: result.backupPath
            });

            // Callback
            if (this.options.onFix) {
              await this.options.onFix(fixes[fixes.length - 1]);
            }
          } else {
            spinner.fail(`[${fixId}] Application failed`);
            fixes.push({
              id: fixId,
              file: suggestion.file,
              type: suggestion.type,
              success: false,
              error: result.error
            });
          }
        } catch (error) {
          spinner.fail(`[${fixId}] Error: ${error.message}`);
          fixes.push({
            id: fixId,
            file: suggestion.file,
            type: suggestion.type,
            success: false,
            error: error.message
          });
        }
      } else {
        // Manual mode - just suggest
        console.log(chalk.yellow(`[${fixId}] SUGGESTED: ${suggestion.description}`));
        console.log(chalk.gray(`  File: ${suggestion.file}`));
        console.log(chalk.gray(`  Type: ${suggestion.type}\n`));
      }
    }

    // Update state
    this.state.fixesApplied.push(...fixes.filter(f => f.success));

    return fixes;
  }

  /**
   * Determine if the loop should continue
   */
  shouldContinue() {
    // Stop if we've reached max iterations
    if (this.state.iteration >= this.options.maxIterations) {
      console.log(chalk.yellow('\n⚠️  Max iterations reached'));
      this.state.status = 'max_iterations';
      return false;
    }

    // Stop if status is already completed
    if (this.state.status === 'completed') {
      return false;
    }

    // Stop if status is error
    if (this.state.status === 'error') {
      return false;
    }

    // Check for escalation (same file being fixed multiple times)
    const recentFixes = this.state.fixesApplied.slice(-5);
    if (recentFixes.length >= 5 && this.options.stopOnEscalation) {
      const fileCounts = {};
      for (const fix of recentFixes) {
        fileCounts[fix.file] = (fileCounts[fix.file] || 0) + 1;
      }
      
      const maxRepeats = Math.max(...Object.values(fileCounts));
      if (maxRepeats >= 3) {
        console.log(chalk.yellow('\n⚠️  Escalation detected: Same file being fixed repeatedly'));
        this.state.status = 'escalated';
        return false;
      }
    }

    return true;
  }

  /**
   * Finalize the recursive run and generate report
   */
  async finalize() {
    this.state.endTime = Date.now();
    
    const duration = this.state.endTime - this.state.startTime;
    const finalPassRate = this.state.testHistory.length > 0 
      ? this.state.testHistory[this.state.testHistory.length - 1].testsRun?.stats?.passRate 
      : 'N/A';

    const report = {
      summary: {
        status: this.state.status,
        iterations: this.state.iteration,
        duration: this.formatDuration(duration),
        finalPassRate,
        fixesApplied: this.state.fixesApplied.length,
        fixesReverted: this.state.fixesReverted.length
      },
      history: this.state.testHistory,
      fixes: this.state.fixesApplied
    };

    // Save report
    const reportPath = path.join(this.options.outputDir, 'recursive-report.json');
    await fs.ensureDir(this.options.outputDir);
    await fs.writeJson(reportPath, report, { spaces: 2 });

    // Print summary
    this.printSummary(report);

    // Callback
    if (this.options.onComplete) {
      await this.options.onComplete(report);
    }

    return report;
  }

  /**
   * Print final summary
   */
  printSummary(report) {
    console.log(chalk.blue.bold('\n━━━ Recursive Run Summary ━━━\n'));
    
    const statusColor = {
      completed: chalk.green,
      max_iterations: chalk.yellow,
      escalated: chalk.yellow,
      error: chalk.red
    }[report.summary.status] || chalk.gray;

    console.log(`Status:        ${statusColor(report.summary.status)}`);
    console.log(`Iterations:    ${report.summary.iterations}`);
    console.log(`Duration:      ${report.summary.duration}`);
    console.log(`Final Pass:    ${chalk.bold(report.summary.finalPassRate)}`);
    console.log(`Fixes Applied: ${report.summary.fixesApplied}`);
    
    console.log(chalk.gray(`\nReport saved: ${path.resolve(this.options.outputDir, 'recursive-report.json')}`));
    
    if (report.summary.status === 'completed') {
      console.log(chalk.green('\n✅ Recursive improvement completed successfully!'));
    } else if (report.summary.status === 'escalated') {
      console.log(chalk.yellow('\n⚠️  Escalation detected - manual review recommended'));
    }
  }

  /**
   * Format duration in human-readable form
   */
  formatDuration(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    }
    if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    }
    return `${seconds}s`;
  }

  /**
   * Sleep utility
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get current state (for external monitoring)
   */
  getState() {
    return { ...this.state };
  }

  /**
   * Revert a specific fix by ID
   */
  async revertFix(fixId) {
    const fix = this.state.fixesApplied.find(f => f.id === fixId);
    if (!fix) {
      throw new Error(`Fix ${fixId} not found`);
    }

    if (fix.backupPath) {
      const original = await fs.readFile(fix.backupPath, 'utf-8');
      await fs.writeFile(fix.file, original);
      await fs.remove(fix.backupPath);
      
      this.state.fixesReverted.push(fix);
      this.state.fixesApplied = this.state.fixesApplied.filter(f => f.id !== fixId);
      
      return { success: true, fixId };
    }
    
    return { success: false, error: 'No backup available' };
  }
}

module.exports = { RecursiveRunner };
