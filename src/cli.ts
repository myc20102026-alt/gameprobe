#!/usr/bin/env node
import path from "node:path";
import { loadConfig } from "./config";
import { runGameProbe } from "./runner";
import { writeReport } from "./report";

interface CliOptions {
  config: string;
  out: string;
  url?: string;
}

function printHelp(): void {
  console.log(`
GameProbe ${"0.1.0"} — browser-based testing for HTML5 games

Usage:
  gameprobe test --config <file> [--url <url>] [--out <directory>]

Options:
  --config  Path to a GameProbe JSON config file (required)
  --url     Override baseUrl from the config
  --out     Report output directory (default: ./gameprobe-report)
  --help    Show this help

Example:
  gameprobe test --config examples/gameprobe.config.json --out reports
`);
}

function parseArgs(args: string[]): CliOptions | "help" {
  if (args.includes("--help") || args.includes("-h") || args.length === 0) return "help";
  const command = args[0];
  if (command !== "test") throw new Error(`Unknown command "${command}". Use "gameprobe test".`);

  const options: CliOptions = { config: "", out: "gameprobe-report" };
  for (let index = 1; index < args.length; index += 1) {
    const arg = args[index];
    const value = args[index + 1];
    if (["--config", "--url", "--out"].includes(arg)) {
      if (!value || value.startsWith("--")) throw new Error(`${arg} requires a value.`);
      if (arg === "--config") options.config = value;
      if (arg === "--url") options.url = value;
      if (arg === "--out") options.out = value;
      index += 1;
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }

  if (!options.config) throw new Error("--config is required.");
  return options;
}

async function main(): Promise<void> {
  try {
    const parsed = parseArgs(process.argv.slice(2));
    if (parsed === "help") {
      printHelp();
      return;
    }

    const config = loadConfig(parsed.config);
    if (parsed.url) {
      const parsedUrl = new URL(parsed.url);
      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        throw new Error("--url must start with http:// or https://.");
      }
      config.baseUrl = parsed.url;
      config.startPath = "/";
    }

    const outputDir = path.resolve(parsed.out);
    console.log(`\n🎮 GameProbe is testing: ${config.baseUrl}${config.startPath ?? "/"}`);
    console.log(`Browser: ${config.browser ?? "chromium"}`);
    console.log(`Output:  ${outputDir}\n`);

    const report = await runGameProbe(config, outputDir);
    await writeReport(report, outputDir);

    const passedSteps = report.steps.filter((item) => item.status === "passed").length;
    const passedChecks = report.checks.filter((item) => item.status === "passed").length;
    console.log(`Result: ${report.status.toUpperCase()}`);
    console.log(`Steps:  ${passedSteps}/${report.steps.length} passed`);
    console.log(`Checks: ${passedChecks}/${report.checks.length} passed`);
    console.log(`Console errors: ${report.consoleErrors.length}`);
    console.log(`Page errors:    ${report.pageErrors.length}`);
    console.log(`Failed requests (informational): ${report.failedRequests.length}`);
    console.log(`\nReports saved to:\n  ${path.join(outputDir, "report.html")}\n  ${path.join(outputDir, "report.json")}\n`);

    if (report.status === "failed") process.exitCode = 1;
  } catch (error) {
    console.error(`\nGameProbe error: ${(error as Error).message}\n`);
    process.exitCode = 1;
  }
}

void main();
