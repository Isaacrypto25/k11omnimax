# K11 OMNI VOICE — GUIA DE INTEGRAÇÃO

## 1. Copiar arquivo
Mova `k11-voice-assistant.js` para a mesma pasta do `dashboard.html`.

## 2. Adicionar script no dashboard.html
No `dashboard.html`, adicione o script APÓS `k11-modal-regional.js` (última linha de scripts):

```html
<script src="k11-modal-regional.js"></script>
<script src="k11-voice-assistant.js"></script>   <!-- ← ADICIONAR -->
```

## 3. Pronto!
O botão VOICE aparece automaticamente na nav bar (entre COLETA e DUELO).

---

## Comandos de Voz Suportados

| Fala                          | Resposta K11                                        |
|-------------------------------|-----------------------------------------------------|
| "SKU 8902342"                 | Posição, movimentos, status e agendamento do produto|
| "Rupturas"                    | Lista dos SKUs em ruptura                           |
| "Fila de coleta"              | Itens na fila de picking                            |
| "Recebimento"                 | Agendamentos de fornecedores                        |
| "Duelo"                       | Benchmarking de PDVs                                |
| "Ações prioritárias"          | Alertas críticos ativos                             |
| "Estoque"                     | Visão geral do inventário                           |
| "Ajuda"                       | Lista de comandos                                   |

## Atalho de Teclado
- **Ctrl + Shift + V** — Abre/fecha o painel Voice

## Navegadores Suportados
- Chrome / Edge (melhor suporte)
- Safari iOS (suporte parcial)
- Firefox (sem SpeechRecognition — usa só texto)
