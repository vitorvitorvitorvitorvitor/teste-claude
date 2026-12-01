"""Junta index.html + CSS + JS + logo num único loja-completa.html."""
import base64
from pathlib import Path

d = Path(__file__).parent
s = (d / "index.html").read_text()
s = s.replace('<link rel="stylesheet" href="styles.css">', "<style>\n" + (d / "styles.css").read_text() + "\n</style>")
for f in ["loja-dados.js", "art.js", "app.js"]:
    s = s.replace(f'<script src="{f}"></script>', "<script>\n" + (d / f).read_text() + "\n</script>")
logo = base64.b64encode((d / "logo.svg").read_bytes()).decode()
s = s.replace('href="logo.svg"', 'href="data:image/svg+xml;base64,' + logo + '"')
(d / "loja-completa.html").write_text(s)
print("ok:", len(s), "bytes")
