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