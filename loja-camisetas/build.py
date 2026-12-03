"""Junta index.html + CSS + JS + logo num único loja-completa.html."""
import base64
import json
from pathlib import Path

d = Path(__file__).parent

# Cópia da logo em JS: o painel usa para refazer o ícone da aba mesmo aberto direto do computador
logo_js = "/* Gerado pelo build.py a partir do logo.svg */\nwindow.LOGO_SVG = " + json.dumps((d / "logo.svg").read_text(encoding="utf-8")) + ";\n"
(d / "logo-svg.js").write_text(logo_js, encoding="utf-8")
s = (d / "index.html").read_text()
s = s.replace('<link rel="stylesheet" href="styles.css">', "<style>\n" + (d / "styles.css").read_text() + "\n</style>")
for f in ["loja-dados.js", "art.js", "app.js"]:
    s = s.replace(f'<script src="{f}"></script>', "<script>\n" + (d / f).read_text() + "\n</script>")
logo = base64.b64encode((d / "logo.svg").read_bytes()).decode()
s = s.replace('href="logo.svg"', 'href="data:image/svg+xml;base64,' + logo + '"')
(d / "loja-completa.html").write_text(s)
print("ok:", len(s), "bytes")
