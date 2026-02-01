# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] - 2026-01-31

### Added
- **AI Agent Integration** - Support for multiple AI coding agents (Kimi, Claude Code, OpenCode, Generic)
- **Advanced Auto-Correction** - AI-powered test fixing with context-aware prompts
- **Agent-Specific Prompts** - Tailored prompts for different failure types (selectors, timeouts, assertions)
- `--agent-type` CLI option for specifying AI agent type
- `AgentPrompts` class for generating AI agent prompts
- `AIFixEngine` for intelligent test analysis and fixing
- Enhanced backup and restore system for AI-suggested changes

### Changed
- Improved auto-correction system with AI agent support
- Enhanced documentation with AI agent usage examples
- Updated CLI to support agent type selection

### Technical
- Integrated AI agent framework into SmartRunner
- Added agent bridge and recursive runner components
- Improved error detection and categorization for AI processing

## [1.0.1] - 2026-01-31

### Added
- GitHub Actions CI/CD workflow for automated testing and publishing
- ESLint configuration for code linting
- Lint scripts in package.json

### Changed
- Updated author information to Prakash Garg
- Updated repository URLs to point to https://github.com/prakashgarg91/webapp-e2e-tester
- Updated copyright in LICENSE and README.md

### Dependencies
- Updated @playwright/test to ^1.58.0

## [1.0.0] - 2026-01-01

### Added
- Initial release of webapp-e2e-tester
- End-to-end testing with Playwright
- Auto-test generation
- Auto-correction features
- Parallel execution
- Comprehensive reporting
- CLI tools for test generation and analysis