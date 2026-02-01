/**
 * Smart Test Runner
 * 
 * Runs Playwright tests with parallel execution, auto-correction,
 * and comprehensive reporting.
 */

const fs = require('fs-extra');
const path = require('path');
const { spawn } = require('child_process');
const chalk = require('chalk');
const ora = require('ora');
const { AIFixEngine } = require('./ai-fix-engine');

class SmartRunner {
  constructor(options = {}) {
    this.options = {
      config: options.config || 'playwright.config.ts',
      workers: options.workers || 4,
      retries: options.retries || 2,
      autoCorrect: options.autoCorrect || false,
      agentType: options.agentType || null, // AI agent type for advanced fixes
      report: options.report || ['html', 'json'],
      screenshots: options.screenshots || 'on-failure',
      video: options.video || 'on-first-retry',
      project: options.project || null,
      grep: options.grep || null,
      headed: options.headed || false,
      debug: options.debug || false,
      timeout: options.timeout || 30000,
      updateSnapshots: options.updateSnapshots || false
    };
    this.results = {
      passed: [],
      failed: [],
      skipped: [],
      corrected: []
    };
  }

  async run() {
    const spinner = ora('Preparing test run...').start();
    
    try {
      // Check if playwright is installed
      await this.checkPlaywright();
      spinner.succeed('Playwright check passed');

      // Build command
      const args = this.buildCommandArgs();
      
      if (this.options.debug) {
        console.log(chalk.gray('Command: npx playwright test'), args.join(' '));
      }

      // Run initial test pass
      console.log(chalk.blue('\n▶ Running tests...\n'));
      const initialResult = await this.executePlaywright(args);
      
      // If auto-correction enabled and tests failed
      if (this.options.autoCorrect && initialResult.failed.length > 0) {
        console.log(chalk.yellow(`\n⚠ ${initialResult.failed.length} tests failed. Attempting auto-correction...\n`));
        
        const corrector = new AutoCorrector({
          agentType: this.options.agentType
        });
        const correctionResults = await corrector.correctTests(initialResult.failed);
        
        // Re-run corrected tests
        if (correctionResults.corrected.length > 0) {
          console.log(chalk.blue('\n▶ Re-running corrected tests...\n'));
          
          for (const corrected of correctionResults.corrected) {
            const retryResult = await this.executePlaywright([
              corrected.file,
              '--grep', corrected.test
            ]);
            
            if (retryResult.failed.length === 0) {
              this.results.corrected.push(corrected);
              console.log(chalk.green(`✓ Fixed: ${corrected.test}`));
            } else {
              // Restore backup
              await corrector.restoreBackup(corrected.file);
              this.results.failed.push(corrected);
            }
          }
        }
      } else {
        this.results = initialResult;
      }

      // Generate reports
      await this.generateReports();
      
      // Print summary
      this.printSummary();
      
      return {
        success: this.results.failed.length === 0,
        stats: this.getStats()
      };
      
    } catch (error) {
      spinner.fail('Test run failed');
      throw error;
    }
  }

  buildCommandArgs() {
    const args = [];
    
    if (this.options.config) {
      args.push('--config', this.options.config);
    }
    
    args.push('--workers', this.options.workers.toString());
    args.push('--retries', this.options.retries.toString());
    args.push('--reporter', this.options.report.join(','));
    
    if (this.options.project) {
      args.push('--project', this.options.project);
    }
    
    if (this.options.grep) {
      args.push('--grep', this.options.grep);
    }
    
    if (this.options.headed) {
      args.push('--headed');
    }
    
    if (this.options.updateSnapshots) {
      args.push('--update-snapshots');
    }
    
    return args;
  }

  executePlaywright(args) {
    return new Promise((resolve) => {
      const child = spawn('npx', ['playwright', 'test', ...args], {
        stdio: 'pipe',
        shell: true
      });
      
      let output = '';
      
      child.stdout.on('data', (data) => {
        const str = data.toString();
        output += str;
        process.stdout.write(str);
      });
      
      child.stderr.on('data', (data) => {
        process.stderr.write(data.toString());
      });
      
      child.on('close', () => {
        // Parse results from output
        const parsed = this.parseOutput(output);
        resolve(parsed);
      });
    });
  }

  parseOutput(output) {
    const results = { passed: [], failed: [], skipped: [], flaky: [] };
    
    // Parse summary
    const summaryMatch = output.match(/(\d+) passed.*?(\d+) failed.*?(\d+) skipped.*?(\d+) flaky/);
    if (summaryMatch) {
      // Extract failed test details
      const failedRegex = /\[.*\] › (.*\.spec\.(ts|js)):(\d+):\d+ › (.*)/g;
      let match;
      while ((match = failedRegex.exec(output)) !== null) {
        results.failed.push({
          file: match[1],
          line: parseInt(match[3], 10),
          title: match[4],
          error: this.extractError(output, match[4])
        });
      }
    }
    
    return results;
  }

  extractError(output, testName) {
    const lines = output.split('\n');
    let capturing = false;
    let error = [];
    
    for (const line of lines) {
      if (line.includes(testName) && line.includes('›')) {
        capturing = true;
      }
      if (capturing) {
        error.push(line);
        if (line.includes('Error:')) break;
      }
    }
    
    return error.join('\n');
  }

  async checkPlaywright() {
    try {
      require.resolve('@playwright/test');
    } catch {
      throw new Error('@playwright/test not found. Run: npm install -D @playwright/test');
    }
  }

  async generateReports() {
    const reportDir = './e2e/results';
    await fs.ensureDir(reportDir);
    
    const report = {
      timestamp: new Date().toISOString(),
      stats: this.getStats(),
      results: this.results
    };
    
    await fs.writeJson(path.join(reportDir, 'smart-runner-report.json'), report, { spaces: 2 });
  }

  getStats() {
    const total = this.results.passed.length + this.results.failed.length + 
                  this.results.skipped.length;
    const passRate = total > 0 ? ((this.results.passed.length / total) * 100).toFixed(2) : 0;
    
    return {
      total,
      passed: this.results.passed.length,
      failed: this.results.failed.length,
      skipped: this.results.skipped.length,
      corrected: this.results.corrected.length,
      passRate: `${passRate}%`
    };
  }

  printSummary() {
    const stats = this.getStats();
    
    console.log('\n' + '='.repeat(60));
    console.log(chalk.bold('TEST RUN SUMMARY'));
    console.log('='.repeat(60));
    console.log(`Total Tests:    ${stats.total}`);
    console.log(chalk.green(`Passed:         ${stats.passed} ✓`));
    console.log(chalk.red(`Failed:         ${stats.failed} ✗`));
    console.log(chalk.gray(`Skipped:        ${stats.skipped} ○`));
    console.log(chalk.yellow(`Auto-Corrected: ${stats.corrected} 🔧`));
    console.log(`Pass Rate:      ${stats.passRate}`);
    console.log('='.repeat(60));
    
    if (stats.failed === 0) {
      console.log(chalk.green('\n✅ All tests passed!'));
    } else {
      console.log(chalk.red(`\n⚠️  ${stats.failed} tests failed.`));
      console.log(chalk.gray('Run with --auto-correct to attempt automatic fixes.'));
    }
  }
}

/**
 * AutoCorrector - Fixes common test failures automatically
 */
class AutoCorrector {
  constructor(options = {}) {
    this.options = {
      agentType: options.agentType || null,
      backupDir: options.backupDir || './e2e/.backups'
    };
    
    if (this.options.agentType) {
      this.aiEngine = new AIFixEngine({
        agentType: this.options.agentType,
        backupDir: this.options.backupDir
      });
    }
  }

  async correctTests(failedTests) {
    const corrected = [];
    
    for (const test of failedTests) {
      let fix;
      
      if (this.aiEngine) {
        // Use AI-powered fixing
        fix = await this.aiEngine.analyzeAndFix(test);
      } else {
        // Use rule-based fixing
        fix = await this.analyzeAndFix(test);
      }
      
      if (fix.success) {
        corrected.push({ ...test, fixes: fix.fixes });
      }
    }
    
    return { corrected };
  }

  async analyzeAndFix(test) {
    const content = await fs.readFile(test.file, 'utf-8');
    let fixed = content;
    const fixes = [];
    
    // Fix 1: Add .first() for strict mode violations
    if (test.error.includes('strict mode violation')) {
      fixed = fixed.replace(
        /page\.locator\(([^)]+)\)\.click\(\)/g,
        'page.locator($1).first().click()'
      );
      fixes.push('Added .first() for strict mode');
    }
    
    // Fix 2: Add explicit waits
    if (test.error.includes('TimeoutError') && test.error.includes('waiting')) {
      fixed = fixed.replace(
        /await page\.goto\(([^)]+)\);/g,
        'await page.goto($1);\n  await page.waitForLoadState("networkidle");'
      );
      fixes.push('Added networkidle wait');
    }
    
    // Fix 3: Scroll into view for visibility issues
    if (test.error.includes('not visible')) {
      fixed = fixed.replace(
        /await (page\.locator\([^)]+\))\.click\(\)/g,
        'await $1.scrollIntoViewIfNeeded();\n  await $1.click()'
      );
      fixes.push('Added scrollIntoView');
    }
    
    if (fixes.length > 0) {
      // Backup original
      await fs.writeFile(`${test.file}.backup`, content);
      // Write fixed
      await fs.writeFile(test.file, fixed);
      
      return { success: true, fixes };
    }
    
    return { success: false, fixes: [] };
  }

  async restoreBackup(file) {
    const backupPath = `${file}.backup`;
    if (await fs.pathExists(backupPath)) {
      const backup = await fs.readFile(backupPath, 'utf-8');
      await fs.writeFile(file, backup);
      await fs.remove(backupPath);
    }
  }
}

module.exports = { SmartRunner, AutoCorrector };
