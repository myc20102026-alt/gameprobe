import fs from "node:fs/promises";
import path from "node:path";
import { chromium, firefox, webkit, Browser, Page } from "playwright";
import { GameProbeConfig, GameProbeReport, StepResult, CheckResult, CapturedIssue } from "./types";

const VERSION = "0.1.0";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || "step";
}

async function takeScreenshot(page: Page, outputDir: string, name: string): Promise<string> {
  const screenshotDir = path.join(outputDir, "screenshots");
  await fs.mkdir(screenshotDir, { recursive: true });
  const fileName = `${String(Date.now())}-${slugify(name)}.png`;
  const absolutePath = path.join(screenshotDir, fileName);
  await page.screenshot({ path: absolutePath, fullPage: true, animations: "disabled" });
  return path.join("screenshots", fileName).replace(/\\/g, "/");
}

async function runStep(
  page: Page,
  outputDir: string,
  step: GameProbeConfig["steps"][number],
  timeoutMs: number,
): Promise<StepResult> {
  const started = Date.now();
  const result: StepResult = {
    name: step.name,
    action: step.action,
    status: "passed",
    durationMs: 0,
  };

  try {
    switch (step.action) {
      case "click":
        await page.locator(step.selector!).click({ timeout: timeoutMs });
        break;
      case "press":
        await page.keyboard.press(step.value!);
        break;
      case "fill":
        await page.locator(step.selector!).fill(step.value!, { timeout: timeoutMs });
        break;
      case "wait":
        await page.waitForTimeout(step.ms ?? 300);
        break;
      case "screenshot":
        result.screenshot = await takeScreenshot(page, outputDir, step.name);
        break;
    }
    result.details = "Action completed.";
  } catch (error) {
    result.status = "failed";
    result.details = (error as Error).message;
    try {
      result.screenshot = await takeScreenshot(page, outputDir, `${step.name}-failed`);
    } catch {
      // Keep the original test failure even if the browser cannot capture a screenshot.
    }
  }

  result.durationMs = Date.now() - started;
  return result;
}

async function runCheck(page: Page, check: NonNullable<GameProbeConfig["checks"]>[number], timeoutMs: number): Promise<CheckResult> {
  const result: CheckResult = {
    name: check.name,
    selector: check.selector,
    expectation: check.expect,
    status: "passed",
  };

  try {
    const locator = page.locator(check.selector).first();
    if (check.expect !== "hidden") {
      await locator.waitFor({ state: "attached", timeout: timeoutMs });
    }

    switch (check.expect) {
      case "visible": {
        const visible = await locator.isVisible();
        if (!visible) throw new Error(`Expected ${check.selector} to be visible.`);
        break;
      }
      case "hidden": {
        const visible = await locator.isVisible();
        if (visible) throw new Error(`Expected ${check.selector} to be hidden.`);
        break;
      }
      case "enabled": {
        const enabled = await locator.isEnabled();
        if (!enabled) throw new Error(`Expected ${check.selector} to be enabled.`);
        break;
      }
      case "disabled": {
        const enabled = await locator.isEnabled();
        if (enabled) throw new Error(`Expected ${check.selector} to be disabled.`);
        break;
      }
      case "text": {
        const actual = (await locator.textContent()) ?? "";
        if (!actual.includes(check.value ?? "")) {
          throw new Error(`Expected ${check.selector} text to include "${check.value}"; received "${actual.trim()}".`);
        }
        break;
      }
    }
    result.details = "Expectation matched.";
  } catch (error) {
    result.status = "failed";
    result.details = (error as Error).message;
  }

  return result;
}

function getBrowser(name: GameProbeConfig["browser"]): typeof chromium | typeof firefox | typeof webkit {
  switch (name) {
    case "firefox": return firefox;
    case "webkit": return webkit;
    default: return chromium;
  }
}

export async function runGameProbe(config: GameProbeConfig, outputDir: string): Promise<GameProbeReport> {
  await fs.mkdir(outputDir, { recursive: true });
  const browserName = config.browser ?? "chromium";
  const browserType = getBrowser(browserName);
  const startedAt = new Date();
  const startedMs = Date.now();
  const targetUrl = new URL(config.startPath ?? "/", config.baseUrl).toString();

  const consoleErrors: CapturedIssue[] = [];
  const pageErrors: CapturedIssue[] = [];
  const failedRequests: CapturedIssue[] = [];
  const screenshots: string[] = [];
  const steps: StepResult[] = [];
  const checks: CheckResult[] = [];

  let browser: Browser | undefined;
  let page: Page | undefined;

  try {
    browser = await browserType.launch({ headless: true });
    const context = await browser.newContext({
      viewport: config.viewport ?? { width: 1280, height: 800 },
      ignoreHTTPSErrors: false,
    });
    page = await context.newPage();
    page.setDefaultTimeout(config.timeoutMs ?? 5000);

    page.on("console", (message) => {
      if (message.type() === "error") {
        consoleErrors.push({ message: message.text(), url: page?.url(), source: "console.error" });
      }
    });
    page.on("pageerror", (error) => {
      pageErrors.push({ message: error.message, url: page?.url(), source: "uncaught page error" });
    });
    page.on("requestfailed", (request) => {
      failedRequests.push({
        message: request.failure()?.errorText ?? "Request failed",
        url: request.url(),
        source: request.method(),
      });
    });

    try {
      await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: config.timeoutMs ?? 5000 });
      const initialShot = await takeScreenshot(page, outputDir, "initial-page");
      screenshots.push(initialShot);
    } catch (error) {
      steps.push({
        name: "Open game",
        action: "wait",
        status: "failed",
        durationMs: Date.now() - startedMs,
        details: `Could not open ${targetUrl}: ${(error as Error).message}`,
      });
    }

    if (steps.length === 0) {
      for (const step of config.steps) {
        const result = await runStep(page, outputDir, step, config.timeoutMs ?? 5000);
        steps.push(result);
        if (result.screenshot) screenshots.push(result.screenshot);
      }

      for (const check of config.checks ?? []) {
        checks.push(await runCheck(page, check, config.timeoutMs ?? 5000));
      }

      try {
        const finalShot = await takeScreenshot(page, outputDir, "final-page");
        screenshots.push(finalShot);
      } catch {
        // A final screenshot is helpful but not required for a valid report.
      }
    }
  } catch (error) {
    steps.push({
      name: "Start browser",
      action: "wait",
      status: "failed",
      durationMs: Date.now() - startedMs,
      details: (error as Error).message,
    });
  } finally {
    if (browser) await browser.close().catch(() => undefined);
  }

  const finishedAt = new Date();
  const failedStep = steps.some((item) => item.status === "failed");
  const failedCheck = checks.some((item) => item.status === "failed");
  const status = failedStep || failedCheck || consoleErrors.length > 0 || pageErrors.length > 0 ? "failed" : "passed";

  return {
    tool: "GameProbe",
    version: VERSION,
    targetUrl,
    browser: browserName,
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    durationMs: Date.now() - startedMs,
    status,
    steps,
    checks,
    consoleErrors,
    pageErrors,
    failedRequests,
    screenshots,
  };
}
