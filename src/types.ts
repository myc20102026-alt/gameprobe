export type BrowserName = "chromium" | "firefox" | "webkit";

export type StepAction = "click" | "press" | "fill" | "wait" | "screenshot";

export interface TestStep {
  name: string;
  action: StepAction;
  selector?: string;
  value?: string;
  ms?: number;
}

export type CheckExpectation = "visible" | "hidden" | "enabled" | "disabled" | "text";

export interface TestCheck {
  name: string;
  selector: string;
  expect: CheckExpectation;
  value?: string;
}

export interface GameProbeConfig {
  baseUrl: string;
  startPath?: string;
  browser?: BrowserName;
  timeoutMs?: number;
  viewport?: { width: number; height: number };
  steps: TestStep[];
  checks?: TestCheck[];
}

export interface StepResult {
  name: string;
  action: StepAction;
  status: "passed" | "failed";
  durationMs: number;
  details?: string;
  screenshot?: string;
}

export interface CheckResult {
  name: string;
  selector: string;
  expectation: CheckExpectation;
  status: "passed" | "failed";
  details?: string;
}

export interface CapturedIssue {
  message: string;
  url?: string;
  source?: string;
}

export interface GameProbeReport {
  tool: "GameProbe";
  version: string;
  targetUrl: string;
  browser: BrowserName;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  status: "passed" | "failed";
  steps: StepResult[];
  checks: CheckResult[];
  consoleErrors: CapturedIssue[];
  pageErrors: CapturedIssue[];
  failedRequests: CapturedIssue[];
  screenshots: string[];
}
