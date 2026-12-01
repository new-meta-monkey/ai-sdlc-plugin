#!/usr/bin/env node
/**
 * Incremental token & cost parser (Claude JSONL transcripts + Codex/Copilot host usage).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PRICING = path.resolve(__dirname, "..", "config", "model-pricing.json");

export function loadPricing(customPath) {
  const target = customPath && fs.existsSync(customPath) ? customPath : DEFAULT_PRICING;
  return JSON.parse(fs.readFileSync(target, "utf8"));
}

export function normalizeModelKey(rawModel, pricing) {
  if (!rawModel) return pricing.fallbackModel || "claude-sonnet-5-5";
  const lower = String(rawModel).toLowerCase().replace(/\./g, "-");
  for (const key of Object.keys(pricing.models)) if (lower.includes(key)) return key;
  if (lower.includes("mythos")) return "claude-mythos-5-2";
  if (lower.includes("fable")) return "claude-fable-5-2";
  if (lower.includes("opus")) return "claude-opus-5-5";
  if (lower.includes("haiku")) return "claude-haiku-5-5";
  if (lower.includes("sonnet")) return "claude-sonnet-5-5";
  if (lower.includes("codex") || lower.includes("gpt-5")) return "codex-default";
  if (lower.includes("copilot")) return "copilot-default";
  return pricing.fallbackModel || "claude-sonnet-5-5";
}

export function calculateTurnCost(usage, rawModel, pricing) {
  const key = normalizeModelKey(rawModel, pricing);
  const rate = pricing.models[key] || pricing.models[pricing.fallbackModel];
  const input = Number(usage.input_tokens || 0);
  const output = Number(usage.output_tokens || 0);
  const cacheWrite = Number(usage.cache_creation_input_tokens || 0);
  const cacheRead = Number(usage.cache_read_input_tokens || 0);
  const isLong = rate.longContextThreshold && (input + cacheWrite + cacheRead) > rate.longContextThreshold;

  const inR = isLong ? (rate.longContextInput ?? rate.input) : rate.input;
  const outR = isLong ? (rate.longContextOutput ?? rate.output) : rate.output;
  const cwR = isLong ? (rate.longContextCacheWrite5m ?? rate.cacheWrite5m) : rate.cacheWrite5m;
  const crR = isLong ? (rate.longContextCacheRead ?? rate.cacheRead) : rate.cacheRead;
  const costUsd = (input * inR + output * outR + cacheWrite * cwR + cacheRead * crR) / 1_000_000;

  return { modelKey: key, inputTokens: input, outputTokens: output, cacheWriteTokens: cacheWrite, cacheReadTokens: cacheRead, costUsd: +costUsd.toFixed(6) };
}

export function parseTranscriptDelta(transcriptPath, cursorState, pricing) {
  if (!transcriptPath || !fs.existsSync(transcriptPath)) return { turns: [], cursorState, confidence: "unavailable" };
  const state = cursorState || { byteOffset: 0, seenMessageIds: [] };
  const seen = new Set(state.seenMessageIds || []);
  const stat = fs.statSync(transcriptPath);
  const start = stat.size < (state.byteOffset || 0) ? 0 : (state.byteOffset || 0);
  if (stat.size === start) return { turns: [], cursorState: state, confidence: "exact-transcript" };

  const fd = fs.openSync(transcriptPath, "r");
  const buf = Buffer.alloc(stat.size - start);
  fs.readSync(fd, buf, 0, buf.length, start);
  fs.closeSync(fd);

  const chunk = buf.toString("utf8");
  const lines = chunk.split("\n");
  const complete = chunk.endsWith("\n") ? lines : lines.slice(0, -1);
  const consumed = Buffer.byteLength(complete.join("\n") + (chunk.endsWith("\n") ? "" : "\n"), "utf8");

  const turns = [];
  for (const line of complete) {
    if (!line.trim()) continue;
    try {
      const e = JSON.parse(line);
      const msg = e.message || e;
      const usage = msg?.usage || e.usage;
      const msgId = msg?.id || e.uuid || null;
      if (!usage || (usage.input_tokens === undefined && usage.output_tokens === undefined)) continue;
      if (msgId && seen.has(msgId)) continue;
      if (msgId) seen.add(msgId);
      turns.push({ ...calculateTurnCost(usage, msg?.model || e.model, pricing), messageId: msgId, timestamp: e.timestamp || new Date().toISOString() });
    } catch {}
  }

  return { turns, cursorState: { byteOffset: Math.min(stat.size, start + consumed), seenMessageIds: [...seen].slice(-2000) }, confidence: "exact-transcript" };
}

export function accumulateCostBuckets(ledger, turn, ctx) {
  const add = (map, k) => {
    if (!map[k]) map[k] = { inputTokens: 0, outputTokens: 0, cacheWriteTokens: 0, cacheReadTokens: 0, costUsd: 0, turns: 0 };
    const b = map[k];
    b.inputTokens += turn.inputTokens; b.outputTokens += turn.outputTokens;
    b.cacheWriteTokens += turn.cacheWriteTokens; b.cacheReadTokens += turn.cacheReadTokens;
    b.costUsd = +(b.costUsd + turn.costUsd).toFixed(6); b.turns += 1;
  };
  ledger.totalCostUsd = +(ledger.totalCostUsd + turn.costUsd).toFixed(6);
  ledger.totalInputTokens += turn.inputTokens; ledger.totalOutputTokens += turn.outputTokens;
  ledger.totalCacheReadTokens += turn.cacheReadTokens; ledger.totalCacheWriteTokens += turn.cacheWriteTokens;
  add(ledger.byModel, turn.modelKey);
  add(ledger.bySkill, ctx.skill || "general");
  add(ledger.byPhase, ctx.phase || "ADHOC");
}
