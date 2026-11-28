#!/usr/bin/env python3
"""Genera js/manual.js a partir de docs/manual.md para que la web muestre el manual
completo sin servidor (también abriendo index.html desde el disco).

Uso:  uv run --with markdown-it-py python tools/build-manual.py
      (o «pip install markdown-it-py» y python3 tools/build-manual.py)
"""
import json
import re
from pathlib import Path

from markdown_it import MarkdownIt

ROOT = Path(__file__).resolve().parent.parent

# Identificador, grupo y título corto de cada bloque de docs/manual.md (separados por «---»), en orden.
SECTIONS = [
    ("resumen", "Reglas", "Resumen y hoja de personaje"),
    ("huecos", "Reglas", "Huecos y ambigüedades"),
    ("aclaraciones", "Reglas", "Reglas aclaradas"),
    ("resumen-general", "Reglas", "Resumen general actualizado"),
    ("hoja-rapida", "Reglas", "Hoja de referencia rápida"),
    ("indice", "Manual básico", "Índice del manual"),
    ("modulo-1", "Manual básico", "Introducción y Módulo 1: Fundamentos"),
    ("modulo-2", "Manual básico", "Módulo 2: Personajes"),
    ("modulo-3", "Manual básico", "Módulo 3: Escenas, Relojes y frentes"),
    ("modulo-4", "Manual básico", "Módulo 4: Dirección de juego"),
    ("modulo-5", "Manual básico", "Módulo 5: Géneros y apéndices"),
    ("cota-cero", "Aventuras", "El último tren de Cota Cero"),
    ("sector-cero", "Aventuras", "La última lanzadera del Sector Cero (ciencia ficción)"),
    ("carruaje", "Aventuras", "El último carruaje de Cota Cero (fantasía)"),
    ("pregenerados-fantasia", "Aventuras", "Pregenerados de fantasía"),
    ("lluvia-de-neon", "Aventuras", "Eco en la lluvia de neón y sus pregenerados"),
]


def to_html(md):
    # CommonMark, como GitHub, para que la web y docs/manual.md se vean igual
    html_out = MarkdownIt("commonmark").enable("table").render(md)
    # Los títulos del documento bajan a h3–h5 dentro de la web
    html_out = re.sub(r"<(/?)h([1-6])>", lambda m: f"<{m.group(1)}h{min(5, max(3, int(m.group(2)) + 1))}>", html_out)
    return html_out.replace("<table>", '<div class="man-table"><table>').replace("</table>", "</table></div>")


def main():
    md = (ROOT / "docs" / "manual.md").read_text(encoding="utf-8")
    chunks = [c.strip() for c in re.split(r"^---$", md, flags=re.M)][1:]
    chunks = [c for c in chunks if c]
    if len(chunks) != len(SECTIONS):
        raise SystemExit(f"docs/manual.md tiene {len(chunks)} bloques y SECTIONS {len(SECTIONS)}: actualiza la lista.")
    sections = []
    for (sid, group, title), chunk in zip(SECTIONS, chunks):
        text = re.sub(r"[`*#|>\[\]]", "", chunk)
        sections.append({"id": sid, "group": group, "title": title, "html": to_html(chunk), "text": re.sub(r"\s+", " ", text).lower()})
    js = ("'use strict';\n\n"
          "/* =========================================================\n"
          "   js/manual.js — Manual completo para la pestaña Reglas\n"
          "   ---------------------------------------------------------\n"
          "   GENERADO por tools/build-manual.py a partir de docs/manual.md:\n"
          "   no editar a mano. Tras cambiar docs/manual.md:\n"
          "     uv run --with markdown-it-py python tools/build-manual.py\n"
          "   MANUAL es una lista de secciones { id, group, title, html,\n"
          "   text }; «text» es el texto plano en minúsculas para el\n"
          "   buscador. No depende de nada; lo usa app.js.\n"
          "   ========================================================= */\n\n"
          f"const MANUAL = {json.dumps(sections, ensure_ascii=False, indent=1)};\n")
    (ROOT / "js" / "manual.js").write_text(js, encoding="utf-8")
    print(f"js/manual.js: {len(sections)} secciones, {len(js) // 1024} KB")


main()
