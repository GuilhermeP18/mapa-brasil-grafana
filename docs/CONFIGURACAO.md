# Configuração do painel

## Fonte "Grupo do Zabbix"

Cada host precisa de:
- latitude e longitude no inventário (`location_lat`, `location_lon`), com ponto decimal (`-23.55`);
- o item `icmpping` (template "ICMP Ping"), para se saber se está fora do ar.

O usuário do datasource precisa ter leitura no grupo.

### Situação dos hosts (vale a primeira que se aplicar)

| Situação | Regra | Cor |
|---|---|---|
| Em manutenção | manutenção ativa no Zabbix; não conta como problema | roxo |
| Fora do ar | todos os itens de ping com dado recente em 0 (uma falha basta) | vermelho |
| Com problema | há problema ativo, de qualquer severidade | laranja |
| Sem dados | sem item de ping, ou sem leitura dentro do limite | cinza |
| Normal | ping respondendo e sem problemas | verde |

- O cartão "com problema" inclui os hosts fora do ar.
- A cor do estado conta os hosts em alerta: com problema mais sem dados.
- A UF vem da tag do host (padrão `uf`); sem a tag, do contorno que contém o ponto, com margem de 10 km.

### Opções

| Opção | Padrão | Descrição |
|---|---|---|
| Grupo de hosts | vazio | Nome exato; aceita variável do dashboard |
| Tag com a UF | `uf` | Tem prioridade sobre as coordenadas |
| UID do datasource Zabbix | vazio | Vazio usa o primeiro encontrado |
| Chave do item de ping | `icmpping` | Também aceita `icmpping[...]` |
| Ping sem dados após (min) | 5 | Aumente se o intervalo de coleta for maior |
| Avisar dados velhos após (min) | 5 | Sem atualização por esse tempo, o mapa esmaece |
| Ignorar problemas reconhecidos | não | |

## Fonte "Consulta do painel"

| Dado | Nomes reconhecidos |
|---|---|
| Estado | `uf`, `estado`, `state`, `sigla` (sigla, nome ou código IBGE) |
| Latitude | `lat`, `latitude`, `location_lat` |
| Longitude | `lon`, `lng`, `long`, `longitude`, `location_lon` |
| Nome do ponto | `nome`, `name`, `host`, `label`, `cidade`, `city` |
| Valor | o primeiro campo numérico que não seja os de cima |

Séries temporais com o rótulo `uf` também funcionam. A cor dos marcadores segue os *thresholds* do painel.

| Opção | Padrão | Descrição |
|---|---|---|
| Campo da UF, do valor, da latitude, da longitude, do nome | vazio | Para usar outros nomes de campo |
| Cálculo por estado | Soma | Soma, média, máximo, mínimo, último ou contagem. Sem número, use contagem |

## Aparência e interação (as duas fontes)

| Opção | Padrão |
|---|---|
| Cores | Verde → vermelho (também invertido, azul e verde) |
| Legenda e título da legenda | ligada |
| Lista lateral | ligada (some em painéis com menos de 560 px de largura) |
| Nomes dos estados | ligado |
| Botão de localização | ligado |
| Zoom com a roda sem Ctrl | desligado |
| Variável que recebe a UF clicada | vazio (use uma variável com "Include All") |
