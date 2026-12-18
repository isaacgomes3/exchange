# Ticklay Surebet Slip

Extensão Chrome (Manifest V3) que replica o fluxo do **SureBetSlip** para a exchange **Ticklay**: captura cliques em cotações back/lay, calcula distribuição de stake para surebet e preenche os campos de valor no boletim — **sem enviar apostas** nem chamar APIs de oferta.

## Instalação (modo desenvolvedor)

1. Abra `chrome://extensions`.
2. Ative **Modo do desenvolvedor** (canto superior direito).
3. Clique em **Carregar sem compactação**.
4. Selecione a pasta `extension/ticklay-surebet` deste repositório.

## Uso

1. Acesse [ticklay.com](https://ticklay.com/?data=hoje) (grade da exchange).
2. Clique no ícone da extensão e deixe **Painel ativo** marcado.
3. O painel **varre a grade visível** e destaca jogos em que as três odds **back** (1/X/2) somam menos de 100% de probabilidade implícita (`1/o₁+1/o₂+1/o₃ < 1`). Isso é leitura do DOM — não aposta nem chama API.
4. Clique nas cotações **A favor** (back) ou **Contra** (lay) para montar até **3 pernas** manualmente e calcular stakes.
5. Ajuste o **total a distribuir** no painel flutuante.
6. Adicione cada seleção ao boletim Ticklay (clique na mesma cotação, se ainda não estiver no slip).
7. Use **Enviar ao boletim** para preencher os stakes sugeridos nos inputs `.slip-stake`.

## Limitações

- Não há automação de envio de apostas, login ou credenciais.
- O arquivo `ticklay.slip` no `localStorage` **não é alterado**; a extensão só lê para validar e preenche inputs visíveis no DOM.
- Cálculo com pernas **LAY** exibe aviso de responsabilidade; revise sempre antes de confirmar no boletim.

## Estrutura

| Arquivo        | Função                          |
| -------------- | ------------------------------- |
| `manifest.json`| MV3, permissões Ticklay         |
| `content.js`   | Captura, painel, matemática     |
| `panel.css`    | Estilo do painel                |
| `popup.html/js`| Liga/desliga painel             |
| `icons/`       | Ícones da extensão              |

## Privacidade

Dados ficam apenas no navegador (`chrome.storage.local` para o interruptor on/off). Nenhum envio a servidores externos.