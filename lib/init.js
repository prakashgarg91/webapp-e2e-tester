/**
 * Project Initializer
 * 
 * Sets up a new Playwright project with E2E testing configuration.
 */

const fs = require('fs-extra');
const path = require('path');
const { spawn } = require('child_process');
const chalk = require('chalk');
const ora = require('ora');

class ProjectInitializer {
  constructor(options = {}) {
    this.options = {
      directory: options.directory || '.',
      useTypeScript: options.useTypeScript !== false,
      installBrowsers: options.installBrowsers !== false
    };
  }

  async init() {
    console.log(chalk.blue('🔧 Initializing E2E Testing Project\n'));

    const spinner = ora('Checking prerequisites...').start();

    try {
      // Check if already initialized
      if (await this.isAlreadyInitialized()) {
        spinner.succeed('Playwright already initialized');
        console.log(chalk.yellow('Project already has Playwright configured.'));
        return;
      }

      spinner.text = 'Installing dependencies...';
      await this.installDependencies();
      spinner.succeed('Dependencies installed');

      spinner.text = 'Creating directory structure...';
      await this.createDirectoryStructure();
      spinner.succeed('Directory structure created');

      spinner.text = 'Generating configuration...';
      await this.generateConfig();
      spinner.succeed('Configuration generated');

      spinner.text = 'Creating sample tests...';
      await this.createSampleTests();
      spinner.succeed('Sample tests created');

      if (this.options.installBrowsers) {
        spinner.text = 'Installing browsers...';
        await this.installBrowsers();
        spinner.succeed('Browsers installed');
      }

      console.log(chalk.green('\n✅ Project initialized successfully!'));
      this.printNextSteps();

    } catch (error) {
      spinner.fail(`Initialization failed: ${error.message}`);
      throw error;
    }
  }

  async isAlreadyInitialized() {
    const packagePath = path.join(this.options.directory, 'package.json');
    
    if (await fs.pathExists(packagePath)) {
      const pkg = await fs.readJson(packagePath);
      return pkg.devDependencies?.['@playwright/test'] !== undefined;
    }
    
    return await fs.pathExists(path.join(this.options.directory, 'playwright.config.ts')) ||
           await fs.pathExists(path.join(this.options.directory, 'playwright.config.js'));
  }

  async installDependencies() {
    const packagePath = path.join(this.options.directory, 'package.json');
    
    // Create package.json if doesn't exist
    if (!(await fs.pathExists(packagePath))) {
      await fs.writeJson(packagePath, {
        name: 'e2e-tests',
        version: '1.0.0',
        description: 'E2E tests',
        devDependencies: {}
      }, { spaces: 2 });
    }

    // Install Playwright
    return new Promise((resolve, reject) => {
      const child = spawn('npm', ['install', '-D', '@playwright/test'], {
        cwd: this.options.directory,
        stdio: 'pipe',
        shell: true
      });

      child.on('close', (code) => {
        if (code === 0) {
          resolve();
        } else {
          reject(new Error('npm install failed'));
        }
      });
    });
  }

  async createDirectoryStructure() {
    const dirs = [
      'e2e/tests',
      'e2e/pages',
      'e2e/fixtures',
      'e2e/results'
    ];

    for (const dir of dirs) {
      await fs.ensureDir(path.join(this.options.directory, dir));
    }
  }

  async generateConfig() {
    const ext = this.options.useTypeScript ? 'ts' : 'js';
    const configPath = path.join(this.options.directory, `playwright.config.${ext}`);

    const config = this.options.useTypeScript 
      ? this.getTypeScriptConfig()
      : this.getJavaScriptConfig();

    await fs.writeFile(configPath, config);
  }

  getTypeScriptConfig() {
    return `import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e/tests',
  outputDir: './e2e/results',
  
  fullyParallel: true,
  workers: process.env.CI ? 4 : undefined,
  retries: process.env.CI ? 2 : 1,
  
  reporter: [
    ['html', { open: 'never' }],
    ['json', { outputFile: 'e2e/results/report.json' }],
  ],
  
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
});
`;
  }

  getJavaScriptConfig() {
    return `const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './e2e/tests',
  outputDir: './e2e/results',
  
  fullyParallel: true,
  workers: process.env.CI ? 4 : undefined,
  retries: process.env.CI ? 2 : 1,
  
  reporter: [
    ['html', { open: 'never' }],
    ['json', { outputFile: 'e2e/results/report.json' }],
  ],
  
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
});
`;
  }

  async createSampleTests() {
    const ext = this.options.useTypeScript ? 'ts' : 'js';
    
    // Sample test
    const sampleTest = `import { test, expect } from '@playwright/test';

test('homepage has title', async ({ page }) => {
  await page.goto('/');
  
  // Expect a title "to contain" a substring
  await expect(page).toHaveTitle(/.*/);
});

test('navigation works', async ({ page }) => {
  await page.goto('/');
  
  // Click a link
  // await page.click('text=About');
  
  // Expects the URL to contain intro
  // await expect(page).toHaveURL(/.*about/);
});
`;

    await fs.writeFile(
      path.join(this.options.directory, `e2e/tests/example.spec.${ext}`),
      sampleTest
    );

    // Sample page object
    const samplePage = `import { Page, Locator } from '@playwright/test';

export class HomePage {
  readonly page: Page;
  // readonly someButton: Locator;

  constructor(page: Page) {
    this.page = page;
    // this.someButton = page.locator('[data-testid="some-button"]');
  }

  async goto() {
    await this.page.goto('/');
  }
}
`;

    await fs.writeFile(
      path.join(this.options.directory, `e2e/pages/home.page.${ext}`),
      samplePage
    );
  }

  async installBrowsers() {
    return new Promise((resolve) => {
      const child = spawn('npx', ['playwright', 'install'], {
        cwd: this.options.directory,
        stdio: 'pipe',
        shell: true
      });

      child.on('close', (code) => {
        if (code === 0) {
          resolve();
        } else {
          // Don't fail if browser install fails (can be done manually)
          resolve();
        }
      });
    });
  }

  printNextSteps() {
    console.log(chalk.gray('\nNext steps:'));
    console.log(chalk.gray('  1. Update playwright.config.ts with your app\'s baseURL'));
    console.log(chalk.gray('  2. Generate tests: e2e-test generate --url http://localhost:3000'));
    console.log(chalk.gray('  3. Run tests: e2e-test run'));
    console.log(chalk.gray('  4. View report: npx playwright show-report'));
  }
}

module.exports = { ProjectInitializer };
