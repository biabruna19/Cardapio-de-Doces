# Site Aléxia Vitória — Bolos & docinhos

## O que tem no site

- **O site** (para os clientes): topo com o bolo, *Nossos produtos*, o cardápio completo em formato de menu, *Monte seu pedido* (passo a passo que calcula o valor e envia o pedido pronto para o WhatsApp) e o botão do WhatsApp.
- **A Área da confeiteira**, que não aparece para os clientes. A dona acessa pelo endereço **`alexia-confeitaria.vercel.app/admin`** (salve nos favoritos). Depois do primeiro login, aparece só no aparelho dela um botão **“Editar site”**. Tem cadastro completo:
  - **Categorias:** criar (ex.: “Bolos de pote”), editar nome, foto e tipo, ocultar, mudar a ordem e excluir.
  - **Itens:** adicionar, editar (nome, descrição, preço, foto), ocultar, mudar a ordem, excluir e buscar.
  - **Loja e textos:** nome, WhatsApp, frase e foto do topo e avisos.
  - **Tipos de pedido:** o que o cliente escolhe primeiro no pedido (ex.: Bolo, Docinhos, Kit festa). Criar, editar, ocultar, ordenar e excluir; cada categoria pertence a um tipo.
  - **Preços e regras:** preço dos docinhos, de quanto em quanto, máximo de recheios, peso mínimo e máximo do bolo e **regras personalizadas** (taxa fixa ou por kg, opcional ou obrigatória; desconto em %; valor mínimo; avisos), valendo para todos os pedidos ou só para um tipo.

Tipos de categoria: *massa* (preço por kg, o cliente escolhe uma), *recheio* (sem preço), *adicional* (preço fixo ou por kg), *docinhos* (preço pela quantidade total) e *produto por unidade* (preço por unidade, com quantidade).

---

## 1. Configurar o Firebase (uma vez só, grátis)

O Firebase é o "banco de dados" do Google que guarda o seu cardápio. Sem ele, o site funciona só em **modo de teste**: as mudanças ficam salvas apenas no aparelho onde foram feitas.

1. Entre em **https://console.firebase.google.com** com uma conta Google e clique em **Criar projeto**. Use um nome como `alexia-vitoria`. Pode desativar o Google Analytics.
2. No menu da esquerda, vá em **Criação → Firestore Database → Criar banco de dados**:
   - escolha **modo de produção**;
   - escolha a região `southamerica-east1` (São Paulo).
3. Ainda no Firestore, abra a aba **Regras**. Apague o que estiver lá, cole o conteúdo do arquivo `firestore.rules` e clique em **Publicar**.
4. No menu, vá em **Criação → Authentication → Vamos começar**. Ative **E-mail/senha**.
5. Ainda em Authentication, abra a aba **Usuários** e clique em **Adicionar usuário**. Coloque o **seu e-mail e uma senha**: é com eles que você vai entrar no painel.
6. Clique na engrenagem ⚙️ → **Configurações do projeto**. Desça até **Seus apps** e clique no ícone **`</>`** (Web). Dê um nome e clique em **Registrar app**.
7. Vai aparecer um bloco `const firebaseConfig = { ... }`. Copie os valores para o arquivo **`firebase-config.js`**, cada um no seu lugar (`apiKey`, `authDomain` e os outros).

## 2. Colocar o site no ar (Vercel, grátis)

1. Entre em **https://vercel.com** com a conta do GitHub → **Add New… → Project** → importe o repositório **Cardapio-de-Doces**.
2. Framework Preset: **Other**. Não precisa de comando de build nem de variáveis. Clique em **Deploy**.
3. O endereço sai no formato `seu-projeto.vercel.app` (o atual é **https://alexia-confeitaria.vercel.app**).
4. No Firebase, em **Authentication → Configurações → Domínios autorizados**, adicione esse endereço (sem `https://`).

A cada alteração enviada para a branch `main` do GitHub, a Vercel publica a nova versão sozinha.
**Para mudar o cardápio, não precisa mexer em arquivo nenhum:** é tudo pela Área da confeiteira.

## 3. Primeiro acesso

1. Abra `alexia-confeitaria.vercel.app/admin` e entre com o e-mail e a senha do passo 1.5.
2. O cardápio atual é carregado automaticamente.
3. Vá em **Configurações** e coloque o seu **WhatsApp com DDD**.
4. Pronto! Agora é só divulgar o link.

---

## Como funciona o pedido

1. O cliente escolhe massa, peso, recheios, adicionais e docinhos.
2. O site mostra o total estimado.
3. Ao clicar em **Enviar pedido no WhatsApp**, abre uma conversa com você já com o pedido escrito, por exemplo:

```
Olá, Aléxia Vitória! Gostaria de fazer uma encomenda 🎂
*Nome:* Maria
*Data:* 20/12/2026
• Bolo de chocolate · 1,5 kg — R$ 120,00
• Recheio: Ninho + Brigadeiro
• Frutas — R$ 10,00
• 50 docinhos (R$ 1,00/un) — R$ 50,00
*Total estimado:* R$ 180,00
```

**Regras de preço usadas:**
- O bolo custa o preço da massa × o peso.
- Frutas e Nutella somam o valor fixo. Se quiser cobrar por quilo, edite o item e marque **"Cobrar por quilo do bolo"**.
- Docinhos custam R$ 1,00 a unidade até 99, e R$ 0,85 a partir de 100 (o cento). Os dois preços podem ser mudados em Configurações.
