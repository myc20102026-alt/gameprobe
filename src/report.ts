import fs from "node:fs/promises";
import path from "node:path";
import { GameProbeReport } from "./types";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function issueList(title: string, items: GameProbeReport["consoleErrors"]): string {
  if (items.length === 0) return `<section><h2>${title}</h2><p class="empty">None captured.</p></section>`;
  const rows = items.map((item) => `
    <li><strong>${escapeHtml(item.message)}</strong>
      ${item.source ? `<small>${escapeHtml(item.source)}</small>` : ""}
      ${item.url ? `<small>${escapeHtml(item.url)}</small>` : ""}
    </li>`).join("");
  return `<section><h2>${title} (${items.length})</h2><ul>${rows}</ul></section>`;
}

export async function writeReport(report: GameProbeReport, outputDir: string): Promise<void> {
  await fs.mkdir(outputDir, { recursive: true });
  await fs.writeFile(path.join(outputDir, "report.json"), JSON.stringify(report, null, 2), "utf8");

  const stepRows = report.steps.map((item) => `
    <tr>
      <td>${escapeHtml(item.name)}</td>
      <td><code>${escapeHtml(item.action)}</code></td>
      <td><span class="pill ${item.status}">${item.status.toUpperCase()}</span></td>
      <td>${item.durationMs} ms</td>
      <td>${escapeHtml(item.details ?? "")}${item.screenshot ? `<br><a href="${escapeHtml(item.screenshot)}">Screenshot</a>` : ""}</td>
    </tr>`).join("");

  const checkRows = report.checks.map((item) => `
    <tr>
      <td>${escapeHtml(item.name)}</td>
      <td><code>${escapeHtml(item.selector)}</code></td>
      <td>${escapeHtml(item.expectation)}</td>
      <td><span class="pill ${item.status}">${item.status.toUpperCase()}</span></td>
      <td>${escapeHtml(item.details ?? "")}</td>
    </tr>`).join("");

  const screenshotLinks = report.screenshots.length
    ? `<ul class="shots">${report.screenshots.map((file) => `<li><a href="${escapeHtml(file)}">${escapeHtml(file)}</a></li>`).join("")}</ul>`
    : `<p class="empty">No screenshots were captured.</p>`;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>GameProbe Test Report</title>
  <style>
    :root { color-scheme: light dark; font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    body { max-width: 1100px; margin: 0 auto; padding: 32px 20px 60px; line-height: 1.55; }
    h1 { margin-bottom: 4px; letter-spacing: -0.04em; }
    h2 { margin-top: 32px; font-size: 1.1rem; }
    .muted, small, .empty { opacity: .68; }
    .summary { display: flex; flex-wrap: wrap; gap: 12px; margin: 24px 0; }
    .card { border: 1px solid color-mix(in srgb, currentColor 18%, transparent); border-radius: 12px; padding: 14px 18px; min-width: 140px; }
    .card strong { display: block; font-size: 1.35rem; }
    .pill { display: inline-block; border-radius: 999px; padding: 2px 9px; font-size: .75rem; font-weight: 700; }
    .passed { background: #dcfce7; color: #166534; }
    .failed { background: #fee2e2; color: #991b1b; }
    table { width: 100%; border-collapse: collapse; font-size: .92rem; }
    th, td { text-align: left; vertical-align: top; padding: 10px; border-bottom: 1px solid color-mix(in srgb, currentColor 15%, transparent); }
    th { opacity: .7; }
    code { overflow-wrap: anywhere; }
    li { margin: 10px 0; overflow-wrap: anywhere; }
    li small { display: block; margin-top: 3px; }
    a { color: #3b82f6; }
    @media (max-width: 700px) { body { padding: 20px 12px; } table { display: block; overflow-x: auto; } }
  </style>
</head>
<body>
  <h1>GameProbe Test Report</h1>
  <p class="muted">${escapeHtml(report.targetUrl)} · ${escapeHtml(report.browser)} · GameProbe ${escapeHtml(report.version)}</p>
  <div class="summary">
    <div class="card"><span class="muted">Overall</span><strong><span class="pill ${report.status}">${report.status.toUpperCase()}</span></strong></div>
    <div class="card"><span class="muted">Duration</span><strong>${report.durationMs} ms</strong></div>
    <div class="card"><span class="muted">Steps</span><strong>${report.steps.filter((x) => x.status === "passed").length}/${report.steps.length}</strong></div>
    <div class="card"><span class="muted">Checks</span><strong>${report.checks.filter((x) => x.status === "passed").length}/${report.checks.length}</strong></div>
  </div>
  <p class="muted">Started: ${escapeHtml(report.startedAt)}<br>Finished: ${escapeHtml(report.finishedAt)}</p>
  <section><h2>Test steps</h2>
    ${report.steps.length ? `<table><thead><tr><th>Name</th><th>Action</th><th>Status</th><th>Time</th><th>Details</th></tr></thead><tbody>${stepRows}</tbody></table>` : `<p class="empty">No steps executed.</p>`}
  </section>
  <section><h2>Assertions</h2>
    ${report.checks.length ? `<table><thead><tr><th>Name</th><th>Selector</th><th>Expected</th><th>Status</th><th>Details</th></tr></thead><tbody>${checkRows}</tbody></table>` : `<p class="empty">No assertions configured.</p>`}
  </section>
  <section><h2>Screenshots</h2>${screenshotLinks}</section>
  ${issueList("Browser console errors", report.consoleErrors)}
  ${issueList("Uncaught page errors", report.pageErrors)}
  ${issueList("Failed network requests (informational)", report.failedRequests)}
  <p class="muted">Generated by GameProbe. Review findings before treating them as confirmed defects.</p>
</body>
</html>`;

  await fs.writeFile(path.join(outputDir, "report.html"), html, "utf8");
}
