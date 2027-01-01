import fs from "node:fs";
import path from "node:path";
import {
  BrowserName,
  CheckExpectation,
  GameProbeConfig,
  StepAction,
} from "./types";

const browsers: BrowserName[] = ["chromium", "firefox", "webkit"];
const actions: StepAction[] = ["click", "press", "fill", "wait", "screenshot"];
const expectations: CheckExpectation[] = ["visible", "hidden", "enabled", "disabled", "text"];

function asObject(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be a JSON object.`);
  }
  return value as Record<string, unknown>;
}

function nonEmptyString(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${label} must be a non-empty string.`);
  }
  return value;
}

function optionalPositiveNumber(value: unknown, label: string): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} must be a positive number.`);
  }
  return value;
}

export function loadConfig(configPath: string): GameProbeConfig {
  const absolutePath = path.resolve(configPath);
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`Config file not found: ${absolutePath}`);
  }

  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(absolutePath, "utf8"));
  } catch (error) {
    throw new Error(`Could not parse config JSON: ${(error as Error).message}`);
  }

  const data = asObject(raw, "Config");
  const baseUrl = nonEmptyString(data.baseUrl, "baseUrl");
  try {
    const parsed = new URL(baseUrl);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      throw new Error("Only http:// and https:// URLs are supported.");
    }
  } catch (error) {
    throw new Error(`baseUrl must be a valid HTTP(S) URL: ${(error as Error).message}`);
  }

  const browser = (data.browser ?? "chromium") as BrowserName;
  if (!browsers.includes(browser)) {
    throw new Error(`browser must be one of: ${browsers.join(", ")}.`);
  }

  const rawSteps = data.steps;
  if (!Array.isArray(rawSteps) || rawSteps.length === 0) {
    throw new Error("steps must be a non-empty array.");
  }

  const steps = rawSteps.map((entry, index) => {
    const step = asObject(entry, `steps[${index}]`);
    const action = step.action as StepAction;
    if (!actions.includes(action)) {
      throw new Error(`steps[${index}].action must be one of: ${actions.join(", ")}.`);
    }

    const result = {
      name: typeof step.name === "string" && step.name.trim() ? step.name : `Step ${index + 1}`,
      action,
      selector: typeof step.selector === "string" ? step.selector : undefined,
      value: typeof step.value === "string" ? step.value : undefined,
      ms: optionalPositiveNumber(step.ms, `steps[${index}].ms`),
    };

    if (["click", "fill"].includes(action) && !result.selector) {
      throw new Error(`steps[${index}] requires selector for action "${action}".`);
    }
    if (["press", "fill"].includes(action) && result.value === undefined) {
      throw new Error(`steps[${index}] requires value for action "${action}".`);
    }
    return result;
  });

  const rawChecks = data.checks ?? [];
  if (!Array.isArray(rawChecks)) throw new Error("checks must be an array.");
  const checks = rawChecks.map((entry, index) => {
    const check = asObject(entry, `checks[${index}]`);
    const expect = check.expect as CheckExpectation;
    if (!expectations.includes(expect)) {
      throw new Error(`checks[${index}].expect must be one of: ${expectations.join(", ")}.`);
    }
    const selector = nonEmptyString(check.selector, `checks[${index}].selector`);
    if (expect === "text" && typeof check.value !== "string") {
      throw new Error(`checks[${index}].value must be a string when expect is "text".`);
    }
    return {
      name: typeof check.name === "string" && check.name.trim() ? check.name : `Check ${index + 1}`,
      selector,
      expect,
      value: typeof check.value === "string" ? check.value : undefined,
    };
  });

  let viewport: GameProbeConfig["viewport"];
  if (data.viewport !== undefined) {
    const viewportData = asObject(data.viewport, "viewport");
    const width = optionalPositiveNumber(viewportData.width, "viewport.width");
    const height = optionalPositiveNumber(viewportData.height, "viewport.height");
    if (!width || !height) throw new Error("viewport.width and viewport.height are required.");
    viewport = { width, height };
  }

  return {
    baseUrl,
    startPath: typeof data.startPath === "string" ? data.startPath : "/",
    browser,
    timeoutMs: optionalPositiveNumber(data.timeoutMs, "timeoutMs") ?? 5000,
    viewport: viewport ?? { width: 1280, height: 800 },
    steps,
    checks,
  };
}
