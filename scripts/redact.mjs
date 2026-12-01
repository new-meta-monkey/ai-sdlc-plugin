#!/usr/bin/env node
/**
 * Deterministic secret & PII scrubber executed BEFORE anything writes to audit.jsonl or state.json.
 */
const PATTERNS = [
  { rx: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, rep: "[REDACTED_PRIVATE_KEY]" },
  { rx: /\b(AKIA|ASIA)[0-9A-Z]{16}\b/g, rep: "[REDACTED_AWS_KEY]" },
  { rx: /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g, rep: "[REDACTED_GITHUB_TOKEN]" },
  { rx: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, rep: "[REDACTED_GITHUB_PAT]" },
  { rx: /\bsk-(ant-|proj-)?[A-Za-z0-9_-]{20,}\b/g, rep: "[REDACTED_API_KEY]" },
  { rx: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g, rep: "[REDACTED_SLACK_TOKEN]" },
  { rx: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, rep: "[REDACTED_JWT]" },
  { rx: /(postgres|mysql|mongodb|sqlserver|redis|amqp)(ql)?:\/\/[^:\s]+:[^@\s]+@/gi, rep: "$1://[REDACTED_CREDS]@" },
  { rx: /\b(password|passwd|pwd|secret|token|api_?key|snyk_token)\s*[:=]\s*["']?[^\s"',;]{4,}["']?/gi, rep: "$1=[REDACTED]" },
  { rx: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, rep: "[REDACTED_EMAIL]" }
];

export function redactText(input, maxLen = 500) {
  if (input === null || input === undefined) return "";
  let s = String(input);
  for (const { rx, rep } of PATTERNS) s = s.replace(rx, rep);
  return maxLen && s.length > maxLen ? s.slice(0, maxLen) + "..." : s;
}

export function containsSecret(input) {
  if (!input) return false;
  const s = String(input);
  return PATTERNS.slice(0, 8).some(({ rx }) => {
    rx.lastIndex = 0;
    return rx.test(s);
  });
}
