# Usage Examples

## Quick Start Example

### 1. Install

```bash
npm install -g webapp-e2e-tester
```

### 2. Navigate to Your Project

```bash
cd my-react-app
```

### 3. Initialize

```bash
e2e-test init
```

This creates:
```
e2e/
├── tests/
│   └── example.spec.ts
├── pages/
│   └── home.page.ts
└── results/
playwright.config.ts
```

### 4. Generate Tests (Auto-Discovery)

```bash
# Start your app first
npm run dev

# Generate tests from your app
e2e-test generate --url http://localhost:5173
```

Output:
```
🎯 Test Generator

Analyzing http://localhost:5173...
✓ Page loaded successfully
✓ Discovered 12 flows
✓ Test files generated

✅ Generated 12 test flows in ./e2e/tests

AUTHENTICATION (1):
  • authentication

CRUD (4):
  • crud-create
  • crud-list
  • crud-update
  • crud-delete

NAVIGATION (4):
  • nav-dashboard
  • nav-settings
  • nav-profile

FORM (3):
  • form-submission-1
  • form-submission-2
  • form-submission-3

Next steps:
  1. Review generated tests in ./e2e/tests
  2. Update TODO comments with actual selectors and assertions
  3. Run tests: e2e-test run
```

### 5. Run Tests

```bash
# Basic run
e2e-test run

# With auto-correction
e2e-test run --auto-correct --retries 3

# Parallel with 4 workers
e2e-test run --workers 4

# Specific browser
e2e-test run --project chromium
```

Output:
```
🚀 WebApp E2E Tester

▶ Running tests...

Running 12 tests using 4 workers

  ✓  1 auth.spec.ts:3:1 › authentication - valid credentials (2.3s)
  ✓  2 auth.spec.ts:15:1 › authentication - invalid credentials (1.8s)
  ✓  3 crud.spec.ts:3:1 › crud-create - create with valid data (3.1s)
  ✓  4 crud.spec.ts:15:1 › crud-list - view list (2.5s)
  ✗  5 crud.spec.ts:27:1 › crud-update - update existing (5.0s)

⚠ 1 tests failed. Attempting auto-correction...

Attempting to fix: crud-update - update existing
→ Applied fix: Added scrollIntoView
→ Re-running corrected test...
✓ Fixed: crud-update - update existing

============================================================
TEST RUN SUMMARY
============================================================
Total Tests:    12
Passed:         12 ✓
Failed:         0 ✗
Skipped:        0 ○
Flaky:          0 ⚡
Auto-Corrected: 1 🔧
Pass Rate:      100.00%
Duration:       15.2s
============================================================

✅ All tests passed!
```

### 6. Analyze Results

```bash
e2e-test analyze
```

Output:
```
📊 Analyzing test results...

============================================================
TEST ANALYSIS REPORT
============================================================

Summary
----------------------------------------
Total Tests:    12
Passed:         12 ✓
Failed:         0 ✗
Skipped:        0 ○
Pass Rate:      100.00%
Duration:       15.2s

Recommendations
----------------------------------------
[LOW] [Coverage]: Test coverage looks good. Consider adding edge case tests.

============================================================
```

## Advanced Examples

### Quick Test Mode (Generate + Run)

```bash
# One command to generate and run
e2e-test quick --url http://localhost:3000 --workers 2
```

### Run with Custom Configuration

```bash
e2e-test run \
  --config playwright.custom.config.ts \
  --workers 6 \
  --retries 2 \
  --auto-correct \
  --report html,json,junit \
  --screenshots on-failure \
  --video on-first-retry \
  --project chromium \
  --grep "auth"
```

### Generate with Specific Flows

```bash
e2e-test generate \
  --url http://localhost:3000 \
  --flows auth,crud \
  --coverage comprehensive \
  --output ./e2e/tests \
  --interactive
```

### Analyze and Export

```bash
# JSON output
e2e-test analyze --format json --output report.json

# HTML report
e2e-test analyze --format html --output report.html

# Markdown
e2e-test analyze --format markdown --output REPORT.md
```

### Environment Check

```bash
e2e-test doctor
```

Output:
```
🔍 Running diagnostics...

✓ Node.js version          OK - v20.10.0 (required: >=16)
✓ Playwright installed     OK - v1.40.0
✓ Browsers installed       OK - Chromium available
✓ Configuration file       OK - playwright.config.ts
✓ Test directory structure OK - e2e/tests exists
✓ npm permissions          OK

✅ All checks passed! Your environment is ready.
```

## Programmatic Usage

```javascript
const { SmartRunner, TestGenerator } = require('webapp-e2e-tester');

async function runTests() {
  // Generate tests
  const generator = new TestGenerator({
    url: 'http://localhost:3000',
    outputDir: './e2e/tests'
  });
  
  await generator.generate();
  
  // Run tests
  const runner = new SmartRunner({
    workers: 4,
    autoCorrect: true,
    retries: 2
  });
  
  const result = await runner.run();
  
  if (result.success) {
    console.log('All tests passed!');
    process.exit(0);
  } else {
    console.log(`${result.stats.failed} tests failed`);
    process.exit(1);
  }
}

runTests().catch(console.error);
```

## CI/CD Integration

### GitHub Actions

```yaml
name: E2E Tests

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  e2e:
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v3
      
      - uses: actions/setup-node@v3
        with:
          node-version: 18
      
      - name: Install dependencies
        run: npm ci
      
      - name: Install Playwright
        run: npx playwright install
      
      - name: Run E2E tests
        run: npx e2e-test run --workers=4 --auto-correct
        env:
          BASE_URL: http://localhost:3000
      
      - name: Upload results
        uses: actions/upload-artifact@v3
        with:
          name: test-results
          path: e2e/results/
```

### Docker

```dockerfile
FROM mcr.microsoft.com/playwright:v1.40.0-jammy

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

CMD ["npx", "e2e-test", "run", "--workers=4", "--auto-correct"]
```

```bash
# Build and run
docker build -t e2e-tests .
docker run -v $(pwd)/results:/app/e2e/results e2e-tests
```
