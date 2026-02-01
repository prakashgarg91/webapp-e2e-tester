/**
 * Agent Bridge
 * 
 * Standardized interface for AI coding agents (Kimi, Claude, OpenCode, etc.)
 * to interact with the E2E testing system. Provides structured input/output
 * formats and action protocols for autonomous test improvement.
 */

const fs = require('fs-extra');
const path = require('path');
const chalk = require('chalk');

/**
 * AgentBridge - Main entry point for AI agent integration
 */
class AgentBridge {
  constructor(options = {}) {
    this.options = {
      outputFormat: options.outputFormat || 'agent-json',
      agentType: options.agentType || 'generic',
      workingDir: options.workingDir || process.cwd(),
      enableFixSuggestions: options.enableFixSuggestions !== false,
      maxIterations: options.maxIterations || 10
    };
    this.sessionState = {
      iteration: 0,
      fixesApplied: [],
      testHistory: [],
      currentStatus: 'idle'
    };
  }

  /**
   * Initialize a new agent session
   */
  async initSession(appUrl, options = {}) {
    this.sessionState = {
      iteration: 0,
      fixesApplied: [],
      testHistory: [],
      currentStatus: 'initializing',
      appUrl,
      startTime: new Date().toISOString()
    };

    await this.saveSessionState();
    return this.formatForAgent({
      type: 'session_initialized',
      message: 'Agent session initialized',
      appUrl,
      capabilities: this.getCapabilities()
    });
  }

  /**
   * Get available capabilities for the agent
   */
  getCapabilities() {
    return {
      testGeneration: true,
      testExecution: true,
      autoCorrection: true,
      aiAssistedFixing: true,
      coverageAnalysis: true,
      recursiveImprovement: true,
      actions: [
        'generate_tests',
        'run_tests',
        'analyze_failures',
        'suggest_fixes',
        'apply_fix',
        'restore_backup',
        'report_status'
      ]
    };
  }

  /**
   * Process an action request from an AI agent
   */
  async processAction(action, params = {}) {
    const { SmartRunner } = require('./runner');
    const { TestGenerator } = require('./generator');
    const { ReportAnalyzer } = require('./analyzer');
    const { AIFixEngine } = require('./ai-fix-engine');

    switch (action) {
      case 'generate_tests':
        return this.handleGenerateTests(params);
      
      case 'run_tests':
        return this.handleRunTests(params);
      
      case 'analyze_failures':
        return this.handleAnalyzeFailures(params);
      
      case 'suggest_fixes':
        return this.handleSuggestFixes(params);
      
      case 'apply_fix':
        return this.handleApplyFix(params);
      
      case 'restore_backup':
        return this.handleRestoreBackup(params);
      
      case 'get_session_state':
        return this.formatForAgent({
          type: 'session_state',
          state: this.sessionState
        });
      
      default:
        return this.formatForAgent({
          type: 'error',
          message: `Unknown action: ${action}`,
          availableActions: this.getCapabilities().actions
        });
    }
  }

  /**
   * Handle test generation request
   */
  async handleGenerateTests(params) {
    const { TestGenerator } = require('./generator');
    
    const generator = new TestGenerator({
      url: params.url || this.sessionState.appUrl,
      outputDir: params.outputDir || './e2e/tests',
      flows: params.flows || ['all'],
      coverage: params.coverage || 'comprehensive'
    });

    try {
      await generator.generate();
      
      // Get list of generated files
      const outputDir = params.outputDir || './e2e/tests';
      const files = await fs.readdir(outputDir).catch(() => []);
      const testFiles = files.filter(f => f.endsWith('.spec.ts') || f.endsWith('.spec.js'));

      return this.formatForAgent({
        type: 'tests_generated',
        message: `Generated ${testFiles.length} test files`,
        files: testFiles.map(f => path.join(outputDir, f)),
        flows: params.flows || ['all']
      });
    } catch (error) {
      return this.formatForAgent({
        type: 'error',
        message: `Test generation failed: ${error.message}`
      });
    }
  }

  /**
   * Handle test execution request
   */
  async handleRunTests(params) {
    const { SmartRunner } = require('./runner');
    
    const runner = new SmartRunner({
      workers: params.workers || 4,
      retries: params.retries || 2,
      autoCorrect: params.autoCorrect || false,
      grep: params.grep || null
    });

    try {
      const result = await runner.run();
      
      // Update session state
      this.sessionState.iteration++;
      this.sessionState.testHistory.push({
        iteration: this.sessionState.iteration,
        timestamp: new Date().toISOString(),
        success: result.success,
        stats: result.stats
      });
      this.sessionState.currentStatus = result.success ? 'tests_passing' : 'tests_failing';
      await this.saveSessionState();

      return this.formatForAgent({
        type: 'test_run_complete',
        success: result.success,
        stats: result.stats,
        iteration: this.sessionState.iteration,
        needsAttention: !result.success,
        recommendedNextAction: result.success ? null : 'analyze_failures'
      });
    } catch (error) {
      return this.formatForAgent({
        type: 'error',
        message: `Test run failed: ${error.message}`
      });
    }
  }

  /**
   * Handle failure analysis request
   */
  async handleAnalyzeFailures(params) {
    const { ReportAnalyzer } = require('./analyzer');
    
    const analyzer = new ReportAnalyzer({
      inputDir: params.inputDir || './e2e/results',
      outputFormat: 'json'
    });

    try {
      const analysis = await analyzer.analyze();
      
      // Enhance with fix suggestions if enabled
      let fixSuggestions = null;
      if (this.options.enableFixSuggestions && analysis.failures.count > 0) {
        const { AIFixEngine } = require('./ai-fix-engine');
        const fixEngine = new AIFixEngine({ agentType: this.options.agentType });
        fixSuggestions = await fixEngine.analyzeFailures(analysis.failures);
      }

      return this.formatForAgent({
        type: 'failure_analysis',
        summary: analysis.summary,
        failures: analysis.failures,
        recommendations: analysis.recommendations,
        fixSuggestions,
        actionable: analysis.failures.count > 0
      });
    } catch (error) {
      return this.formatForAgent({
        type: 'error',
        message: `Analysis failed: ${error.message}`
      });
    }
  }

  /**
   * Handle fix suggestion request
   */
  async handleSuggestFixes(params) {
    const { AIFixEngine } = require('./ai-fix-engine');
    
    const fixEngine = new AIFixEngine({
      agentType: this.options.agentType
    });

    try {
      const suggestions = await fixEngine.suggestFixes(params.failures || []);
      
      return this.formatForAgent({
        type: 'fix_suggestions',
        suggestions,
        applyCommand: 'apply_fix'
      });
    } catch (error) {
      return this.formatForAgent({
        type: 'error',
        message: `Fix suggestion failed: ${error.message}`
      });
    }
  }

  /**
   * Handle apply fix request
   */
  async handleApplyFix(params) {
    const { AIFixEngine } = require('./ai-fix-engine');
    
    const fixEngine = new AIFixEngine({
      agentType: this.options.agentType
    });

    try {
      const result = await fixEngine.applyFix(params.fix);
      
      if (result.success) {
        this.sessionState.fixesApplied.push({
          iteration: this.sessionState.iteration,
          timestamp: new Date().toISOString(),
          file: params.fix.file,
          type: params.fix.type
        });
        await this.saveSessionState();
      }

      return this.formatForAgent({
        type: 'fix_applied',
        success: result.success,
        file: params.fix.file,
        changes: result.changes,
        backupPath: result.backupPath
      });
    } catch (error) {
      return this.formatForAgent({
        type: 'error',
        message: `Apply fix failed: ${error.message}`
      });
    }
  }

  /**
   * Handle restore backup request
   */
  async handleRestoreBackup(params) {
    const { AIFixEngine } = require('./ai-fix-engine');
    
    const fixEngine = new AIFixEngine({
      agentType: this.options.agentType
    });

    try {
      await fixEngine.restoreBackup(params.file);
      
      return this.formatForAgent({
        type: 'backup_restored',
        file: params.file
      });
    } catch (error) {
      return this.formatForAgent({
        type: 'error',
        message: `Restore failed: ${error.message}`
      });
    }
  }

  /**
   * Format output for AI agent consumption
   */
  formatForAgent(data) {
    const base = {
      timestamp: new Date().toISOString(),
      agent: this.options.agentType,
      version: require('../package.json').version
    };

    switch (this.options.outputFormat) {
      case 'agent-json':
        return { ...base, ...data };
      
      case 'markdown':
        return this.formatAsMarkdown({ ...base, ...data });
      
      case 'xml':
        return this.formatAsXml({ ...base, ...data });
      
      default:
        return { ...base, ...data };
    }
  }

  /**
   * Format output as markdown for agents that prefer it
   */
  formatAsMarkdown(data) {
    let md = `# E2E Test Agent Response\n\n`;
    md += `**Type:** ${data.type}\n`;
    md += `**Timestamp:** ${data.timestamp}\n\n`;

    if (data.message) {
      md += `## Message\n\n${data.message}\n\n`;
    }

    if (data.stats) {
      md += `## Test Stats\n\n`;
      md += `- Total: ${data.stats.total}\n`;
      md += `- Passed: ${data.stats.passed}\n`;
      md += `- Failed: ${data.stats.failed}\n`;
      md += `- Pass Rate: ${data.stats.passRate}\n\n`;
    }

    if (data.failures && data.failures.count > 0) {
      md += `## Failures (${data.failures.count})\n\n`;
      for (const pattern of data.failures.patterns) {
        md += `### ${pattern.type} (${pattern.count})\n`;
        for (const test of pattern.tests.slice(0, 3)) {
          md += `- ${test.name} (${test.file}:${test.line})\n`;
        }
        if (pattern.tests.length > 3) {
          md += `- ... and ${pattern.tests.length - 3} more\n`;
        }
        md += '\n';
      }
    }

    if (data.fixSuggestions) {
      md += `## Fix Suggestions\n\n`;
      for (const suggestion of data.fixSuggestions) {
        md += `### ${suggestion.file}\n`;
        md += `- **Issue:** ${suggestion.issue}\n`;
        md += `- **Suggested Fix:** ${suggestion.description}\n\n`;
      }
    }

    return md;
  }

  /**
   * Format output as XML for agents that prefer structured markup
   */
  formatAsXml(data) {
    const objToXml = (obj, indent = 0) => {
      const spaces = '  '.repeat(indent);
      let xml = '';
      
      for (const [key, value] of Object.entries(obj)) {
        if (value === null || value === undefined) continue;
        
        const tag = key.replace(/[^a-zA-Z0-9_]/g, '_');
        
        if (Array.isArray(value)) {
          xml += `${spaces}<${tag}>\n`;
          for (const item of value) {
            if (typeof item === 'object') {
              xml += `${spaces}  <item>\n${objToXml(item, indent + 2)}${spaces}  </item>\n`;
            } else {
              xml += `${spaces}  <item>${escapeXml(String(item))}</item>\n`;
            }
          }
          xml += `${spaces}</${tag}>\n`;
        } else if (typeof value === 'object') {
          xml += `${spaces}<${tag}>\n${objToXml(value, indent + 1)}${spaces}</${tag}>\n`;
        } else {
          xml += `${spaces}<${tag}>${escapeXml(String(value))}</${tag}>\n`;
        }
      }
      
      return xml;
    };

    return `<?xml version="1.0" encoding="UTF-8"?>\n<agent_response>\n${objToXml(data)}</agent_response>`;
  }

  /**
   * Save session state to disk
   */
  async saveSessionState() {
    const statePath = path.join(this.options.workingDir, '.e2e-agent-session.json');
    await fs.writeJson(statePath, this.sessionState, { spaces: 2 });
  }

  /**
   * Load session state from disk
   */
  async loadSessionState() {
    const statePath = path.join(this.options.workingDir, '.e2e-agent-session.json');
    try {
      this.sessionState = await fs.readJson(statePath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get next recommended action based on current state
   */
  getRecommendedAction() {
    const state = this.sessionState;

    if (state.iteration === 0) {
      return { action: 'generate_tests', reason: 'Initial setup - need test files' };
    }

    const lastRun = state.testHistory[state.testHistory.length - 1];
    if (!lastRun) {
      return { action: 'run_tests', reason: 'No test runs yet' };
    }

    if (lastRun.success) {
      return { action: 'report_status', reason: 'All tests passing' };
    }

    // Check if we've been fixing the same issue repeatedly
    const recentFixes = state.fixesApplied.slice(-3);
    if (recentFixes.length >= 3) {
      const files = recentFixes.map(f => f.file);
      const uniqueFiles = new Set(files);
      if (uniqueFiles.size < files.length) {
        return { 
          action: 'escalate', 
          reason: 'Same file being fixed multiple times - may need manual review' 
        };
      }
    }

    return { action: 'analyze_failures', reason: 'Tests failing - need analysis' };
  }
}

function escapeXml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

module.exports = { AgentBridge };
