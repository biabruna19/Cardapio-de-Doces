<div align="center">

# Alexia Vitória · Confeitaria artesanal

**Site de cardápio e encomendas feito sob encomenda para a confeiteira Alexia Vitória**

[Ver o site](https://alexia-confeitaria.vercel.app) · [Cardápio impresso (PDF)](materiais/cardapio.pdf)

<img src="docs/site-topo.webp" alt="Topo do site da Alexia Vitória" width="100%">

</div>

---

## O que é

> **Projeto freelance** desenvolvido sob encomenda para a confeiteira **Alexia Vitória**, de confeitaria artesanal. Identidade visual (logo e cardápio impresso), site e painel foram feitos para o negócio dela.

Site feito para uma confeiteira artesanal. Os clientes veem o cardápio, montam o pedido com o valor calculado na hora e enviam tudo pronto pelo WhatsApp. A confeiteira tem uma área só dela, protegida por login, para mudar o cardápio, os preços e as regras sem mexer em código.

## Para os clientes

- **Nossos produtos:** cartões que levam direto à categoria no cardápio.
- **Nosso cardápio:** cartões em grade com preços, sabores e avisos. Categorias novas recebem cor, inicial e número automaticamente.
- **Monte seu pedido:** passo a passo com barra de progresso.
  - Primeiro o cliente escolhe **o que vai encomendar** (Bolo, Docinhos ou outros tipos criados pela dona).
  - Depois só aparecem as etapas daquele tipo: massa e tamanho, recheios, decoração, docinhos.
  - Cada etapa é validada (ex.: bolo precisa de massa e recheio).
  - Na revisão aparecem o total, as taxas opcionais e os avisos. O pedido vai formatado para o WhatsApp da loja.
- Layout pensado para celular e computador.

<img src="docs/cardapio.webp" alt="Cardápio em cartões" width="100%">
<img src="docs/pedido.webp" alt="Monte seu pedido, etapa da massa" width="100%">

## Para a confeiteira (`/admin`)

A área não aparece para os clientes. Ela entra por `/admin` com e-mail e senha.

- **Cardápio:** CRUD completo de categorias e itens: criar, editar, ocultar, reordenar, excluir e buscar, com foto.
- **Tipos de pedido:** cria o que o cliente pode escolher primeiro (ex.: Kit festa, Bolo de pote).
- **Loja e textos:** nome, WhatsApp que recebe os pedidos, frase e foto do topo, avisos.
- **Preços e regras:** preço dos docinhos, peso mínimo e máximo do bolo, máximo de recheios e **regras personalizadas**:
  - taxa fixa ou por kg, obrigatória ou opcional;
  - desconto em porcentagem;
  - valor mínimo do pedido;
  - avisos.

  Cada regra vale para todos os pedidos ou só para um tipo.

<img src="docs/adm-cardapio.webp" alt="Área da confeiteira" width="100%">

## Tecnologias

- **HTML, CSS e JavaScript puros**, sem framework e sem etapa de build.
- **Firebase:** Firestore guarda o cardápio, e Authentication faz o login da confeiteira. As regras de segurança deixam qualquer pessoa ler e só a confeiteira logada gravar.
- **Vercel** para publicação, com deploy automático a cada push na `main`.
- Sem Firebase configurado, o site roda em **modo de teste** e salva no navegador.

## Arquivos

| Arquivo | Para quê |
|---|---|
| `index.html` | Site e Área da confeiteira |
| `app.js` | Cardápio, pedido em etapas, WhatsApp e painel (CRUD) |
| `store.js` | Dados: Firebase ou modo de teste |
| `firebase-config.js` | Configuração do projeto Firebase |
| `firestore.rules` | Regras de segurança do banco |
| `vercel.json` | Redireciona `/admin` para a área da confeiteira |
| `materiais/` | Cardápio impresso (PDF/PNG) e logo |

Passo a passo para configurar e publicar: **[LEIA-ME.md](LEIA-ME.md)**. Créditos das fotos: [CREDITOS-FOTOS.md](CREDITOS-FOTOS.md).
