# Configuração

O painel tem duas fontes de dados, escolhidas na opção **Fonte dos dados**: **Consulta do painel** (padrão) e
**Grupo do Zabbix**.

## Grupo do Zabbix

### Requisitos dos hosts

- **Coordenadas:** latitude e longitude no inventário do host (campos *Location latitude* e *Location longitude*),
  com ponto decimal: `-23.55`, e não `-23,55`.
- **Item de ping:** o item `icmpping`, do template *ICMP Ping*. Sem ele, não é possível saber se o host está no ar.
- **Permissão:** o usuário do datasource precisa ter leitura no grupo.

Apenas hosts habilitados e itens monitorados são considerados.

### Situação de cada host

As regras são avaliadas nesta ordem; vale a primeira que se aplicar.

| Situação | Regra | Cor |
|---|---|---|
| Em manutenção | Manutenção ativa no Zabbix. Não conta como problema. | Roxo |
| Fora do ar | Todos os itens de ping com leitura recente têm último valor `0`. | Vermelho |
| Com problema | Há pelo menos um problema ativo, de qualquer severidade, que não esteja suprimido. | Laranja |
| Sem dados | Não há item de ping, ou nenhum teve leitura dentro do limite de **Ping sem dados após**. | Cinza |
| Normal | Ping respondendo e nenhum problema ativo. | Verde |

- Uma única leitura `0` basta para marcar o host como fora do ar. O Zabbix, por padrão, só alerta após três falhas
  consecutivas.
- O contador **com problema** inclui os hosts fora do ar.
- A intensidade da cor de cada estado é o número de **hosts em alerta**: com problema (incluindo fora do ar) mais
  sem dados.

### UF de cada host

A UF vem da tag configurada em **Tag com a UF** (padrão `uf`), quando existe. Sem a tag, é calculada pelo contorno do
estado que contém as coordenadas, com tolerância de 10 km para pontos no litoral. Como o contorno é simplificado,
hosts muito próximos de uma divisa podem ser atribuídos ao estado vizinho; nesses casos, use a tag.

### Opções

| Opção | Padrão | Descrição |
|---|---|---|
| Grupo de hosts | vazio | Nome exato do grupo. Aceita variável do dashboard. |
| Tag com a UF | `uf` | Tem prioridade sobre as coordenadas. |
| UID do datasource Zabbix | vazio | Se vazio, usa o primeiro datasource do Zabbix encontrado. |
| Chave do item de ping | `icmpping` | Também aceita variações com parâmetros, como `icmpping[...]`. |
| Ping sem dados após (min) | 5 | Idade máxima da última leitura de ping. Aumente se o intervalo de coleta for maior. |
| Avisar dados velhos após (min) | 5 | Tempo sem atualização até o painel exibir o aviso e esmaecer o mapa. |
| Ignorar problemas reconhecidos | desligado | Desconsidera problemas já reconhecidos (*acknowledged*). |

## Consulta do painel

O painel usa o resultado da consulta configurada no próprio painel, com qualquer datasource. Os campos são
identificados pelo nome, sem diferenciar maiúsculas e minúsculas:

| Dado | Nomes reconhecidos |
|---|---|
| UF | `uf`, `estado`, `state`, `sigla` |
| Latitude | `lat`, `latitude`, `location_lat` |
| Longitude | `lon`, `lng`, `long`, `longitude`, `location_lon` |
| Nome do ponto | `nome`, `name`, `host`, `label`, `cidade`, `city` |
| Valor | Primeiro campo numérico que não seja UF, latitude ou longitude |

- A UF pode vir como sigla (`SP`), código ISO (`BR-SP`), nome (`São Paulo`, com ou sem acento) ou código do IBGE
  (`35`).
- Linhas sem UF, mas com coordenadas, têm a UF calculada pelo contorno do estado.
- Séries temporais com o rótulo `uf` são aceitas; usa-se o último valor de cada série.
- A cor dos marcadores segue os *thresholds* do painel.

| Opção | Padrão | Descrição |
|---|---|---|
| Campo da UF, do valor, da latitude, da longitude e do nome | vazio | Nomes alternativos, quando a consulta não usa os nomes reconhecidos. |
| Cálculo por estado | Soma | Como agregar várias linhas da mesma UF: soma, média, máximo, mínimo, último ou contagem. Use contagem quando não houver campo numérico. |

## Mapa

| Opção | Padrão | Descrição |
|---|---|---|
| Cores | Verde → vermelho | Também: vermelho → verde, azul e verde. |
| Legenda | ligada | |
| Título da legenda | vazio | Se vazio, usa o nome do campo de valor ou "Hosts em alerta". |
| Lista lateral | ligada | Oculta automaticamente em painéis com menos de 560 px de largura. |
| Nomes dos estados | ligado | |
| Botão de localização | ligado | Exige `https://` ou `localhost`. |
| Zoom com a roda sem Ctrl | desligado | Desligado, o zoom pela roda exige **Ctrl**, e a rolagem da página não é capturada. |

Com a fonte Zabbix, a visão nacional mostra apenas os marcadores de hosts que exigem atenção. A caixa **todos os
hosts**, na lista lateral, exibe os demais. São desenhados no máximo 2.000 marcadores, com prioridade para os mais
graves.

## Interação

| Opção | Padrão | Descrição |
|---|---|---|
| Variável que recebe a UF clicada | vazio | Nome de uma variável do dashboard. Ao clicar em um estado, ela recebe a UF; ao voltar à visão nacional, recebe "All". A variável precisa ter **Include All** habilitado. |
