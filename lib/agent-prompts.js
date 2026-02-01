/**
 * Agent Prompts
 * 
 * Provides prompts and instructions tailored for different AI coding agents:
 * - Kimi
 * - Claude Code
 * - OpenCode
 * - Generic AI agents
 */

/**
 * AgentPrompts - Generates context-specific prompts for different AI agents
 */
class AgentPrompts {
  constructor(agentType = 'generic') {
    this.agentType = agentType;
  }

  /**
   * Get agent-specific system prompt
   */
  getSystemPrompt() {
    const prompts = {
      kimi: `You are Kimi, an AI coding assistant specializing in fixing E2E test failures.
Your task is to analyze test failures and provide precise fixes.
Always provide complete, working code changes.`,

      claude: `You are Claude Code, an AI assistant helping fix Playwright E2E tests.
Analyze test failures carefully and suggest specific, targeted fixes.
Prefer stable selectors like data-testid over fragile ones.`,

      opencode: `You are OpenCode, an AI coding agent focused on test automation.
Fix E2E test failures by analyzing error patterns and applying best practices.
Ensure fixes maintain test intent while improving stability.`,

      generic: `You are an AI coding assistant helping fix E2E test failures.
Analyze the test failure and provide a specific fix.
Use Playwright best practices for stable, maintainable tests.`
    };

    return prompts[this.agentType] || prompts.generic;
  }

  /**
   * Generate prompt for selector fix
   */
  generateSelectorFixPrompt(test, context) {
    const basePrompt = `Fix a selector/element not found error in this Playwright test.

## Test Information
- File: ${test.file}
- Line: ${test.line}
- Test: ${test.name || 'Unknown'}

## Failing Code Context
\`\`\`typescript
${context}
\`\`\`

## Common Fixes to Consider
1. Add .first() for strict mode violations: \`locator.first().click()\`
2. Use data-testid attributes: \`[data-testid="element"]\`
3. Wait for element: \`await page.waitForSelector('selector')\`
4. Use getByRole: \`page.getByRole('button', { name: /text/ })\`

## Instructions
1. Analyze the failing selector
2. Identify why it's failing (strict mode, timing, selector fragility)
3. Provide the exact code fix
4. Ensure the fix maintains the test's intent

Provide your fix as a code block with the corrected line(s).`;

    return `${this.getSystemPrompt()}\n\n${basePrompt}`;
  }

  /**
   * Generate prompt for timeout fix
   */
  generateTimeoutFixPrompt(test, context) {
    const basePrompt = `Fix a timeout error in this Playwright test.

## Test Information
- File: ${test.file}
- Line: ${test.line}
- Test: ${test.name || 'Unknown'}

## Failing Code Context
\`\`\`typescript
${context}
\`\`\`

## Common Fixes to Consider
1. Add networkidle wait after navigation:
   \`await page.goto(url); await page.waitForLoadState('networkidle');\`
   
2. Increase operation timeout:
   \`await locator.click({ timeout: 10000 });\`
   
3. Wait for element ready:
   \`await locator.waitFor({ state: 'visible' });\`

## Instructions
1. Identify what's timing out (navigation, element, operation)
2. Add appropriate waits or increase timeouts
3. Don't over-wait - be precise about what's needed

Provide your fix as a code block with the corrected line(s).`;

    return `${this.getSystemPrompt()}\n\n${basePrompt}`;
  }

  /**
   * Generate prompt for assertion fix
   */
  generateAssertionFixPrompt(test, context) {
    const basePrompt = `Fix an assertion failure in this Playwright test.

## Test Information
- File: ${test.file}
- Line: ${test.line}
- Test: ${test.name || 'Unknown'}

## Failing Code Context
\`\`\`typescript
${context}
\`\`\`

## Common Fixes to Consider
1. Use flexible text matching:
   - Change \`toHaveText()\` to \`toContainText()\` for partial matches
   - Use regex patterns: \`toHaveText(/pattern/i)\` for case-insensitive
   
2. Wait for content to be ready:
   - Add \`await expect(locator).toBeVisible();\` before text assertions
   
3. Use web-first assertions:
   - Prefer \`expect(locator)\` over \`expect(await locator.textContent())\`

## Instructions
1. Identify what assertion is failing
2. Determine if it's a timing issue or strict matching
3. Provide a more flexible or reliable assertion
4. Maintain the test's verification intent

Provide your fix as a code block with the corrected assertion.`;

    return `${this.getSystemPrompt()}\n\n${basePrompt}`;
  }

  /**
   * Generate prompt for visibility fix
   */
  generateVisibilityFixPrompt(test, context) {
    const basePrompt = `Fix a visibility/interaction error in this Playwright test.

## Test Information
- File: ${test.file}
- Line: ${test.line}
- Test: ${test.name || 'Unknown'}

## Failing Code Context
\`\`\`typescript
${context}
\`\`\`

## Common Fixes to Consider
1. Scroll into view before clicking:
   \`await locator.scrollIntoViewIfNeeded();\`
   
2. Wait for visibility:
   \`await locator.waitFor({ state: 'visible' });\`
   
3. Check if overlay is blocking:
   \`await expect(locator).toBeEnabled();\`

## Instructions
1. Determine why the element isn't interactable
2. Add appropriate visibility/enabled checks
3. Handle any overlay or scrolling issues

Provide your fix as a code block with the corrected line(s).`;

    return `${this.getSystemPrompt()}\n\n${basePrompt}`;
  }

  /**
   * Generate prompt for navigation fix
   */
  generateNavigationFixPrompt(test, context) {
    const basePrompt = `Fix a navigation error in this Playwright test.

## Test Information
- File: ${test.file}
- Line: ${test.line}
- Test: ${test.name || 'Unknown'}

## Failing Code Context
\`\`\`typescript
${context}
\`\`\`

## Common Fixes to Consider
1. Wait for load state:
   \`await page.waitForLoadState('networkidle');\`
   
2. Wait for specific response:
   \`await page.waitForResponse('**/api/**');\`
   
3. Check navigation completed:
   \`await page.waitForURL(/expected/);\`

## Instructions
1. Identify navigation issue (not completing, wrong URL, timing)
2. Add appropriate waits or checks
3. Ensure page is stable before next action

Provide your fix as a code block with the corrected line(s).`;

    return `${this.getSystemPrompt()}\n\n${basePrompt}`;
  }

  /**
   * Generate generic fix prompt
   */
  generateGenericFixPrompt(test, context) {
    const basePrompt = `Fix a test failure in this Playwright test.

## Test Information
- File: ${test.file}
- Line: ${test.line}
- Test: ${test.name || 'Unknown'}

## Failing Code Context
\`\`\`typescript
${context}
\`\`\`

## General Best Practices
1. Use stable selectors (data-testid > text > CSS)
2. Add explicit waits for dynamic content
3. Use web-first assertions with auto-retry
4. Handle flakiness with appropriate retries

## Instructions
1. Analyze the test failure pattern
2. Identify the root cause
3. Apply the most appropriate fix
4. Ensure the fix is minimal and targeted

Provide your fix as a code block with the corrected code.`;

    return `${this.getSystemPrompt()}\n\n${basePrompt}`;
  }

  /**
   * Generate prompt for generating new tests
   */
  generateTestPrompt(flow, pageContext) {
    return `${this.getSystemPrompt()}

Generate a Playwright E2E test for the following user flow:

## Flow Information
- Name: ${flow.name}
- Type: ${flow.type}
- Priority: ${flow.priority}

## Page Context
${pageContext}

## Scenarios to Cover
${flow.scenarios.map(s => `- ${s.name}`).join('\n')}

## Instructions
1. Create a complete, runnable test using Playwright
2. Use Page Object Model pattern
3. Include setup and cleanup
4. Add appropriate assertions
5. Use data-testid selectors where possible
6. Handle async operations properly

Provide the test code in TypeScript using @playwright/test.`;
  }

  /**
   * Generate prompt for analyzing test coverage
   */
  generateCoverageAnalysisPrompt(testFiles, appUrl) {
    return `${this.getSystemPrompt()}

Analyze test coverage for the web application at ${appUrl}.

## Test Files
${testFiles.map(f => `- ${f}`).join('\n')}

## Instructions
1. Identify what user flows are covered
2. Identify gaps in test coverage
3. Suggest additional tests needed
4. Prioritize by risk and importance

Provide your analysis in a structured format with specific recommendations.`;
  }

  /**
   * Get agent-specific instructions for recursive mode
   */
  getRecursiveModeInstructions() {
    const instructions = {
      kimi: `You are running in recursive improvement mode. The system will:
1. Run tests and identify failures
2. Present you with failure analysis
3. Apply your suggested fixes automatically
4. Re-run tests to verify
5. Repeat until tests pass or max iterations reached

Focus on:
- Precise, targeted fixes
- Maintaining test intent
- Using Playwright best practices
- Avoiding over-engineering`,

      claude: `Recursive improvement mode is active. You will:
1. Review test failure analysis
2. Propose specific code changes
3. See results of applied fixes
4. Continue iterating until stable

Guidelines:
- One fix at a time for clarity
- Prefer data-testid selectors
- Add waits only when necessary
- Verify fixes don't break other tests`,

      opencode: `Running autonomous test improvement loop:
- Tests run automatically
- Failures are analyzed
- You provide targeted fixes
- System verifies and repeats

Best practices:
- Minimal changes
- Clear, stable selectors
- Proper async handling
- Maintainable code`,

      generic: `Recursive test improvement is running:
1. Tests execute automatically
2. Failures are presented to you
3. You suggest fixes
4. System applies and verifies
5. Loop continues until resolved

Provide precise, working fixes that maintain test intent.`
    };

    return instructions[this.agentType] || instructions.generic;
  }

  /**
   * Generate prompt for self-healing test generation
   */
  generateSelfHealingPrompt(brokenSelector, pageHtml) {
    return `${this.getSystemPrompt()}

## Self-Healing Selector Recovery

The following selector is no longer working: \`${brokenSelector}\`

## Current Page HTML (relevant portion)
\`\`\`html
${pageHtml.substring(0, 3000)}
\`\`\`

## Instructions
1. Analyze what element the broken selector was targeting
2. Find the same or equivalent element in the current HTML
3. Create a new, stable selector
4. Prefer: data-testid > accessible name > stable attributes > text content

Provide only the new selector string in a code block.`;
  }

  /**
   * Generate prompt for test refactoring
   */
  generateRefactoringPrompt(testContent, issues) {
    return `${this.getSystemPrompt()}

Refactor this test to address the following issues:

## Issues to Fix
${issues.map(i => `- ${i}`).join('\n')}

## Current Test Code
\`\`\`typescript
${testContent}
\`\`\`

## Instructions
1. Address each identified issue
2. Maintain all test assertions
3. Improve code structure and readability
4. Follow Playwright best practices

Provide the complete refactored test code.`;
  }
}

module.exports = { AgentPrompts };
