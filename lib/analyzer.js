/**
 * Report Analyzer
 * 
 * Analyzes test results and generates comprehensive reports
 * including trends, failure patterns, and recommendations.
 */

const fs = require('fs-extra');
const path = require('path');
const chalk = require('chalk');

class ReportAnalyzer {
  constructor(options = {}) {
    this.options = {
      inputDir: options.inputDir || './e2e/results',
      outputFormat: options.outputFormat || 'summary',
      outputFile: options.outputFile || null,
      showTrends: options.showTrends !== false
    };
    this.history = [];
  }

  async analyze() {
    console.log(chalk.blue('📊 Analyzing test results...\n'));

    const report = await this.loadReport();
    if (!report) {
      throw new Error('No test reports found. Run tests first.');
    }

    // Load history for trend analysis
    if (this.options.showTrends) {
      await this.loadHistory();
    }

    // Perform analysis
    const analysis = {
      summary: this.generateSummary(report),
      trends: this.analyzeTrends(report),
      failures: this.analyzeFailures(report),
      recommendations: this.generateRecommendations(report),
      coverage: this.analyzeCoverage(report)
    };

    // Output results
    await this.output(analysis);

    // Save to history
    await this.saveToHistory(report);

    return analysis;
  }

  async loadReport() {
    const smartReportPath = path.join(this.options.inputDir, 'smart-runner-report.json');
    const playwrightReportPath = path.join(this.options.inputDir, 'report.json');

    try {
      const data = await fs.readJson(smartReportPath);
      return data;
    } catch {
      try {
        const data = await fs.readJson(playwrightReportPath);
        return this.transformPlaywrightReport(data);
      } catch {
        return null;
      }
    }
  }

  transformPlaywrightReport(data) {
    const suites = data.suites || [];
    const specs = suites.flatMap(s => s.specs || []);
    const tests = specs.flatMap(s => s.tests || []);

    return {
      stats: {
        total: tests.length,
        passed: tests.filter(t => t.status === 'passed').length,
        failed: tests.filter(t => t.status === 'failed').length,
        skipped: tests.filter(t => t.status === 'skipped').length,
        flaky: tests.filter(t => t.status === 'flaky').length,
        corrected: 0
      },
      failed: tests.filter(t => t.status === 'failed').map(t => ({
        test: t.title,
        file: t.file,
        error: t.results?.[0]?.error?.message || 'Unknown error'
      }))
    };
  }

  generateSummary(report) {
    const { stats } = report;
    const total = stats.passed + stats.failed + stats.skipped;
    const passRate = total > 0 ? ((stats.passed / total) * 100).toFixed(2) : 0;

    return {
      total,
      passed: stats.passed,
      failed: stats.failed,
      skipped: stats.skipped,
      flaky: stats.flaky || 0,
      corrected: stats.corrected || 0,
      passRate: `${passRate}%`,
      duration: this.formatDuration(report.duration || 0)
    };
  }

  analyzeTrends(report) {
    if (this.history.length < 2) {
      return { available: false, message: 'Not enough historical data' };
    }

    const lastRun = this.history[this.history.length - 1];
    const current = report.stats;
    const previous = lastRun.stats;

    return {
      available: true,
      passRateChange: (current.passRate - previous.passRate).toFixed(2),
      durationChange: current.duration - previous.duration,
      failedChange: current.failed - previous.failed,
      trend: current.passRate > previous.passRate ? 'improving' : 
             current.passRate < previous.passRate ? 'declining' : 'stable',
      historySize: this.history.length
    };
  }

  analyzeFailures(report) {
    if (!report.failed || report.failed.length === 0) {
      return { count: 0, patterns: [] };
    }

    const patterns = {};

    for (const failure of report.failed) {
      const type = this.categorizeFailure(failure.error);
      if (!patterns[type]) {
        patterns[type] = { count: 0, tests: [] };
      }
      patterns[type].count++;
      patterns[type].tests.push({
        name: failure.test,
        file: failure.file,
        line: failure.line
      });
    }

    return {
      count: report.failed.length,
      patterns: Object.entries(patterns)
        .map(([type, data]) => ({ type, ...data }))
        .sort((a, b) => b.count - a.count)
    };
  }

  categorizeFailure(error) {
    if (!error) return 'Unknown';
    
    const errorStr = error.toString().toLowerCase();

    if (errorStr.includes('selector') || errorStr.includes('waiting for selector')) {
      return 'Selector/Element Not Found';
    }
    if (errorStr.includes('assert') || errorStr.includes('expect')) {
      return 'Assertion Failed';
    }
    if (errorStr.includes('timeout')) {
      return 'Timeout';
    }
    if (errorStr.includes('navigation')) {
      return 'Navigation Error';
    }
    if (errorStr.includes('network') || errorStr.includes('fetch')) {
      return 'Network Error';
    }
    if (errorStr.includes('visible')) {
      return 'Visibility Error';
    }

    return 'Other';
  }

  generateRecommendations(report) {
    const recommendations = [];
    const { stats } = report;

    // Pass rate recommendations
    const passRateNum = parseFloat(stats.passRate);
    if (passRateNum < 80) {
      recommendations.push({
        priority: 'high',
        category: 'Stability',
        message: 'Pass rate is below 80%. Review failing tests and consider adding more retries.'
      });
    }

    // Failure pattern recommendations
    const failureAnalysis = this.analyzeFailures(report);
    
    const selectorFailures = failureAnalysis.patterns.find(p => p.type === 'Selector/Element Not Found');
    if (selectorFailures && selectorFailures.count > 3) {
      recommendations.push({
        priority: 'high',
        category: 'Selectors',
        message: `Multiple selector failures (${selectorFailures.count}). Add data-testid attributes for more stable tests.`
      });
    }

    const timeoutFailures = failureAnalysis.patterns.find(p => p.type === 'Timeout');
    if (timeoutFailures && timeoutFailures.count > 2) {
      recommendations.push({
        priority: 'medium',
        category: 'Performance',
        message: `Multiple timeouts (${timeoutFailures.count}). Consider increasing timeouts or optimizing app performance.`
      });
    }

    return recommendations;
  }

  analyzeCoverage(report) {
    return {
      totalTests: report.stats.total,
      coverage: 'basic', // Could be enhanced with actual code coverage
      flows: this.extractFlows(report)
    };
  }

  extractFlows(report) {
    const tests = [];
    
    if (report.passed) tests.push(...report.passed);
    if (report.failed) tests.push(...report.failed);

    const flows = {};
    
    for (const test of tests) {
      const file = test.file || '';
      const flowName = path.basename(file, '.spec.ts')
        .replace(/[-_]/g, ' ')
        .replace(/\b\w/g, l => l.toUpperCase());
      
      if (!flows[flowName]) {
        flows[flowName] = { name: flowName, tests: 0, passed: 0 };
      }
      
      flows[flowName].tests++;
      if (report.passed?.some(p => p.test === test.test || p.title === test.title)) {
        flows[flowName].passed++;
      }
    }

    return Object.values(flows);
  }

  async output(analysis) {
    switch (this.options.outputFormat) {
      case 'json':
        await this.outputJson(analysis);
        break;
      case 'agent-json':
        await this.outputAgentJson(analysis);
        break;
      case 'markdown':
        this.outputMarkdown(analysis);
        break;
      case 'html':
        await this.outputHtml(analysis);
        break;
      default:
        this.outputSummary(analysis);
    }
  }

  outputSummary(analysis) {
    const { summary, trends, failures, recommendations } = analysis;

    console.log('='.repeat(60));
    console.log(chalk.bold('TEST ANALYSIS REPORT'));
    console.log('='.repeat(60));
    console.log();

    // Summary
    console.log(chalk.blue('Summary'));
    console.log('-'.repeat(40));
    console.log(`Total Tests:    ${summary.total}`);
    console.log(chalk.green(`Passed:         ${summary.passed} ✓`));
    console.log(chalk.red(`Failed:         ${summary.failed} ✗`));
    console.log(chalk.gray(`Skipped:        ${summary.skipped} ○`));
    console.log(`Pass Rate:      ${chalk.bold(summary.passRate)}`);
    console.log(`Duration:       ${summary.duration}`);
    console.log();

    // Trends
    if (trends.available) {
      console.log(chalk.blue('Trends'));
      console.log('-'.repeat(40));
      const trendIcon = trends.trend === 'improving' ? '📈' : 
                       trends.trend === 'declining' ? '📉' : '➡️';
      console.log(`${trendIcon} ${trends.trend} (last ${trends.historySize} runs)`);
      console.log(`Pass Rate Δ: ${trends.passRateChange > 0 ? '+' : ''}${trends.passRateChange}%`);
      console.log();
    }

    // Failures
    if (failures.count > 0) {
      console.log(chalk.blue('Failure Patterns'));
      console.log('-'.repeat(40));
      for (const pattern of failures.patterns.slice(0, 5)) {
        console.log(`${pattern.type}: ${chalk.red(pattern.count)}`);
      }
      console.log();
    }

    // Recommendations
    if (recommendations.length > 0) {
      console.log(chalk.blue('Recommendations'));
      console.log('-'.repeat(40));
      for (const rec of recommendations) {
        const color = rec.priority === 'high' ? chalk.red : 
                     rec.priority === 'medium' ? chalk.yellow : chalk.gray;
        console.log(color(`[${rec.priority.toUpperCase()}] ${rec.message}`));
      }
      console.log();
    }

    console.log('='.repeat(60));
  }

  async outputJson(analysis) {
    const output = JSON.stringify(analysis, null, 2);
    
    if (this.options.outputFile) {
      await fs.writeFile(this.options.outputFile, output);
      console.log(chalk.green(`Report saved to: ${this.options.outputFile}`));
    } else {
      console.log(output);
    }
  }

  async outputAgentJson(analysis) {
    // Agent-friendly JSON output with structured action items
    const agentOutput = {
      timestamp: new Date().toISOString(),
      type: 'analysis_complete',
      actionable: analysis.failures.count > 0,
      summary: analysis.summary,
      failures: analysis.failures,
      recommendations: analysis.recommendations.map(r => ({
        priority: r.priority,
        category: r.category,
        action: r.message,
        automated: r.category === 'Selectors' || r.category === 'Timeout'
      })),
      nextActions: this.generateNextActions(analysis)
    };

    const output = JSON.stringify(agentOutput, null, 2);
    
    if (this.options.outputFile) {
      await fs.writeFile(this.options.outputFile, output);
    } else {
      console.log(output);
    }
  }

  generateNextActions(analysis) {
    const actions = [];
    
    if (analysis.failures.count > 0) {
      // Group failures by type
      for (const pattern of analysis.failures.patterns) {
        if (pattern.type === 'Selector/Element Not Found') {
          actions.push({
            type: 'fix_selectors',
            description: `Fix ${pattern.count} selector issues`,
            automated: true,
            files: pattern.tests.map(t => t.file)
          });
        } else if (pattern.type === 'Timeout') {
          actions.push({
            type: 'add_waits',
            description: `Add waits for ${pattern.count} timeout issues`,
            automated: true,
            files: pattern.tests.map(t => t.file)
          });
        } else if (pattern.type === 'Assertion Failed') {
          actions.push({
            type: 'fix_assertions',
            description: `Review ${pattern.count} failing assertions`,
            automated: false,
            files: pattern.tests.map(t => t.file)
          });
        }
      }
    }
    
    if (actions.length === 0) {
      actions.push({
        type: 'none',
        description: 'No actions needed - tests are passing',
        automated: true
      });
    }
    
    return actions;
  }

  outputMarkdown(analysis) {
    const { summary, recommendations } = analysis;

    let md = '# Test Analysis Report\n\n';
    
    md += '## Summary\n\n';
    md += `| Metric | Value |\n`;
    md += `|--------|-------|\n`;
    md += `| Total Tests | ${summary.total} |\n`;
    md += `| Passed | ${summary.passed} |\n`;
    md += `| Failed | ${summary.failed} |\n`;
    md += `| Pass Rate | ${summary.passRate} |\n`;
    md += `| Duration | ${summary.duration} |\n\n`;

    if (recommendations.length > 0) {
      md += '## Recommendations\n\n';
      for (const rec of recommendations) {
        md += `- **${rec.priority.toUpperCase()}** [${rec.category}]: ${rec.message}\n`;
      }
      md += '\n';
    }

    if (this.options.outputFile) {
      fs.writeFileSync(this.options.outputFile, md);
      console.log(chalk.green(`Report saved to: ${this.options.outputFile}`));
    } else {
      console.log(md);
    }
  }

  async outputHtml(analysis) {
    const html = this.generateHtmlReport(analysis);
    
    const outputPath = this.options.outputFile || 
                      path.join(this.options.inputDir, 'analysis-report.html');
    
    await fs.writeFile(outputPath, html);
    console.log(chalk.green(`HTML report saved to: ${outputPath}`));
  }

  generateHtmlReport(analysis) {
    // Simplified HTML report generation
    const { summary, recommendations } = analysis;
    
    return `<!DOCTYPE html>
<html>
<head>
  <title>Test Analysis Report</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; background: #f5f5f5; }
    .container { max-width: 900px; margin: 0 auto; background: white; padding: 30px; border-radius: 8px; }
    .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin: 20px 0; }
    .stat { text-align: center; padding: 20px; border-radius: 8px; }
    .stat.pass { background: #d4edda; }
    .stat.fail { background: #f8d7da; }
    .stat.info { background: #e2e3e5; }
    .stat-value { font-size: 32px; font-weight: bold; }
    .recommendation { padding: 10px; margin: 5px 0; border-left: 3px solid; }
    .recommendation.high { border-color: #dc3545; background: #f8d7da; }
    .recommendation.medium { border-color: #ffc107; background: #fff3cd; }
    h1, h2 { color: #333; }
  </style>
</head>
<body>
  <div class="container">
    <h1>Test Analysis Report</h1>
    
    <h2>Summary</h2>
    <div class="stats">
      <div class="stat pass">
        <div class="stat-value">${summary.passed}</div>
        <div>Passed</div>
      </div>
      <div class="stat fail">
        <div class="stat-value">${summary.failed}</div>
        <div>Failed</div>
      </div>
      <div class="stat info">
        <div class="stat-value">${summary.passRate}</div>
        <div>Pass Rate</div>
      </div>
    </div>

    <h2>Recommendations</h2>
    ${recommendations.map(r => `
      <div class="recommendation ${r.priority}">
        <strong>[${r.category}]</strong> ${r.message}
      </div>
    `).join('')}
  </div>
</body>
</html>`;
  }

  async loadHistory() {
    try {
      const historyPath = path.join(this.options.inputDir, '.history.json');
      this.history = await fs.readJson(historyPath);
    } catch {
      this.history = [];
    }
  }

  async saveToHistory(report) {
    const historyPath = path.join(this.options.inputDir, '.history.json');
    
    this.history.push({
      timestamp: new Date().toISOString(),
      stats: report.stats
    });

    // Keep only last 10 runs
    if (this.history.length > 10) {
      this.history = this.history.slice(-10);
    }

    await fs.writeJson(historyPath, this.history);
  }

  formatDuration(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    
    if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    }
    return `${seconds}s`;
  }
}

module.exports = { ReportAnalyzer };
