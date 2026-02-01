/**
 * Test Generator
 * 
 * Auto-discovers user flows from web applications and generates
 * comprehensive Playwright test suites.
 */

const { chromium } = require('@playwright/test');
const fs = require('fs-extra');
const path = require('path');
const chalk = require('chalk');
const ora = require('ora');

class TestGenerator {
  constructor(options = {}) {
    this.options = {
      url: options.url,
      outputDir: options.outputDir || './e2e/tests',
      flows: options.flows || ['all'],
      coverage: options.coverage || 'comprehensive',
      interactive: options.interactive || false,
      skipAuth: options.skipAuth || false
    };
    this.discoveredFlows = [];
  }

  async generate() {
    const spinner = ora(`Analyzing ${this.options.url}...`).start();
    
    let browser;
    try {
      browser = await chromium.launch();
      const context = await browser.newContext();
      const page = await context.newPage();

      // Navigate and analyze
      await page.goto(this.options.url);
      await page.waitForLoadState('networkidle');
      spinner.succeed('Page loaded successfully');

      // Discover flows
      const discoverSpinner = ora('Discovering user flows...').start();
      await this.discoverFlows(page);
      discoverSpinner.succeed(`Discovered ${this.discoveredFlows.length} flows`);

      await browser.close();

      // Generate files
      const generateSpinner = ora('Generating test files...').start();
      await this.generateTestFiles();
      generateSpinner.succeed('Test files generated');

      console.log(chalk.green(`\n✅ Generated ${this.discoveredFlows.length} test flows in ${this.options.outputDir}`));
      
      // Print summary
      this.printFlowSummary();
      
    } catch (error) {
      spinner.fail(`Generation failed: ${error.message}`);
      if (browser) await browser.close();
      throw error;
    }
  }

  async discoverFlows(page) {
    // Get all interactive elements
    const links = await page.$$eval('a[href]', links =>
      links
        .filter(l => l.href && !l.href.startsWith('#') && !l.href.startsWith('javascript:'))
        .map(l => ({
          text: l.textContent.trim().substring(0, 50),
          href: l.getAttribute('href'),
          isExternal: l.hostname !== window.location.hostname
        }))
    );

    const buttons = await page.$$eval('button, [role="button"]', btns =>
      btns.map(b => ({
        text: b.textContent.trim().substring(0, 50),
        type: b.type,
        hasClick: b.onclick !== null || b.getAttribute('data-testid')
      }))
    );

    const forms = await page.$$eval('form', forms =>
      forms.map(f => ({
        action: f.action,
        method: f.method,
        inputCount: f.querySelectorAll('input, select, textarea').length
      }))
    );

    // Identify flows based on elements
    if (!this.options.skipAuth) {
      this.identifyAuthFlows(links, buttons);
    }
    this.identifyCRUDFlows(links, buttons);
    this.identifyNavigationFlows(links);
    this.identifyFormFlows(forms);
  }

  identifyAuthFlows(links, buttons) {
    // Login flow
    const hasLogin = links.some(l => /login|signin|sign-in/i.test(l.text)) ||
                    buttons.some(b => /login|sign in/i.test(b.text));
    
    if (hasLogin) {
      this.discoveredFlows.push({
        name: 'authentication',
        type: 'auth',
        priority: 'critical',
        scenarios: [
          { name: 'valid credentials', data: { email: 'test@example.com', password: 'TestPass123!' } },
          { name: 'invalid credentials', data: { email: 'invalid@test.com', password: 'wrong' } },
          { name: 'empty fields', data: { email: '', password: '' } }
        ]
      });
    }
  }

  identifyCRUDFlows(links, buttons) {
    // Create flows
    const createButtons = buttons.filter(b => 
      /create|add|new/i.test(b.text) || 
      /\+|plus/i.test(b.text)
    );

    createButtons.forEach(_btn => {
      this.discoveredFlows.push({
        name: 'crud-create',
        type: 'crud',
        priority: 'high',
        scenarios: [
          { name: 'create with valid data' },
          { name: 'create with duplicate name' },
          { name: 'create with missing required fields' }
        ]
      });
    });

    // List/Read flows
    const listLinks = links.filter(l => 
      /list|all|manage|view/i.test(l.text)
    );

    listLinks.forEach(() => {
      this.discoveredFlows.push({
        name: 'crud-list',
        type: 'crud',
        priority: 'high',
        scenarios: [
          { name: 'view list' },
          { name: 'empty state' },
          { name: 'pagination' },
          { name: 'search and filter' }
        ]
      });
    });
  }

  identifyNavigationFlows(links) {
    links.slice(0, 10).forEach(link => {
      if (link.text && link.text.length > 0) {
        this.discoveredFlows.push({
          name: `nav-${link.text.toLowerCase().replace(/\s+/g, '-')}`,
          type: 'navigation',
          priority: 'medium',
          scenarios: [
            { name: 'navigate and verify' }
          ]
        });
      }
    });
  }

  identifyFormFlows(forms) {
    forms.forEach((form, index) => {
      this.discoveredFlows.push({
        name: `form-submission-${index + 1}`,
        type: 'form',
        priority: 'high',
        scenarios: [
          { name: 'valid submission' },
          { name: 'validation errors' },
          { name: 'required field missing' }
        ]
      });
    });
  }

  async generateTestFiles() {
    await fs.ensureDir(this.options.outputDir);
    await fs.ensureDir(path.join(this.options.outputDir, '..', 'pages'));

    // Group by type
    const byType = this.groupByType(this.discoveredFlows);

    for (const [type, flows] of Object.entries(byType)) {
      const content = this.generateTestFile(type, flows);
      const filename = `${type}.spec.ts`;
      await fs.writeFile(path.join(this.options.outputDir, filename), content);
    }

    // Generate page objects
    await this.generatePageObjects(byType);
    
    // Generate config if not exists
    await this.generateConfig();
  }

  groupByType(flows) {
    return flows.reduce((acc, flow) => {
      if (!acc[flow.type]) acc[flow.type] = [];
      acc[flow.type].push(flow);
      return acc;
    }, {});
  }

  generateTestFile(type, flows) {
    const imports = `import { test, expect } from '@playwright/test';
import { ${this.capitalize(type)}Page } from '../pages/${type}.page';

`;

    const tests = flows.map((flow, _i) => {
      return flow.scenarios.map(scenario => {
        return `test('${flow.name} - ${scenario.name}', async ({ page }) => {
  const ${type}Page = new ${this.capitalize(type)}Page(page);
  
  // TODO: Implement test steps
  // Example:
  // await ${type}Page.goto();
  // await ${type}Page.performAction();
  // await expect(page).toHaveURL(/expected/);
});`;
      }).join('\n\n');
    }).join('\n\n');

    return imports + tests;
  }

  async generatePageObjects(byType) {
    const pagesDir = path.join(this.options.outputDir, '..', 'pages');

    for (const type of Object.keys(byType)) {
      const content = this.generatePageObject(type);
      await fs.writeFile(path.join(pagesDir, `${type}.page.ts`), content);
    }
  }

  generatePageObject(type) {
    return `import { Page, Locator } from '@playwright/test';

export class ${this.capitalize(type)}Page {
  // TODO: Add locators for your page elements
  // readonly someButton: Locator;
  // readonly someInput: Locator;

  constructor(private page: Page) {
    // TODO: Initialize locators
    // this.someButton = page.locator('[data-testid="some-button"]');
  }

  async goto() {
    await this.page.goto('/${type}');
    await this.page.waitForLoadState('networkidle');
  }

  // TODO: Add page-specific methods
  // async performAction() {
  //   await this.someButton.click();
  // }
}
`;
  }

  async generateConfig() {
    const configPath = 'playwright.config.ts';
    
    if (await fs.pathExists(configPath)) {
      return; // Don't overwrite existing config
    }

    const config = `import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e/tests',
  outputDir: './e2e/results',
  
  // Parallel execution
  fullyParallel: true,
  workers: process.env.CI ? 4 : undefined,
  
  // Retries
  retries: process.env.CI ? 2 : 1,
  timeout: 30000,
  
  // Reporters
  reporter: [
    ['html', { open: 'never' }],
    ['json', { outputFile: 'e2e/results/report.json' }],
  ],
  
  // Projects
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  
  use: {
    baseURL: '${this.options.url}',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
});
`;

    await fs.writeFile(configPath, config);
    console.log(chalk.gray('Generated: playwright.config.ts'));
  }

  printFlowSummary() {
    console.log(chalk.blue('\n📋 Generated Flows:'));
    console.log('-'.repeat(40));
    
    const byType = this.groupByType(this.discoveredFlows);
    
    for (const [type, flows] of Object.entries(byType)) {
      console.log(chalk.yellow(`\n${type.toUpperCase()} (${flows.length}):`));
      for (const flow of flows) {
        console.log(`  • ${flow.name}`);
      }
    }
    
    console.log(chalk.gray('\nNext steps:'));
    console.log(chalk.gray('  1. Review generated tests in ' + this.options.outputDir));
    console.log(chalk.gray('  2. Update TODO comments with actual selectors and assertions'));
    console.log(chalk.gray('  3. Run tests: e2e-test run'));
  }

  capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }
}

module.exports = { TestGenerator };
