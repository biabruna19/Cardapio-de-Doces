# Alexia Vitória · Confeitaria artesanal

Site de cardápio e encomendas da confeitaria Alexia Vitória.

- **Clientes:** veem o cardápio, montam o pedido (massa, tamanho, recheios, adicionais, docinhos e outros produtos) e enviam pronto para o WhatsApp.
- **Confeiteira:** a **Área da confeiteira** (`/admin`, não aparece para os clientes) permite criar, editar, ocultar, reordenar e excluir categorias e itens, trocar fotos e textos e ajustar preços e regras (ex.: peso mínimo e máximo do bolo).

Não tem etapa de build: é HTML, CSS e JavaScript puros. Os dados ficam no Firebase (Firestore + Authentication). Sem Firebase configurado, o site roda em **modo de teste** e salva as mudanças só no navegador.

## Arquivos

| Arquivo | Para quê |
|---|---|
| `index.html` | O site e a Área da confeiteira |
| `app.js` | Loja, pedido pelo WhatsApp e painel (CRUD) |
| `store.js` | Dados: Firebase ou modo de teste |
| `firebase-config.js` | **Cole aqui a configuração do seu projeto Firebase** |
| `firestore.rules` | Regras de segurança do banco (leitura pública, escrita só logada) |
| `materiais/` | Cardápio impresso (PDF/PNG) e logo |

Passo a passo para colocar no ar: veja **[LEIA-ME.md](LEIA-ME.md)**. Créditos das fotos: [CREDITOS-FOTOS.md](CREDITOS-FOTOS.md).
