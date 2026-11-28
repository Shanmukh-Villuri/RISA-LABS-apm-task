#!/usr/bin/env bash
# usage: chat.sh "<message>" [threadId] [asOf]
python -I - "$1" "${2:-}" "${3:-2025-04-20}" <<'PY'
import json, sys, urllib.request, time
msg, tid, asof = sys.argv[1], sys.argv[2] or None, sys.argv[3]
req = urllib.request.Request("" + __import__("os").environ.get("BASE_URL","http://localhost:3100") + "/api/copilot", data=json.dumps({"message": msg, "threadId": tid, "asOf": asof, "page": "/"}).encode(), headers={"content-type": "application/json"})
t0 = time.time()
with urllib.request.urlopen(req, timeout=300) as r:
    for line in r:
        e = json.loads(line)
        if e["type"] == "thread": print("THREAD", e["threadId"])
        elif e["type"] == "tool": print("  tool:", e["label"])
        elif e["type"] == "tool_result" and not e["ok"]: print("   ! error:", e["preview"][:200])
        elif e["type"] == "status": print("  status:", e["text"])
        elif e["type"] == "final":
            print(f"--- {e['model']} · {time.time()-t0:.1f}s ---\n{e['text']}")
            for a in e.get("actions", []): print("ACTION", a["id"], a["kind"], a["summary"], json.dumps(a["payload"]))
        elif e["type"] == "error": print("ERROR", e["text"])
PY
