# Instalação

Instalar um plugin é, basicamente, três coisas: copiar uma pasta para o lugar certo, avisar o Grafana que você confia
nela e reiniciar.

## Antes de começar

- Um Grafana que você possa administrar. Testamos na versão **13.4.0**.
- Acesso ao computador ou servidor onde ele está instalado.
- Só se for usar com o Zabbix: Zabbix **7.0**, o plugin do Zabbix já instalado no Grafana e a conexão entre os dois
  configurada (no Grafana, isso se chama *datasource*).

## O pacote

É um arquivo com nome parecido com `local-mapabrasil-panel-1.1.1.zip`. Dentro dele há uma pasta chamada
`local-mapabrasil-panel`.

Se você ainda não tem o arquivo, há dois jeitos de conseguir:

- **Montar você mesmo:** na pasta do projeto, rode `npm run setup` e depois `npm run build`. O arquivo aparece em
  `plugin/`.
- **Baixar pronto do GitHub:** entre na aba **Actions**, abra a execução mais recente e baixe o item em **Artifacts**.
  Ele vem como um zip com o zip de verdade dentro, então descompacte uma vez antes de continuar.

## Se o Grafana está instalado direto no Linux

**1. Descompacte na pasta de plugins:**

    sudo unzip local-mapabrasil-panel-*.zip -d /var/lib/grafana/plugins

**2. Autorize o plugin.** Abra o arquivo `/etc/grafana/grafana.ini`, procure a parte que começa com `[plugins]` e
deixe assim:

    [plugins]
    allow_loading_unsigned_plugins = local-mapabrasil-panel

Se essa linha já existir com outro nome, não apague: coloque uma vírgula e acrescente o nosso no final.

**3. Reinicie o Grafana:**

    sudo systemctl restart grafana-server

## Se o Grafana roda em Docker

Descompacte o pacote na mesma pasta do seu `docker-compose.yml`. Depois, dentro do serviço do Grafana, acrescente:

    environment:
      GF_PLUGINS_ALLOW_LOADING_UNSIGNED_PLUGINS: local-mapabrasil-panel
    volumes:
      - ./local-mapabrasil-panel:/var/lib/grafana/plugins/local-mapabrasil-panel:ro

E suba de novo com `docker compose up -d`.

## Seu primeiro mapa

1. Abra um dashboard e crie um painel (ou edite um que já exista).
2. No canto superior direito, clique para trocar o tipo de visualização e escolha **Mapa do Brasil**.
3. Diga de onde vêm os dados, em **Fonte dos dados**:
   - **Grupo do Zabbix:** escreva o nome do grupo exatamente como está no Zabbix.
   - **Consulta do painel:** para outros bancos de dados. Por exemplo:
     `SELECT uf, count(*) AS total FROM clientes GROUP BY uf`
4. Salve.

Se o mapa apareceu colorido, está pronto. Para os detalhes, veja [como configurar](CONFIGURACAO.md).

## Atualizando para uma versão nova

Troque a pasta antiga pela nova, reinicie o Grafana e, no navegador, aperte **Ctrl + Shift + R**. Isso obriga a
página a buscar os arquivos novos.

## Deu errado?

**"Mapa do Brasil" não aparece na lista.** Provavelmente o plugin não foi autorizado, ou o Grafana não foi
reiniciado. O registro de mensagens (*log*) do Grafana costuma dizer o motivo: procure por `mapabrasil`.

**Aparece "grupo não encontrado".** Confira se o nome está idêntico, com as mesmas maiúsculas e espaços. Confira
também se o usuário que o Grafana usa para entrar no Zabbix tem permissão de ver esse grupo.

**Está tudo cinza.** Cinza significa "não sei como está". Em geral falta o teste de conexão (*ping*) nos
equipamentos, ou ele roda com intervalo maior que 5 minutos.

**Um equipamento não aparece no mapa.** Olhe o item **Não aparecem no mapa**, no topo da lista ao lado. Ele diz o
motivo de cada um.

**O botão de localização não faz nada.** Os navegadores só liberam a localização em endereços que começam com
`https://` ou em `localhost`.
