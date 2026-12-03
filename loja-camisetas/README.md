# Loja RUAH — loja de camisetas

> **Vai mexer em outro computador?** Veja o passo a passo em [`COMO-CONTINUAR.md`](COMO-CONTINUAR.md).

Site da Loja RUAH (Instagram [@ruah_missao](https://instagram.com/ruah_missao)), na identidade visual da marca: fundo de linho, azul petróleo, textura de renda e a logo da pomba em SVG (`logo.svg`). Tem faixa de cupom rolando no topo, vitrine com selo de desconto e preço parcelado, carrinho lateral e finalização do pedido pelo WhatsApp.

Ele é só HTML, CSS e JavaScript: não precisa instalar nada nem ter servidor.

## Como abrir

Abra o `index.html` no navegador para ver a loja e o `admin.html` para editar. Ou, para testar como um site de verdade:

```bash
python3 -m http.server 8000
```

Depois acesse http://localhost:8000 (loja) e http://localhost:8000/admin.html (painel).

## O que tem

- Faixa de cupom animada e cabeçalho que fica laranja ao rolar a página
- Banner principal em carrossel (troca sozinho, tem setas e aceita arrastar no celular)
- Vitrine com filtro por categoria e busca (a busca ignora acentos)
- Cartão de produto com % OFF, selo NOVO, parcelamento, preço no PIX e botão de compra rápida
- Página do produto com cor, tamanho (os esgotados ficam riscados), quantidade, cálculo de frete e guia de medidas
- Carrinho com barra de "falta X para frete grátis", cupom de desconto, frete por CEP e total no PIX
- Finalização que manda o pedido completo para o WhatsApp da loja
- Aviso de cookies, botão flutuante de WhatsApp e layout pensado para celular

## Como personalizar: painel da loja

Abra o **`admin.html`** no navegador. É um painel parecido com o da Nuvemshop, com prévia ao vivo (computador e celular), onde você muda sem mexer em código:

- **Produtos:** fotos (envio direto do computador ou celular), nome, preço, preço riscado, descrição, categoria, tamanhos, tamanhos esgotados, cores (com foto por cor), selo NOVO e ordem na vitrine
- **Categorias:** criar, renomear, reordenar e excluir
- **Banners:** imagem, **GIF ou vídeo** (com versão separada para celular), ou arte com renda; frases, botão, cores e ordem
- **Visual e logo:** logo, cores (com paletas prontas), fontes e animações (completas, suaves ou desligadas; tipo de troca dos banners e tempo de cada um)
- **Ícone da aba:** imagem própria ou a logo, com cor do desenho, cor e forma do fundo e tamanho ajustáveis na hora
- **Imagens e texturas:** textura do fundo do site, decoração padrão dos banners, decoração e fundo da faixa da marca (imagem, GIF ou vídeo), fundo do rodapé, fotos da seção do Instagram e imagem do guia de medidas. Cada banner também pode ter a sua própria decoração (renda, nenhuma ou imagem)
- **Textos:** títulos, faixa da marca, vantagens e aviso de cookies
- **Cupons:** % de desconto, valor em R$ ou frete grátis
- **Loja e contato:** WhatsApp que recebe os pedidos, redes sociais, parcelas, desconto no PIX, frete grátis e faixa do topo

As alterações ficam salvas como rascunho **no navegador onde você editou**. Para levá-las à loja no ar:

**Jeito rápido: publicar direto no GitHub.** Em **Publicar**, cole uma vez um token do GitHub (o passo a passo está no próprio painel: token *fine-grained* só para este repositório, com **Contents: Read and write**). Depois é só clicar em **Publicar no GitHub**: o painel grava o `loja-dados.js` novo no repositório. Se a hospedagem (GitHub Pages, Netlify, Vercel) estiver ligada ao repositório, a loja se atualiza sozinha. O token fica só naquele navegador e nunca vai para o `loja-dados.js` nem para a cópia de segurança.

**Jeito manual:**

1. No painel, vá em **Publicar** e clique em **Baixar loja-dados.js**.
2. Substitua o `loja-dados.js` da pasta do site pelo arquivo baixado.
3. Envie a pasta de novo para a hospedagem.

Dicas:

- Use **Baixar cópia de segurança** de vez em quando: se você limpar os dados do navegador, o rascunho se perde.
- Para editar de outro computador, use **Importar arquivo** com o `loja-dados.js` atual ou com uma cópia de segurança.
- As fotos vão dentro do `loja-dados.js`, já redimensionadas. Muitas fotos deixam o arquivo pesado; umas 3 por produto são suficientes.
- **Vídeos e GIFs:** use vídeo MP4 de até 6 MB (de 10 a 20 segundos, sem som); ele fica bem mais leve que um GIF. Vídeos enviados pelo painel vão dentro do `loja-dados.js` e deixam o arquivo grande. Para vídeos maiores, coloque o arquivo numa pasta `videos/` junto do site e cole o caminho no campo de link (ex.: `videos/banner.mp4`).
- O painel não tem senha, mas também não altera a loja no ar sozinho: quem abrir `admin.html` só muda a cópia no próprio navegador. Se preferir, não envie `admin.html`, `admin.js` e `admin.css` para a hospedagem e use o painel só no seu computador.

### Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | A loja |
| `loja-dados.js` | Todos os dados da loja (gerado pelo painel) |
| `admin.html`, `admin.js`, `admin.css` | O painel |
| `app.js`, `art.js`, `styles.css` | Funcionamento e visual da loja (não precisa mexer) |
| `logo.svg` | Logo original da marca |

## Colocar no ar

Como é um site estático, dá para publicar de graça no GitHub Pages, Netlify ou Vercel: é só apontar para a pasta `loja-camisetas`.

## Limitações

- O frete é uma **estimativa por região do CEP**, não uma consulta real aos Correios.
- Não há pagamento online: o pedido é fechado pelo WhatsApp. Para receber por cartão ou PIX automático, dá para integrar Mercado Pago ou PagSeguro, ou migrar o catálogo para uma plataforma como Nuvemshop ou Shopify.
- WhatsApp, e-mail, endereço e CNPJ do rodapé são de exemplo. Troque pelos seus.

## Arquivo único

`loja-completa.html` é o site inteiro num arquivo só, para mandar para alguém ou abrir direto. Ele é gerado a partir dos outros arquivos. Depois de editar, gere de novo com:

```bash
python3 build.py
```
