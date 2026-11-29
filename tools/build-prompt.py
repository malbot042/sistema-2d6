#!/usr/bin/env python3
"""Genera js/prompt.js a partir de prompts/narrador.md: la copia de la guía del narrador
que usa la web cuando no puede leer el .md (abriendo index.html desde el disco).

Uso:  python3 tools/build-prompt.py   (sin dependencias)
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def main():
    md = (ROOT / "prompts" / "narrador.md").read_text(encoding="utf-8")
    js = ("'use strict';\n\n"
          "/* =========================================================\n"
          "   js/prompt.js — Copia de la guía del narrador IA\n"
          "   ---------------------------------------------------------\n"
          "   GENERADO por tools/build-prompt.py a partir de\n"
          "   prompts/narrador.md: no editar a mano. Tras cambiar el .md:\n"
          "     python3 tools/build-prompt.py\n"
          "   La web lee prompts/narrador.md al empezar cada partida;\n"
          "   esta copia solo se usa si no puede (web abierta desde el\n"
          "   disco). No depende de nada; lo usa narrador.js.\n"
          "   ========================================================= */\n\n"
          f"const AI_GUIDE_FALLBACK = {json.dumps(md, ensure_ascii=False)};\n")
    (ROOT / "js" / "prompt.js").write_text(js, encoding="utf-8")
    print(f"js/prompt.js: {len(md)} caracteres")


if __name__ == "__main__":
    main()
