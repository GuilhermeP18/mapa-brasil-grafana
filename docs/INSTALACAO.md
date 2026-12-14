# Instalação

## Requisitos
- Grafana **13.4.0** (a única versão testada).
- Para a fonte "Grupo do Zabbix": Zabbix **7.0**, o plugin Zabbix (`alexanderzobnin-zabbix-app`) e um datasource
  configurado no Grafana. A fonte "Consulta do painel" não precisa do Zabbix.
- O plugin não é assinado: é preciso liberá-lo, e o Grafana Cloud não o aceita.

## Obter o pacote
No repositório: `npm run setup && npm run build` gera `plugin/local-mapabrasil-panel-<versão>.zip`.
O zip contém a pasta `local-mapabrasil-panel/`.

## Grafana instalado no sistema (Linux)

    sudo unzip local-mapabrasil-panel-*.zip -d /var/lib/grafana/plugins

Em `/etc/grafana/grafana.ini`, na seção `[plugins]` (se a linha já existir, acrescente separando por vírgula):

    [plugins]
    allow_loading_unsigned_plugins = local-mapabrasil-panel

Depois:

    sudo systemctl restart grafana-server

## Grafana em Docker Compose
Descompacte ao lado do `docker-compose.yml` e acrescente ao serviço do Grafana:

    environment:
      GF_PLUGINS_ALLOW_LOADING_UNSIGNED_PLUGINS: local-mapabrasil-panel
    volumes:
      - ./local-mapabrasil-panel:/var/lib/grafana/plugins/local-mapabrasil-panel:ro

Se a variável já existir, acrescente o ID separando por vírgula. Depois: `docker compose up -d`.

## Primeiro painel
No editor de um painel, escolha a visualização **Mapa do Brasil**.

- **Zabbix:** em "Fonte dos dados", escolha "Grupo do Zabbix" e informe o nome exato do grupo.
- **Outro datasource:** mantenha "Consulta do painel" e devolva, por exemplo,
  `SELECT uf, count(*) AS total FROM clientes GROUP BY uf`.

## Atualizar
Substitua a pasta `local-mapabrasil-panel/` pela nova, reinicie o Grafana e recarregue a página sem cache
(Ctrl+Shift+R).

## Se algo não funcionar
| Sintoma | O que conferir |
|---|---|
| A visualização não aparece | Liberação do plugin; procure `mapabrasil` no log do Grafana |
| "grupo não encontrado" | Nome exato e leitura do usuário do datasource no grupo |
| Todos os hosts cinza | Chave do ping diferente, ou intervalo de coleta maior que o limite de "sem dados" |
| Host em "Não aparecem no mapa" | Latitude e longitude no inventário, com ponto decimal |
| Botão de localização sem efeito | Só funciona em `https://` ou `localhost` |
