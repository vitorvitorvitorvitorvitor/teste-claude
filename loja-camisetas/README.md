# Loja RUAH — loja de camisetas

Site da Loja RUAH (Instagram [@missao_ruah](https://instagram.com/missao_ruah)), na identidade visual da marca: fundo de linho, azul petróleo, textura de renda e a logo da pomba em SVG (`logo.svg`). Tem faixa de cupom rolando no topo, vitrine com selo de desconto e preço parcelado, carrinho lateral e finalização do pedido pelo WhatsApp.

Ele é só HTML, CSS e JavaScript: não precisa instalar nada nem ter servidor.

## Como abrir

Abra o `index.html` no navegador. Ou, para testar como um site de verdade:

```bash
python3 -m http.server 8000
```

Depois acesse http://localhost:8000.

## O que tem

- Faixa de cupom animada e cabeçalho que fica laranja ao rolar a página
- Banner principal em carrossel (troca sozinho, tem setas e aceita arrastar no celular)
- Vitrine com filtro por categoria e busca (a busca ignora acentos)
- Cartão de produto com % OFF, selo NOVO, parcelamento, preço no PIX e botão de compra rápida
- Página do produto com cor, tamanho (os esgotados ficam riscados), quantidade, cálculo de frete e guia de medidas
- Carrinho com barra de "falta X para frete grátis", cupom de desconto, frete por CEP e total no PIX
- Finalização que manda o pedido completo para o WhatsApp da loja
- Aviso de cookies, botão flutuante de WhatsApp e layout pensado para celular

## Como personalizar

| Quero mudar…                                   | Onde                                     |
|------------------------------------------------|------------------------------------------|
| WhatsApp, parcelas, % do PIX, frete grátis, cupons, texto da faixa | `STORE`, no início de `products.js` |
| Produtos, preços, cores, tamanhos, esgotados   | lista `PRODUCTS` em `products.js`         |
| Cores da marca e fontes                        | variáveis `:root` no topo de `styles.css` |
| Slides do banner                               | lista `SLIDES` em `app.js`                |
| Contatos, endereço e CNPJ do rodapé            | `index.html`, seção "Rodapé"              |
| Valores de frete por região                    | lista `REGIONS` em `app.js`               |

### Usar fotos reais

Enquanto a loja não tem fotos, as peças são desenhadas em SVG (`art.js`). Para usar fotos, coloque os arquivos numa pasta `img/` e adicione `images` ao produto. A primeira foto é a frente e a segunda, as costas:

```js
{ id: 'sal-da-terra', name: 'T-shirt Sal da Terra', images: ['img/sal-frente.jpg', 'img/sal-costas.jpg'], ... }
```

Fotos em formato retrato 2:3 (por exemplo 1000×1500) ficam melhores.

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
