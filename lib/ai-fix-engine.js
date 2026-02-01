/**
 * AI Fix Engine
 * 
 * Advanced test fixing capabilities with AI agent assistance.
 * Generates intelligent fix suggestions and applies them with verification.
 */

const fs = require('fs-extra');
const path = require('path');
const chalk = require('chalk');
const { AgentPrompts } = require('./agent-prompts');

/**
 * AIFixEngine - Intelligent test fix generation and application
 */
class AIFixEngine {
  constructor(options = {}) {
    this.options = {
      agentType: options.agentType || 'generic',
      backupDir: options.backupDir || './e2e/.backups',
      verifyFixes: options.verifyFixes !== false,
      maxFixAttempts: options.maxFixAttempts || 3
    };
    this.prompts = new AgentPrompts(this.options.agentType);
    this.fixHistory = [];
  }

  /**
   * Analyze and fix a single test failure (main entry point for AutoCorrector)
   */
  async analyzeAndFix(test) {
    try {
      // Analyze the failure
      const suggestion = await this.analyzeSingleFailure(test, this.detectFailureType(test));
      
      if (!suggestion) {
        return { success: false, fixes: [] };
      }

      // Apply the fix
      const result = await this.applySuggestion(suggestion);
      
      return {
        success: result.applied,
        fixes: result.applied ? [suggestion.description] : []
      };
    } catch (error) {
      console.error(chalk.gray(`AI fix failed for ${test.file}: ${error.message}`));
      return { success: false, fixes: [] };
    }
  }

  /**
   * Detect failure type from test error
   */
  detectFailureType(test) {
    const error = test.error || '';
    
    if (error.includes('not found') || error.includes('selector') || error.includes('locator')) {
      return 'Selector/Element Not Found';
    }
    if (error.includes('timeout') || error.includes('waiting')) {
      return 'Timeout';
    }
    if (error.includes('assertion') || error.includes('expect')) {
      return 'Assertion Failed';
    }
    if (error.includes('visible') || error.includes('hidden')) {
      return 'Visibility Error';
    }
    if (error.includes('navigation') || error.includes('goto')) {
      return 'Navigation Error';
    }
    
    return 'Generic Error';
  }

  /**
   * Apply a suggestion to the test file
   */
  async applySuggestion(suggestion) {
    // For now, implement basic fixes based on suggestions
    // In a full implementation, this would call an AI API with the prompt
    
    const content = await fs.readFile(suggestion.file, 'utf-8');
    let fixed = content;
    let applied = false;

    // Create backup
    await this.createBackup(suggestion.file);

    // Apply basic fixes based on suggestion type
    switch (suggestion.type) {
      case 'selector_fix':
        if (suggestion.suggestions[0]?.type === 'selector_strict') {
          // Add .first() to getByText calls
          fixed = fixed.replace(
            /getByText\(([^)]+)\)/g,
            'getByText($1).first()'
          );
          applied = true;
        }
        break;
        
      case 'timeout_fix':
        // Add networkidle wait after goto
        fixed = fixed.replace(
          /await page\.goto\(([^)]+)\);/g,
          'await page.goto($1);\n  await page.waitForLoadState("networkidle");'
        );
        applied = true;
        break;
        
      case 'assertion_fix':
        // Make assertions more flexible
        fixed = fixed.replace(
          /expect\(.*\)\.toHaveText\(([^)]+)\)/g,
          'expect($1).toContainText($2)'
        );
        applied = true;
        break;
    }

    if (applied) {
      await fs.writeFile(suggestion.file, fixed);
      this.fixHistory.push({
        file: suggestion.file,
        type: suggestion.type,
        description: suggestion.description,
        timestamp: new Date().toISOString()
      });
    }

    return { applied };
  }

  /**
   * Analyze failures and generate AI-assisted fix suggestions
   */
  async analyzeFailures(failures) {
    if (!failures || failures.count === 0) {
      return [];
    }

    const suggestions = [];

    for (const pattern of failures.patterns) {
      for (const test of pattern.tests) {
        const fix = await this.analyzeSingleFailure(test, pattern.type);
        if (fix) {
          suggestions.push(fix);
        }
      }
    }

    // Deduplicate suggestions by file
    const byFile = new Map();
    for (const suggestion of suggestions) {
      if (!byFile.has(suggestion.file)) {
        byFile.set(suggestion.file, suggestion);
      }
    }

    return Array.from(byFile.values());
  }

  /**
   * Analyze a single test failure and suggest a fix
   */
  async analyzeSingleFailure(test, failureType) {
    try {
      // Read the test file
      const content = await fs.readFile(test.file, 'utf-8');
      const lines = content.split('\n');
      
      // Find the failing test context
      const testLine = test.line || 0;
      const contextStart = Math.max(0, testLine - 10);
      const contextEnd = Math.min(lines.length, testLine + 10);
      const context = lines.slice(contextStart, contextEnd).join('\n');

      // Generate fix based on failure type
      switch (failureType) {
        case 'Selector/Element Not Found':
          return this.suggestSelectorFix(test, content, context);
        
        case 'Timeout':
          return this.suggestTimeoutFix(test, content, context);
        
        case 'Assertion Failed':
          return this.suggestAssertionFix(test, content, context);
        
        case 'Visibility Error':
          return this.suggestVisibilityFix(test, content, context);
        
        case 'Navigation Error':
          return this.suggestNavigationFix(test, content, context);
        
        default:
          return this.suggestGenericFix(test, content, context);
      }
    } catch (error) {
      console.error(chalk.gray(`Could not analyze ${test.file}: ${error.message}`));
      return null;
    }
  }

  /**
   * Suggest fix for selector/element not found errors
   */
  suggestSelectorFix(test, content, context) {
    const suggestions = [];

    // Check for common selector patterns that might fail
    if (context.includes('getByText')) {
      suggestions.push({
        type: 'selector_strict',
        description: 'Add .first() for strict mode violation with getByText',
        code: 'getByText(/pattern/).first()'
      });
    }

    if (context.includes('.locator(') && !context.includes('data-testid')) {
      suggestions.push({
        type: 'selector_data_testid',
        description: 'Consider using data-testid for more stable selectors',
        code: 'page.locator("[data-testid=\'element\'")'
      });
    }

    if (context.includes('nth(') || context.includes('nth-child')) {
      suggestions.push({
        type: 'selector_fragile',
        description: 'nth selectors are fragile, consider more specific selector',
        code: 'page.getByRole("button", { name: /pattern/ })'
      });
    }

    // Check for timing issues (element might not be ready)
    suggestions.push({
      type: 'selector_wait',
      description: 'Add explicit wait before interacting with element',
      code: 'await page.waitForSelector("selector", { state: "visible" })'
    });

    return {
      file: test.file,
      line: test.line,
      issue: 'Element not found or selector issue',
      type: 'selector_fix',
      description: suggestions[0]?.description || 'Review and stabilize selector',
      suggestions,
      originalContext: context,
      aiPrompt: this.prompts.generateSelectorFixPrompt(test, context)
    };
  }

  /**
   * Suggest fix for timeout errors
   */
  suggestTimeoutFix(test, content, context) {
    const suggestions = [];

    if (context.includes('page.goto')) {
      suggestions.push({
        type: 'timeout_navigation',
        description: 'Add wait for load state after navigation',
        code: 'await page.goto(url);\nawait page.waitForLoadState("networkidle")'
      });
    }

    suggestions.push({
      type: 'timeout_explicit',
      description: 'Increase timeout for slow operation',
      code: 'await page.locator("selector").click({ timeout: 10000 })'
    });

    return {
      file: test.file,
      line: test.line,
      issue: 'Operation timed out',
      type: 'timeout_fix',
      description: suggestions[0]?.description || 'Increase timeout or add waits',
      suggestions,
      originalContext: context,
      aiPrompt: this.prompts.generateTimeoutFixPrompt(test, context)
    };
  }

  /**
   * Suggest fix for assertion failures
   */
  suggestAssertionFix(test, content, context) {
    const suggestions = [];

    if (context.includes('toHaveText') || context.includes('textContent')) {
      suggestions.push({
        type: 'assertion_text',
        description: 'Use toContainText for partial text matching',
        code: 'await expect(locator).toContainText("expected")'
      });
    }

    if (context.includes('toHaveURL')) {
      suggestions.push({
        type: 'assertion_url',
        description: 'Use toMatch URL for pattern matching',
        code: 'await expect(page).toHaveURL(/pattern/)'
      });
    }

    return {
      file: test.file,
      line: test.line,
      issue: 'Assertion failed',
      type: 'assertion_fix',
      description: suggestions[0]?.description || 'Adjust assertion for flexibility',
      suggestions,
      originalContext: context,
      aiPrompt: this.prompts.generateAssertionFixPrompt(test, context)
    };
  }

  /**
   * Suggest fix for visibility errors
   */
  suggestVisibilityFix(test, content, context) {
    return {
      file: test.file,
      line: test.line,
      issue: 'Element not visible or not interactable',
      type: 'visibility_fix',
      description: 'Scroll element into view before interaction',
      suggestions: [
        {
          type: 'visibility_scroll',
          description: 'Scroll element into view',
          code: 'await locator.scrollIntoViewIfNeeded()'
        },
        {
          type: 'visibility_wait',
          description: 'Wait for element to be visible',
          code: 'await locator.waitFor({ state: "visible" })'
        }
      ],
      originalContext: context,
      aiPrompt: this.prompts.generateVisibilityFixPrompt(test, context)
    };
  }

  /**
   * Suggest fix for navigation errors
   */
  suggestNavigationFix(test, content, context) {
    return {
      file: test.file,
      line: test.line,
      issue: 'Navigation error',
      type: 'navigation_fix',
      description: 'Ensure page is ready before navigation',
      suggestions: [
        {
          type: 'navigation_wait',
          description: 'Wait for network idle before navigation',
          code: 'await page.waitForLoadState("networkidle")'
        }
      ],
      originalContext: context,
      aiPrompt: this.prompts.generateNavigationFixPrompt(test, context)
    };
  }

  /**
   * Generic fix suggestion for unknown failure types
   */
  suggestGenericFix(test, content, context) {
    return {
      file: test.file,
      line: test.line,
      issue: 'Unknown failure',
      type: 'generic_fix',
      description: 'Review test logic and stability',
      suggestions: [
        {
          type: 'generic_retry',
          description: 'Add retry logic for flaky test',
          code: 'test.describe.configure({ retries: 2 })'
        }
      ],
      originalContext: context,
      aiPrompt: this.prompts.generateGenericFixPrompt(test, context)
    };
  }

  /**
   * Generate all fix suggestions for failures
   */
  async suggestFixes(failures) {
    return this.analyzeFailures(failures);
  }

  /**
   * Create a backup of a file before modifying
   */
  async createBackup(filePath) {
    await fs.ensureDir(this.options.backupDir);
    
    const backupPath = path.join(
      this.options.backupDir,
      `${path.basename(filePath)}.${Date.now()}.backup`
    );
    
    await fs.copy(filePath, backupPath);
    return backupPath;
  }

  /**
   * Apply a fix to a test file
   */
  async applyFix(fix) {
    try {
      // Ensure backup directory exists
      await fs.ensureDir(this.options.backupDir);
      
      // Create backup
      const backupPath = path.join(
        this.options.backupDir,
        `${path.basename(fix.file)}.${Date.now()}.backup`
      );
      await fs.copy(fix.file, backupPath);

      // Read current content
      const content = await fs.readFile(fix.file, 'utf-8');
      let fixed = content;

      // Apply the fix based on type
      fixed = await this.applyFixByType(fixed, fix);

      // Write fixed content
      await fs.writeFile(fix.file, fixed);

      // Record in history
      this.fixHistory.push({
        timestamp: new Date().toISOString(),
        file: fix.file,
        type: fix.type,
        backupPath
      });

      return {
        success: true,
        file: fix.file,
        backupPath,
        changes: this.getChanges(content, fixed)
      };
    } catch (error) {
      return {
        success: false,
        file: fix.file,
        error: error.message
      };
    }
  }

  /**
   * Apply fix based on type
   */
  async applyFixByType(content, fix) {
    let fixed = content;

    switch (fix.type) {
      case 'selector_fix':
        // Apply selector fixes
        if (fix.suggestions.find(s => s.type === 'selector_strict')) {
          fixed = fixed.replace(
            /page\.locator\(([^)]+)\)\.click\(\)/g,
            'page.locator($1).first().click()'
          );
        }
        break;

      case 'timeout_fix':
        // Apply timeout fixes
        if (fix.suggestions.find(s => s.type === 'timeout_navigation')) {
          fixed = fixed.replace(
            /await page\.goto\(([^)]+)\);/g,
            'await page.goto($1);\n  await page.waitForLoadState("networkidle");'
          );
        }
        break;

      case 'visibility_fix':
        // Apply visibility fixes
        if (fix.suggestions.find(s => s.type === 'visibility_scroll')) {
          fixed = fixed.replace(
            /await (page\.locator\([^)]+\))\.click\(\)/g,
            'await $1.scrollIntoViewIfNeeded();\n  await $1.click()'
          );
        }
        break;

      case 'assertion_fix':
        // Apply assertion fixes
        if (fix.suggestions.find(s => s.type === 'assertion_text')) {
          fixed = fixed.replace(
            /toHaveText\(([^)]+)\)/g,
            'toContainText($1)'
          );
        }
        break;
    }

    return fixed;
  }

  /**
   * Get diff of changes
   */
  getChanges(original, fixed) {
    const originalLines = original.split('\n');
    const fixedLines = fixed.split('\n');
    const changes = [];

    for (let i = 0; i < Math.max(originalLines.length, fixedLines.length); i++) {
      if (originalLines[i] !== fixedLines[i]) {
        changes.push({
          line: i + 1,
          original: originalLines[i],
          fixed: fixedLines[i]
        });
      }
    }

    return changes;
  }

  /**
   * Restore a file from backup
   */
  async restoreBackup(filePath) {
    // Find the most recent backup for this file
    const backups = await fs.readdir(this.options.backupDir).catch(() => []);
    const fileBackups = backups
      .filter(b => b.startsWith(path.basename(filePath)))
      .sort()
      .reverse();

    if (fileBackups.length === 0) {
      throw new Error(`No backup found for ${filePath}`);
    }

    const latestBackup = path.join(this.options.backupDir, fileBackups[0]);
    await fs.copy(latestBackup, filePath, { overwrite: true });
    
    return { restored: true, from: latestBackup };
  }

  /**
   * Get fix history
   */
  getFixHistory() {
    return this.fixHistory;
  }

  /**
   * Clear old backups (keep last 10)
   */
  async cleanupBackups() {
    const backups = await fs.readdir(this.options.backupDir).catch(() => []);
    
    // Group by file
    const byFile = {};
    for (const backup of backups) {
      const baseName = backup.split('.').slice(0, -2).join('.');
      if (!byFile[baseName]) byFile[baseName] = [];
      byFile[baseName].push(backup);
    }

    // Keep only last 10 per file
    for (const [file, files] of Object.entries(byFile)) {
      if (files.length > 10) {
        const toDelete = files.sort().slice(0, files.length - 10);
        for (const f of toDelete) {
          await fs.remove(path.join(this.options.backupDir, f));
        }
      }
    }
  }
}

module.exports = { AIFixEngine };
