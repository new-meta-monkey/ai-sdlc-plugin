#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function main() {
  const dir = path.join(ROOT, "core", "personas");
  const personas = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));

  fs.mkdirSync(path.join(ROOT, "agents"), { recursive: true });
  fs.mkdirSync(path.join(ROOT, "adapters", "codex", "agents"), { recursive: true });
  fs.mkdirSync(path.join(ROOT, "adapters", "copilot", ".github", "agents"), { recursive: true });

  for (const p of personas) {
    const qDesc = JSON.stringify(p.description);
    fs.writeFileSync(path.join(ROOT, "agents", `${p.id}.md`), `---\nname: ${p.id}\ndescription: ${qDesc}\ntools: ${p.tools.join(", ")}\n---\n\n${p.instructions}\n`);
    fs.writeFileSync(path.join(ROOT, "adapters", "codex", "agents", `${p.id}.toml`), `name = "${p.id}"\ndescription = ${qDesc}\n\ninstructions = """\n${p.instructions}\n"""\n`);
    fs.writeFileSync(path.join(ROOT, "adapters", "copilot", ".github", "agents", `${p.id}.agent.md`), `---\nname: ${p.id}\ndescription: ${qDesc}\n---\n\n${p.instructions}\n`);
  }
  console.log(`Compiled ${personas.length} personas (strict YAML-safe) for Claude Code, Codex CLI, and GitHub Copilot.`);
}
main();
