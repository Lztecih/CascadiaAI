#!/bin/zsh
cd "$(dirname "$0")"
(sleep 1; open http://127.0.0.1:8765) &
if [[ -x .venv/bin/python ]]; then .venv/bin/python practice.py; else python3 practice.py; fi
