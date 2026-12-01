# Lavanderia Solidária

## Componentes de interface

Os componentes reutilizáveis ficam em `src/components/ui` e podem ser importados
pelo ponto de entrada:

```jsx
import { Alert, Button, ConfirmModal } from './components/ui';
```

- `Button`: botão com contraste alto, foco visível e área mínima de 44 px.
  Use `variant="primaria"`, `"secundaria"`, `"contorno"` ou `"perigo"`.
- `Alert`: mensagens `info`, `success`, `warning` ou `danger`, com anúncio
  apropriado para leitores de tela.
- `ConfirmModal`: diálogo com título, descrição e ações explícitas de confirmar
  e cancelar; recebe `show`, `onConfirm` e `onCancel`.

A tipografia global usa tamanho base de 16 px e espaçamento confortável entre
linhas. As cores e o foco dos componentes seguem os tokens definidos em
`src/styles/theme.css`.

## API local

Para iniciar a aplicação e a API local que alimenta o painel, execute:

```bash
npm run start
```

O comando inicia o front-end em `http://localhost:3000` e a API em
`http://localhost:5000`. O exemplo de `.env` já aponta `VITE_API_URL` para a
API local.

Se preferir iniciar apenas o front-end, use `npm run start:frontend` e execute
a API separadamente em outro terminal:

```bash
npm run json-server
```

Não execute `npm run json-server` enquanto `npm run start` já estiver rodando:
os dois comandos iniciam a API na mesma porta. Se ela já estiver ativa, uma
segunda inicialização será reconhecida sem derrubar o processo existente.

A API de login responde com o token e o perfil do
usuário; o cadastro grava os campos do beneficiário, gera `id`, `ativo` e
`data_registro`, e armazena a senha como hash `scrypt` em `senha_hash`.
Senhas legadas em texto são convertidas para hash após um login válido; valores
de exemplo não autenticam e precisam ser substituídos por senhas reais.

O formulário público de voluntariado envia inscrições para
`POST /inscricoes-voluntarios`. As inscrições são gravadas com status `PENDENTE`
na coleção `inscricoes_voluntarios` do banco local, sem criar uma conta de acesso.

Esta API e as sessões em memória são apenas para desenvolvimento local. Para
produção, use um backend e banco de dados próprios, com controles de acesso
adequados.