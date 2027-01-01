"""Local FileSure rollout -> Markdown. Python 3.10+, standard library only.

Run python3 scripts/export_codex.py to refresh. Use --verify to compare each
saved snapshot to its source prefix without capturing later activity.
"""
import argparse
import hashlib
import json
import os
import re
import tempfile
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HOME = Path(os.environ.get("CODEX_HOME", Path.home() / ".codex")).resolve()
DEST = ROOT / "ai-chats"
CALLS = {"function_call", "custom_tool_call"}
RESULTS = {t + "_output" for t in CALLS}
ROLES = {"user_message": "User", "agent_message": "Assistant"}


def discover():
    for folder in ("sessions", "archived_sessions"):
        for path in sorted((HOME / folder).rglob("*.jsonl")):
            with path.open("rb") as stream:
                first = stream.readline()
            if not first:
                continue
            meta = json.loads(first)
            if meta.get("type") != "session_meta":
                continue
            data = meta["payload"]
            if Path(data["cwd"]).resolve() == ROOT:
                yield path


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def block(text):
    # A delimiter longer than any embedded run keeps Markdown and HTML inert.
    fence = "`" * max(3, 1 + max(map(len, re.findall(r"`+", text)), default=0))
    return fence + "\n" + text + "\n" + fence + "\n"


def attachment(text):
    if "# Files pasted by the user:" not in text:
        return
    base = (HOME / "attachments").resolve()
    for line in text.splitlines():
        if not line.startswith("## ") or ": " not in line:
            continue
        path = Path(line.split(": ", 1)[1]).resolve()
        if path.is_relative_to(base) and path.suffix == ".txt":
            yield path.name, path.read_bytes().decode("utf-8")


def parts(value):
    if isinstance(value, str):
        return [("text", value)]
    chunks = []
    for item in value:
        kind = item["type"]
        if kind in ("input_text", "output_text"):
            chunks.append((kind, item["text"]))
        elif kind == "input_image":
            chunks.append((kind + " · " + item.get("detail", ""), item["image_url"]))
        else:
            raise ValueError(f"Unsupported public content type {kind}")
    return chunks


def render(raw):
    lines = raw.splitlines(keepends=True)
    rows = [json.loads(line) for line in lines]
    session = rows[0]["payload"]["id"]
    counts, mirror = Counter(), Counter()
    entries, calls, results = [], [], []
    for number, row in enumerate(rows, 1):
        p = row["payload"]
        kind = p.get("type")
        if row["type"] in ("session_meta", "turn_context") and "cwd" in p:
            if Path(p["cwd"]).resolve() != ROOT:
                raise ValueError("Mixed project context, review manually")
        if row["type"] != "response_item":
            continue
        if kind == "message" and p["role"] in ("user", "assistant"):
            role = p["role"].title()
            chunks = parts(p["content"])
            body = "".join(v for _, v in chunks)
            if role == "User" and body.startswith("<environment_context>"):
                continue
            mirror[role, body] += 1
            if role == "User":
                for name, text in attachment(body):
                    chunks.append(("Attached file · " + name, text))
                    counts["Attachments"] += 1
        elif kind in CALLS:
            role = "Tool call"
            calls.append(p["call_id"])
            key = "input" if kind == "custom_tool_call" else "arguments"
            chunks = [(kind + " · " + p["name"] + " · " + p["call_id"], p[key])]
        elif kind in RESULTS:
            role = "Tool result"
            results.append(p["call_id"])
            chunks = [(kind + " · " + p["call_id"] + " · " + k, v)
                      for k, v in parts(p["output"])]
            counts["Images"] += sum("input_image" in k for k, _ in chunks)
        elif "call" in str(kind):
            raise ValueError(f"Unhandled tool at line {number}")
        else:
            continue
        entries.append((number, role, chunks))

    # Reconcile two independent representations without dropping repeated texts.
    # A UI notification can have an event but no response_item message.
    events = Counter()
    for number, row in enumerate(rows, 1):
        p = row["payload"]
        if row["type"] != "event_msg" or p.get("type") not in ROLES:
            continue
        role, text = ROLES[p["type"]], p["message"]
        events[role] += 1
        if mirror[role, text]:
            mirror[role, text] -= 1
        else:
            entries.append((number, role, [("event_msg", text)]))
    if +mirror:
        raise ValueError("Unpaired message text. Check rollout mirrors before exporting.")
    if Counter(calls) != Counter(results):
        raise ValueError("Unpaired tool calls/results in snapshot")
    entries.sort()
    counts.update(role for _, role, _ in entries)
    expected = {**events, "Tool call": len(calls), "Tool result": len(results)}
    if any(counts[k] != v for k, v in expected.items()):
        raise ValueError("Source counts disagree")
    output = [f"# FileSure · Codex session {session}\n",
              f"Source lines: {len(lines)}\n",
              f"Source prefix SHA-256: {digest(raw)}\n",
              "Local verbatim transcript. Review sensitive information before sharing.\n"]
    for number, role, chunks in entries:
        timestamp = rows[number-1]["timestamp"]
        output.append(f"## {role} · {timestamp} · line {number}\n")
        for label, text in chunks:
            output.extend([label + "\n", block(text)])
    data = "\n".join(output).encode()
    headings = [f"## {role} · {rows[i-1]['timestamp']} · line {i}\n".encode()
                for i, role, _ in entries]
    # Verify ordered bytes, including leading/trailing whitespace and image URLs.
    pos = 0
    for heading, (_, _, chunks) in zip(headings, entries):
        pos = data.index(heading, pos) + len(heading)
        for _, text in chunks:
            start = data.index(b"\n```", pos)
            end = data.index(b"\n", start+1)
            fence = data[start+1:end]
            pos = data.index(b"\n"+fence+b"\n", end+1)
            if data[end+1:pos] != text.encode():
                raise ValueError("Markdown content mismatch")
            pos += len(fence)+2
    return data, counts


def export(path, verify):
    target = DEST / (path.stem + ".md")
    raw = path.read_bytes()
    if verify:
        saved = target.read_bytes()
        n = int(saved.split(b"\n", 4)[2].split(b": ")[1])
        raw = b"".join(raw.splitlines(keepends=True)[:n])
    else:
        # The exporter itself can be a pending call. Freeze immediately before it.
        rows = raw.splitlines(keepends=True)
        if rows and not rows[-1].endswith(b"\n"):
            rows.pop()
        pending = {}
        for i, line in enumerate(rows):
            row = json.loads(line)
            if row["type"] != "response_item":
                continue
            p = row["payload"]
            if p["type"] in CALLS:
                pending[p["call_id"]] = i
            elif p["type"] in RESULTS:
                pending.pop(p["call_id"], None)
        if pending:
            print("Open tool calls deferred:", len(pending))
            rows = rows[:min(pending.values())]
        raw = b"".join(rows)
    data, counts = render(raw)
    if not verify:
        with tempfile.NamedTemporaryFile(dir=DEST, delete=False) as tmp:
            tmp.write(data)
        os.replace(tmp.name, target)
    if target.read_bytes() != data or not path.read_bytes().startswith(raw):
        raise ValueError("Saved file or source prefix changed")
    print(target.name, dict(counts), "through line", len(raw.splitlines()),
          "verified SHA-256", digest(data))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    DEST.mkdir(exist_ok=True)
    paths = list(discover())
    if not paths:
        parser.error("No matching project sessions found")
    for path in paths:
        export(path, args.verify)
