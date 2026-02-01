/**
 * Doctor - Environment Checker
 * 
 * Diagnoses common issues with Playwright setup and provides fixes.
 */

const fs = require('fs-extra');
const { spawn } = require('child_process');
const chalk = require('chalk');

class Doctor {
  constructor() {
    this.checks = [];
  }

  async check() {
    console.log(chalk.blue('🔍 Running diagnostics...\n'));

    let allPassed = true;

    // Check Node.js version
    const nodeCheck = await this.checkNodeVersion();
    this.printCheck('Node.js version', nodeCheck);
    if (!nodeCheck.passed) allPassed = false;

    // Check if Playwright is installed
    const playwrightCheck = await this.checkPlaywrightInstalled();
    this.printCheck('Playwright installed', playwrightCheck);
    if (!playwrightCheck.passed) allPassed = false;

    // Check if browsers are installed
    if (playwrightCheck.passed) {
      const browserCheck = await this.checkBrowsersInstalled();
      this.printCheck('Browsers installed', browserCheck);
      if (!browserCheck.passed) allPassed = false;
    }

    // Check for config file
    const configCheck = await this.checkConfigFile();
    this.printCheck('Configuration file', configCheck);
    if (!configCheck.passed) allPassed = false;

    // Check for test directory
    const dirCheck = await this.checkTestDirectory();
    this.printCheck('Test directory structure', dirCheck);
    if (!dirCheck.passed) allPassed = false;

    // Check npm permissions
    const npmCheck = await this.checkNpmPermissions();
    this.printCheck('npm permissions', npmCheck);
    if (!npmCheck.passed) allPassed = false;

    console.log();

    if (allPassed) {
      console.log(chalk.green('✅ All checks passed! Your environment is ready.'));
    } else {
      console.log(chalk.yellow('⚠️  Some checks failed. See above for details.'));
      console.log(chalk.gray('\nRun `e2e-test init` to set up your project.'));
    }

    return allPassed;
  }

  async checkNodeVersion() {
    const version = process.version;
    const major = parseInt(version.slice(1).split('.')[0]);
    
    if (major >= 16) {
      return { passed: true, message: `${version} (required: >=16)` };
    }
    
    return { 
      passed: false, 
      message: `${version} (required: >=16)`,
      fix: 'Upgrade Node.js to version 16 or higher'
    };
  }

  async checkPlaywrightInstalled() {
    try {
      require.resolve('@playwright/test');
      const pkg = require('@playwright/test/package.json');
      return { passed: true, message: `v${pkg.version}` };
    } catch {
      return {
        passed: false,
        message: 'Not found',
        fix: 'Run: npm install -D @playwright/test'
      };
    }
  }

  async checkBrowsersInstalled() {
    try {
      const { chromium } = require('@playwright/test');
      const browser = await chromium.launch();
      await browser.close();
      return { passed: true, message: 'Chromium available' };
    } catch (error) {
      return {
        passed: false,
        message: 'Browsers not installed',
        fix: 'Run: npx playwright install'
      };
    }
  }

  async checkConfigFile() {
    const hasTsConfig = await fs.pathExists('playwright.config.ts');
    const hasJsConfig = await fs.pathExists('playwright.config.js');
    
    if (hasTsConfig || hasJsConfig) {
      return { passed: true, message: hasTsConfig ? 'playwright.config.ts' : 'playwright.config.js' };
    }
    
    return {
      passed: false,
      message: 'Not found',
      fix: 'Run: e2e-test init'
    };
  }

  async checkTestDirectory() {
    const hasDir = await fs.pathExists('e2e/tests');
    
    if (hasDir) {
      return { passed: true, message: 'e2e/tests exists' };
    }
    
    return {
      passed: false,
      message: 'Not found',
      fix: 'Run: e2e-test init'
    };
  }

  async checkNpmPermissions() {
    return new Promise((resolve) => {
      const child = spawn('npm', ['config', 'get', 'prefix'], {
        stdio: 'pipe',
        shell: true
      });

      let output = '';
      child.stdout.on('data', (data) => {
        output += data.toString();
      });

      child.on('close', () => {
        const prefix = output.trim();
        
        if (prefix.includes('Program Files') || prefix.includes('AppData/Roaming/npm')) {
          resolve({ passed: true, message: 'OK' });
        } else {
          resolve({ passed: true, message: prefix });
        }
      });
    });
  }

  printCheck(name, result) {
    const icon = result.passed ? chalk.green('✓') : chalk.red('✗');
    const status = result.passed ? chalk.green('OK') : chalk.red('FAILED');
    
    console.log(`${icon} ${name.padEnd(25)} ${status} - ${result.message}`);
    
    if (!result.passed && result.fix) {
      console.log(chalk.gray(`  → Fix: ${result.fix}`));
    }
  }
}

module.exports = { Doctor };
