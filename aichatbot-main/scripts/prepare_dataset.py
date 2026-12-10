"""Convert a consented conversation JSON export into fine-tuning JSONL. No network calls.

Usage: python scripts/prepare_dataset.py input.json output.jsonl
Input: [{"messages": [{"role":"user","content":"..."}, ...]}, ...]
Only use data you have permission to train on; inspect/redact output before upload.
"""
import json
import sys
from pathlib import Path

def convert(source, destination):
    records = json.loads(Path(source).read_text(encoding='utf-8'))
    if not isinstance(records, list):
        raise ValueError('Input must be an array of conversations')
    lines = []
    for record in records:
        messages = record.get('messages', [])
        if not messages or messages[-1].get('role') != 'assistant':
            raise ValueError('Each example must end with an assistant answer')
        clean = []
        for message in messages:
            role, content = message.get('role'), message.get('content')
            if role not in {'system', 'user', 'assistant'} or not isinstance(content, str) or not content.strip():
                raise ValueError('Invalid message')
            clean.append({'role': role, 'content': content.strip()})
        if not any(m['role'] == 'user' for m in clean):
            raise ValueError('Each example needs a user message')
        lines.append(json.dumps({'messages': clean}, ensure_ascii=False))
    Path(destination).write_text('\n'.join(lines) + '\n', encoding='utf-8')
    print(f'Prepared {len(lines)} examples. Review data before training.')

if __name__ == '__main__':
    if len(sys.argv) != 3:
        raise SystemExit('Usage: python scripts/prepare_dataset.py input.json output.jsonl')
    convert(sys.argv[1], sys.argv[2])
