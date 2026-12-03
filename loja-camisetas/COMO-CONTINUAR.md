# Como continuar mexendo na Loja RUAH em outro computador

O site é só uma pasta de arquivos. Não precisa instalar nada: basta ter a pasta e um navegador (Chrome ou Edge).

Tem **duas coisas** para levar:

1. **A pasta do site** (os arquivos da loja e do painel).
2. **As suas edições do painel.** Elas ficam guardadas só no navegador onde você editou, por isso precisam ser levadas à parte.

---

## Passo 1: no computador do trabalho (antes de sair)

Salve as edições que você fez no painel:

1. Abra o `admin.html`.
2. Vá em **Publicar**.
3. Clique em **Baixar cópia de segurança**. Vai baixar um arquivo `backup-loja-AAAA-MM-DD.json`.
4. Mande esse arquivo para você mesmo: e-mail, WhatsApp, Google Drive ou pen drive.

> Se você não mexeu em nada no painel, pode pular este passo.

---

## Passo 2: no computador de casa

### 2.1 Pegue a pasta do site (escolha um jeito)

**Jeito A — pelo Claude:** abra esta mesma conversa no claude.ai e baixe o zip mais recente que foi enviado. Use sempre o **último**, porque os anteriores são versões velhas.

**Jeito B — pelo GitHub:**
1. Acesse: https://github.com/vitorvitorvitorvitorvitor/teste-claude/archive/refs/heads/claude/kind-noether-8txyji.zip
2. Extraia o zip.
3. A loja está dentro da pasta `loja-camisetas`.

### 2.2 Abra e traga as suas edições

1. Abra o `admin.html` da pasta.
2. Vá em **Publicar → Importar arquivo**.
3. Escolha o `backup-loja-....json` que você mandou para si mesmo.
4. Pronto: o painel fica igual ao do trabalho e você continua de onde parou.

---

## Passo 3: quando terminar de editar

**Mais fácil:** no painel, vá em **Publicar → Publicar no GitHub**. Na primeira vez em cada computador, ele pede um token do GitHub (o painel mostra como criar). O token fica salvo só naquele navegador, então em casa e no trabalho você cola uma vez em cada um.

Assim, as edições já ficam no GitHub: no outro computador, baixe a pasta de novo (Jeito B do Passo 2) e nem precisa da cópia de segurança.

**Sem GitHub:**

1. No painel, vá em **Publicar → Baixar loja-dados.js**.
2. Na pasta do site, **substitua** o `loja-dados.js` antigo pelo que você baixou.
3. Abra o `index.html` para conferir a loja. Se aparecer a versão antiga, aperte **Ctrl + F5**.
4. Se o site já estiver no ar (Netlify, por exemplo), envie a pasta de novo.

Para levar as edições de volta ao trabalho, faça o mesmo caminho: **Baixar cópia de segurança** em casa → **Importar arquivo** no trabalho.

---

## Dicas importantes

- **Sempre faça a cópia de segurança** antes de trocar de computador ou de limpar os dados do navegador. Limpar o histórico ou os cookies apaga o rascunho do painel.
- **Mantenha todos os arquivos juntos** na mesma pasta. Se separar, o site para de funcionar.
- **Não abra o zip direto:** extraia antes. Dentro do zip, o painel e a loja não funcionam.
- O arquivo `loja-completa.html` é a loja inteira num arquivo só, bom para mostrar para alguém. Ele **não** atualiza sozinho com as edições do painel.
- Os vídeos e fotos enviados pelo painel ficam dentro do `loja-dados.js` e da cópia de segurança. Se o arquivo ficar muito grande para mandar por WhatsApp, use e-mail ou Google Drive.

---

## Continuar mudando o site com o Claude

Para pedir mudanças novas no código (novas telas, recursos, ajustes de visual):

- Abra **claude.ai/code** no computador de casa, com a mesma conta. Esta conversa aparece na lista e dá para continuar nela.
- Ou comece uma conversa nova escolhendo o repositório `vitorvitorvitorvitorvitor/teste-claude` e peça para trabalhar na branch `claude/kind-noether-8txyji`, pasta `loja-camisetas`.

Atenção: esse repositório do GitHub é **público**, então qualquer pessoa com o link consegue ver os arquivos. Não coloque nele senhas nem dados de clientes. Se quiser, dá para deixá-lo privado em GitHub → Settings → Danger Zone → Change visibility.

---

## Mapa dos arquivos

| Arquivo | Para que serve |
|---|---|
| `index.html` | A loja |
| `admin.html` | O painel para editar a loja |
| `loja-dados.js` | Todos os dados da loja: produtos, fotos, banners, cores e textos |
| `logo.svg` | Logo original da marca |
| `app.js`, `art.js`, `styles.css`, `admin.js`, `admin.css` | Funcionamento e visual (não precisa mexer) |
| `loja-completa.html` | A loja em um arquivo só (para mostrar) |
| `README.md` | Explicação completa do projeto |
| `build.py` | Gera o `loja-completa.html` (uso técnico) |
