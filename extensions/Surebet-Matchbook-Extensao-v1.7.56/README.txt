SUREBET MATCHBOOK — EXTENSÃO v1.7.56

Produto isolado da Matchbook. Não lê nem grava configurações de outras
extensões, filtros ou aplicativos Android.

Esta versão usa o modelo funcional estável: service worker
clássico, cliente Mexchange comprovado, painel flutuante dentro da Matchbook e
execução no frame real da exchange. Não utiliza popup.

O painel mostra o saldo executável e o histórico das entradas, incluindo stake,
lucro e situação de cada back do lote. A operação usa por padrão fixo 100% da
banca pré-live e ROI líquido mínimo de 0,1%. A comissão é lida diretamente da
conta Matchbook autenticada, com 4,5% somente como fallback seguro. Esses
parâmetros não precisam ser editados nem salvos no painel.

A autenticação é validada pelo endpoint account/info dentro do frame oficial da
Matchbook. A extensão não extrai, grava, copia ou fabrica cookies de sessão.

O saldo usa os endpoints da MExchange e, quando eles não expõem a carteira,
lê o valor monetário visível no cabeçalho da Matchbook (por exemplo R$ 506,63).
O painel mantém somente o saldo, o seletor principal e as operações; a fonte da
leitura fica registrada internamente. Enquanto a aba estiver aberta, o cabeçalho
é relido a cada 2 segundos, inclusive durante
varreduras longas. Depois de cada entrada e no fim de cada ciclo, o saldo real é
lido novamente; reservas locais usadas para evitar gasto duplicado não são mais
exibidas como se fossem o saldo do cabeçalho.

Com a execução ligada e uma aba Matchbook aberta, a busca é contínua: assim que
termina a paginação e a hidratação de todos os jogos, o próximo ciclo começa.
O painel mostra "ESCANEANDO AGORA" durante a varredura. O tempo de cada ciclo
depende da quantidade de jogos/mercados; não é necessário clicar novamente.

Mercados:
- Match Odds
- Somente pré-live; os 20 minutos finais (inclusive a borda de 20:00) ficam bloqueados
- Jogos iniciados/ao vivo, inclusive no intervalo, são ignorados

Proteção de lote parcial:
- os vinte minutos finais continuam bloqueados para NOVAS surebets;
- nos quinze minutos finais, se uma entrada existente já tiver qualquer valor
  casado, a extensão força as pernas Back restantes na liquidez visível antes do
  início, mesmo que o lote passe a ter prejuízo;
- todas as pernas restantes são atualizadas juntas pelo PUT oficial da
  Matchbook, usando somente o valor `remaining` de cada oferta;
- a proteção conserva a stake restante já autorizada: não aumenta a aposta e
  nunca cria uma oferta substituta por POST;
- o prejuízo forçado só é aceito quando a projeção com todas as pernas restantes
  casadas melhora o pior resultado da exposição atual; se piorar, é bloqueado;
- lote parcial, resposta incerta ou liquidez incompleta continuam bloqueados até
  um novo GET da exchange confirmar o casamento; uma mutação de resposta incerta
  não é repetida automaticamente;
- o painel passa a mostrar o prejuízo projetado nesta atualização e depois o resultado
  confirmado pelas três ofertas.
- o extrato só recebe lucro/prejuízo realizado depois que o GET confirmar os três
  backs e cada lote usa um identificador próprio, sem misturar entradas repetidas.
- se o painel estiver indisponível, o relatório final fica numa fila local e é
  reenviado com o mesmo identificador, sem duplicar a operação.

Fluxo:
- pagina todos os jogos de futebol disponibilizados pela API, sem janela de data;
- reinicia a busca após cada ciclo completo enquanto uma aba Matchbook estiver aberta;
- após erro de rede ou sessão, tenta novamente em 5 segundos;
- usa alarme de 30 segundos como recuperação do service worker;
- revalida horário, status, odds e liquidez imediatamente antes da ordem;
- calcula as três stakes complementares do Match Odds;
- soma toda a liquidez disponível na mesma odd e usa a profundidade do book;
- envia uma única oferta por seleção no pior limite ainda lucrativo, consumindo
  automaticamente as cotações melhores até esse limite;
- reduz todas as stakes do lote na mesma proporção quando a profundidade total
  ainda for menor que a banca configurada;
- não exige R$ 500 de liquidez por cotação;
- mantém um único lote por evento/mercado enquanto aguarda confirmação, mesmo
  quando a odd muda;
- após 3 backs casados, aguarda uma atualização real do book para não reutilizar
  o mesmo retrato atrasado da liquidez;
- antes dos quinze minutos finais, uma odd que corre só é atualizada se o lote
  completo continuar com ROI líquido mínimo de 0,1%; dentro dos quinze minutos
  finais, uma exposição já casada ganha prioridade e é protegida mesmo com perda;
- quando a odd já torna o lote negativo antes dessa janela, o painel informa o
  prejuízo projetado e que está aguardando os quinze minutos finais;
- lotes parciais ou sem confirmação não expiram nem liberam entrada duplicada;
- não notifica candidatos: só entrada enviada e lote totalmente casado.

Instalação:
1. Abra chrome://extensions.
2. Ative o Modo do desenvolvedor.
3. Clique em "Carregar sem compactação" e selecione esta pasta.
4. Entre no painel Tips3x3 e abra a Exchange Matchbook em
   https://mexchange.matchbook.bet.br no mesmo navegador.
5. Recarregue a aba Matchbook após instalar. O painel operacional aparece
   dentro da página e os controles são aplicados automaticamente quando alterados.
6. Deixe uma aba Matchbook aberta para a busca contínua.
