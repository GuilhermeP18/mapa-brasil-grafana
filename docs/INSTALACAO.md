# Instalação

## Requisitos

- Grafana 8.0 ou superior, com acesso administrativo ao servidor. Testado até o 13.4.
- Para a fonte **Grupo do Zabbix**: Zabbix 4.2 ou superior (testado até o 8.0), o plugin Zabbix para Grafana
  (`alexanderzobnin-zabbix-app`) em uma versão que suporte o seu Zabbix e um datasource do Zabbix configurado. Com
  Zabbix 6.4 a 7.0, é preciso Grafana 9 ou superior; com Zabbix 7.2 ou superior, Grafana 9.3 ou superior (veja a
  tabela de [compatibilidade](../README.md#compatibilidade)). A fonte
  **Consulta do painel** não depende do Zabbix.
- O plugin não é assinado. É preciso liberá-lo explicitamente, e o Grafana Cloud não o aceita.

## Pacote

O pacote `local-mapabrasil-panel-<versão>.zip` contém a pasta `local-mapabrasil-panel/`. Para obtê-lo:

- **Build local:** na raiz do repositório, execute `npm run setup` e `npm run build`. O arquivo é gerado em `plugin/`.
- **GitHub Actions:** abra a execução mais recente na aba **Actions** e baixe o artefato `local-mapabrasil-panel`. O
  GitHub entrega o artefato compactado; extraia-o uma vez para obter o zip do plugin.

## Grafana instalado no Linux

1. Extraia o pacote no diretório de plugins:

   ```bash
   sudo unzip local-mapabrasil-panel-*.zip -d /var/lib/grafana/plugins
   ```

2. Libere o plugin em `/etc/grafana/grafana.ini`, na seção `[plugins]`. Se a chave já existir, acrescente o ID
   separado por vírgula.

   ```ini
   [plugins]
   allow_loading_unsigned_plugins = local-mapabrasil-panel
   ```

3. Reinicie o serviço:

   ```bash
   sudo systemctl restart grafana-server
   ```

## Grafana em Docker Compose

Extraia o pacote no diretório do `docker-compose.yml` e adicione ao serviço do Grafana:

```yaml
environment:
  GF_PLUGINS_ALLOW_LOADING_UNSIGNED_PLUGINS: local-mapabrasil-panel
volumes:
  - ./local-mapabrasil-panel:/var/lib/grafana/plugins/local-mapabrasil-panel:ro
```

Se a variável já existir, acrescente o ID separado por vírgula. Aplique com `docker compose up -d`.

## Primeiro painel

1. Crie ou edite um painel e selecione a visualização **Mapa do Brasil**.
2. Em **Fonte dos dados**, escolha:
   - **Grupo do Zabbix:** informe o nome exato do grupo de hosts.
   - **Consulta do painel:** escreva uma consulta que retorne a UF e um valor, por exemplo
     `SELECT uf, count(*) AS total FROM clientes GROUP BY uf`.
3. Salve o dashboard.

As opções do painel e as regras de cor estão descritas em [Configuração](CONFIGURACAO.md).

## Atualização

Substitua a pasta `local-mapabrasil-panel/` pela da nova versão, reinicie o Grafana e recarregue a página sem cache
(**Ctrl+Shift+R**).

## Solução de problemas

| Sintoma | Causa provável |
|---|---|
| **Mapa do Brasil** não aparece entre as visualizações | Plugin não liberado ou Grafana não reiniciado. Procure `mapabrasil` no log do Grafana. |
| Erro "grupo não encontrado" | Nome do grupo diferente do cadastrado, ou o usuário do datasource não tem leitura no grupo. |
| Todos os hosts em cinza | Hosts sem o item de ping, chave do item diferente da configurada, ou intervalo de coleta maior que **Ping sem dados após**. |
| Host na lista **Não aparecem no mapa** | Latitude e longitude ausentes, inválidas ou fora do Brasil. O motivo aparece na lista. |