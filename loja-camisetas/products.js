/* ==========================================================
   CONFIGURAÇÃO DA LOJA E CATÁLOGO
   Edite este arquivo para trocar contatos, regras e produtos.
   ========================================================== */
const STORE = {
  name: 'Loja RUAH',
  instagram: 'missao_ruah',          // @ do Instagram
  whatsapp: '5511900000000',          // número que recebe os pedidos (DDI + DDD + número)
  installments: 4,                    // parcelas sem juros
  pixDiscount: 0.05,                  // 5% de desconto no PIX
  freeShippingFrom: 299,              // frete grátis a partir deste valor
  marquee: 'USE O CUPOM RUAH10 · 10% OFF NA PRIMEIRA COMPRA ✦ FRETE GRÁTIS ACIMA DE R$ 299 ✦ SIGA @MISSAO_RUAH',
  coupons: {
    RUAH10: { type: 'percent', value: 0.10, label: '10% OFF' },
    FRETEGRATIS: { type: 'shipping', label: 'Frete grátis' },
  },
};

const CATEGORIES = [
  { id: 'todos', label: 'Todos' },
  { id: 'camiseta', label: 'T-shirts' },
  { id: 'oversized', label: 'Oversized' },
  { id: 'babylook', label: 'Baby look' },
  { id: 'moletom', label: 'Moletons' },
  { id: 'infantil', label: 'Infantil' },
];

const SIZES = ['P', 'M', 'G', 'GG', 'XGG'];
const KIDS_SIZES = ['2', '4', '6', '8', '10', '12'];

/* Cores reutilizáveis: hex = cor do tecido, ink = cor da estampa */
const C = {
  off:    { name: 'Off-white', hex: '#efe9dc', ink: '#151515' },
  branco: { name: 'Branco',    hex: '#f7f7f5', ink: '#151515' },
  preto:  { name: 'Preto',     hex: '#1a1a1a', ink: '#f3efe6' },
  areia:  { name: 'Areia',     hex: '#d9c7a5', ink: '#2a2118' },
  musgo:  { name: 'Musgo',     hex: '#4b5a3c', ink: '#efe9dc' },
  marinho:{ name: 'Marinho',   hex: '#1f2a44', ink: '#ebe5de' },
  petroleo:{ name: 'Azul petróleo', hex: '#12394b', ink: '#ebe5de' },
  linho:  { name: 'Linho',     hex: '#e6dfd6', ink: '#12394b' },
  terra:  { name: 'Terracota', hex: '#b65a3a', ink: '#fff4e6' },
  lilas:  { name: 'Lilás',     hex: '#b9a6dc', ink: '#24163f' },
  mescla: { name: 'Mescla',    hex: '#9b9b9b', ink: '#111111' },
};

/*
 * Campos do produto:
 *  id, name, cat, price, old (preço "de", opcional), colors, sizes,
 *  soldOut (tamanhos esgotados), design {front, back}, bg (fundo da foto),
 *  isNew, sales (popularidade), desc,
 *  images (opcional) — lista de URLs de fotos reais; se existir, substitui a arte.
 */
const PRODUCTS = [
  {
    id: 'sal-da-terra', name: 'T-shirt Sal da Terra', cat: 'camiseta', price: 89.9, old: 109.9,
    colors: [C.linho, C.petroleo, C.areia], sizes: SIZES, soldOut: ['XGG'], bg: '#b9b0a4', sales: 98,
    design: { front: { icon: 'leaf', iconSize: .32 }, back: { lines: ['SAL', 'DA', 'TERRA'], size: 26 } },
    desc: 'T-shirt de modelagem regular em algodão penteado 30.1. Estampa frontal pequena e frase grande nas costas em silk de alta durabilidade.',
  },
  {
    id: 'luz-do-mundo', name: 'Oversized Luz do Mundo', cat: 'oversized', price: 134.9, old: 149.9, isNew: true,
    colors: [C.petroleo, C.off, C.preto], sizes: SIZES, bg: '#d8d0c5', sales: 120,
    design: { front: { lines: ['LUZ'], size: 16 }, back: { icon: 'sun', iconSize: .55, lines: ['LUZ DO', 'MUNDO'], size: 18 } },
    desc: 'Oversized em malha pesada 240 g/m², ombro caído e gola canelada larga. Sol estampado nas costas.',
  },
  {
    id: 'semeador', name: 'T-shirt Semeador', cat: 'camiseta', price: 89.9, old: 99.9,
    colors: [C.musgo, C.off, C.preto], sizes: SIZES, bg: '#a9a596', sales: 76,
    design: { front: { lines: ['SEMEADOR'], size: 9, tracking: 1 }, back: { icon: 'leaf', iconSize: .6, lines: ['QUEM SEMEIA', 'COLHE'], size: 12 } },
    desc: 'Para quem planta todos os dias. Algodão penteado 30.1 e estampa em silk à base d’água.',
  },
  {
    id: 'graca', name: 'Oversized Graça', cat: 'oversized', price: 139.9, isNew: true,
    colors: [C.off, C.terra, C.preto], sizes: SIZES, bg: '#cfc6ba', sales: 64,
    design: { front: { icon: 'crown', iconSize: .3 }, back: { lines: ['GRAÇA', 'SOBRE', 'GRAÇA'], size: 24 } },
    desc: 'Malha encorpada, modelagem ampla e estampa nas costas. Uma peça que fala antes de você.',
  },
  {
    id: 'moletom-ide', name: 'Moletom Ide', cat: 'moletom', price: 219.9, old: 259.9,
    colors: [C.preto, C.mescla, C.musgo], sizes: SIZES, soldOut: ['P'], bg: '#8d9a9c', sales: 88,
    design: { front: { lines: ['IDE'], size: 30, big: true }, back: { lines: ['E FAZEI', 'DISCÍPULOS'], size: 14 } },
    desc: 'Moletom canguru com capuz, felpado por dentro, punhos e barra em ribana. Bolso frontal.',
  },
  {
    id: 'amada', name: 'Baby look Amada', cat: 'babylook', price: 79.9, old: 94.9,
    colors: [C.branco, C.lilas, C.preto], sizes: ['P', 'M', 'G', 'GG'], bg: '#d6cfc8', sales: 70,
    design: { front: { icon: 'heart', iconSize: .3, lines: ['AMADA'], size: 9 }, back: { icon: 'heart', iconSize: .5, lines: ['AMADA', 'DESDE SEMPRE'], size: 12 } },
    desc: 'Baby look acinturada em algodão com elastano, toque macio e caimento que valoriza.',
  },
  {
    id: 'ichthys', name: 'T-shirt Ichthys', cat: 'camiseta', price: 84.9,
    colors: [C.linho, C.marinho, C.preto], sizes: SIZES, bg: '#9fb0b5', sales: 55,
    design: { front: { icon: 'fish', iconSize: .3 }, back: { icon: 'fish', iconSize: .7 } },
    desc: 'O símbolo mais antigo da fé cristã em traço minimalista. Algodão penteado 30.1.',
  },
  {
    id: 'paz', name: 'Oversized Paz', cat: 'oversized', price: 129.9, old: 149.9,
    colors: [C.petroleo, C.linho, C.preto], sizes: SIZES, bg: '#c9c0b4', sales: 81,
    design: { front: { icon: 'dove', iconSize: .3 }, back: { icon: 'dove', iconSize: .55, lines: ['PAZ QUE', 'EXCEDE'], size: 15 } },
    desc: 'Oversized 240 g/m² com pomba estampada. Leve, fresca e com caimento solto.',
  },
  {
    id: 'esperanca', name: 'T-shirt Esperança', cat: 'camiseta', price: 89.9, old: 99.9, isNew: true,
    colors: [C.terra, C.off, C.preto], sizes: SIZES, bg: '#c2a998', sales: 47,
    design: { front: { lines: ['ESPERANÇA'], size: 8, tracking: 1 }, back: { icon: 'star', iconSize: .5, lines: ['ESPERANÇA', 'QUE NÃO', 'DECEPCIONA'], size: 12 } },
    desc: 'Cor terracota exclusiva desta coleção. Algodão penteado e estampa com acabamento toque zero.',
  },
  {
    id: 'moletom-raizes', name: 'Moletom Raízes', cat: 'moletom', price: 239.9, isNew: true,
    colors: [C.areia, C.preto], sizes: SIZES, bg: '#bdb3a3', sales: 39,
    design: { front: { icon: 'leaf', iconSize: .28, lines: ['RAÍZES'], size: 9 }, back: { icon: 'leaf', iconSize: .7, lines: ['FIRMADO', 'NA ROCHA'], size: 13 } },
    desc: 'Moletom com capuz em tom areia, interior flanelado e estampa nas costas.',
  },
  {
    id: 'fe', name: 'Baby look Fé', cat: 'babylook', price: 74.9, old: 89.9,
    colors: [C.preto, C.off, C.terra], sizes: ['P', 'M', 'G', 'GG'], bg: '#a39c9a', sales: 66,
    design: { front: { lines: ['FÉ'], size: 22, big: true }, back: { lines: ['ANDAMOS', 'POR FÉ'], size: 16 } },
    desc: 'Baby look básica com a palavra que resume tudo. Algodão com elastano.',
  },
  {
    id: 'pequeno-semeador', name: 'Infantil Pequeno Semeador', cat: 'infantil', price: 59.9, old: 69.9,
    colors: [C.off, C.musgo, C.lilas], sizes: KIDS_SIZES, soldOut: ['12'], bg: '#c8cdbf', sales: 52,
    design: { front: { icon: 'leaf', iconSize: .5, lines: ['PEQUENO', 'SEMEADOR'], size: 11 }, back: { icon: 'dove', iconSize: .45, lines: ['RUAH'], size: 14 } },
    desc: 'Camiseta infantil 100% algodão, macia e resistente para brincar o dia todo.',
  },
];
