import { config } from "dotenv"; config({ path: ".env.local" });
import { createDb } from "../src/lib/db";
import { setupAll } from "../db/setup";
import { runAgent } from "../src/lib/copilot/agent";

const q = process.argv[2] ?? "Which campaign had the worst cost per verified visitor, and by how many visitors did we miss the goal?";
(async () => {
  const db = await createDb({ memory: true });
  const log = console.log; console.log = () => {}; await setupAll(db, true); console.log = log;
  for (const model of (process.argv[3] ?? "gemini-3.5-flash,gemini-2.5-flash,gemini-3-flash-preview").split(",")) {
    process.env.GEMINI_MODEL = model;
    const t0 = Date.now();
    const tools: string[] = [];
    let final = "";
    await runAgent({ db, asOf: "2025-04-20", page: "/", threadId: null, history: [], message: q, emit: (e) => {
      if (e.type === "tool") tools.push(`${e.name}(${JSON.stringify(e.args).slice(0, 80)})`);
      if (e.type === "tool_result" && !e.ok) tools.push(`  ERR ${e.preview}`);
      if (e.type === "final") final = `[${e.model}] ${e.text}`;
      if (e.type === "error" || e.type === "status") final += `\n${e.type}: ${e.text}`;
    } });
    console.log(`\n===== ${model} — ${((Date.now() - t0) / 1000).toFixed(1)}s — ${tools.length} tool calls`);
    console.log(tools.join("\n"));
    console.log(final);
  }
  await db.close();
})();
