# Como configurar

O mapa pode receber informações de duas formas. Escolha a sua em **Fonte dos dados**.

## Usando o Zabbix

### O que cada equipamento precisa ter

**Um endereço no mapa.** Ou seja, latitude e longitude. No Zabbix: abra o cadastro do equipamento, vá na aba
**Inventory**, ative o inventário e preencha **Location latitude** e **Location longitude**.

Use ponto, e não vírgula: `-23.55` funciona, `-23,55` não.

Dica: para descobrir as coordenadas de um lugar, clique com o botão direito nele no Google Maps.

**Um teste de conexão.** É o item `icmpping`, que vem no modelo "ICMP Ping" do Zabbix. É com ele que o mapa sabe se o
equipamento está ligado e respondendo.

Além disso, o usuário que o Grafana usa no Zabbix precisa ter permissão de ver o grupo.

### O que as cores querem dizer

| Cor | Significa |
|---|---|
| **Verde** | Tudo normal: responde e não tem alerta |
| **Laranja** | Responde, mas há um alerta aberto (disco cheio, lentidão etc.) |
| **Vermelho** | Fora do ar: não respondeu ao teste de conexão |
| **Cinza** | Não dá para saber: não há teste de conexão, ou a última leitura é antiga |
| **Roxo** | Em manutenção programada, por isso não conta como problema |

Duas observações:

- **Basta uma falha** no teste de conexão para o equipamento ficar vermelho.
- O número "com problema", no alto, **já inclui** os que estão fora do ar.

Já a cor de cada **estado** depende de quantos equipamentos dele precisam de atenção (com problema ou sem
informação). Quanto mais, mais forte.

### De qual estado é cada equipamento?

O mapa descobre sozinho, pelas coordenadas. Só em lugares muito próximos da divisa ele pode errar. Se acontecer,
crie no equipamento uma etiqueta (*tag*) chamada `uf`, com a sigla do estado. Ela passa a valer.

### Ajustes disponíveis

- **Grupo de hosts:** o nome do grupo que você quer ver.
- **Tag com a UF:** o nome da etiqueta acima. O padrão é `uf`.
- **UID do datasource Zabbix:** pode deixar vazio. Só é útil se você tiver mais de um Zabbix.
- **Chave do item de ping:** o padrão é `icmpping`.
- **Ping sem dados após (min):** quanto tempo sem leitura até o equipamento ficar cinza. Começa em 5.
- **Avisar dados velhos após (min):** quanto tempo sem atualização até aparecer o aviso na tela. Começa em 5.
- **Ignorar problemas reconhecidos:** não conta os alertas que alguém já marcou como "estou vendo".

## Usando outra fonte de dados

Aqui quem manda é a sua consulta. O mapa procura as colunas pelo nome:

| Para informar | Pode chamar a coluna de |
|---|---|
| O estado | `uf`, `estado`, `state` ou `sigla` |
| A latitude | `lat` ou `latitude` |
| A longitude | `lon`, `lng` ou `longitude` |
| O nome do lugar | `nome`, `name`, `host`, `label` ou `cidade` |

Qualquer coluna com número é usada como valor. O estado pode vir como sigla (`SP`), por extenso (`São Paulo`) ou
pelo código do IBGE.

Se as suas colunas têm outros nomes, não precisa mudar a consulta: informe os nomes nos campos **Campo da UF**,
**Campo do valor** e assim por diante.

Quando houver várias linhas do mesmo estado, escolha em **Cálculo por estado** como juntá-las: somar, tirar a média,
pegar o maior, o menor, o último ou apenas contar. Se não houver nenhum número, use **Contagem**.

## Aparência

- **Cores:** verde para vermelho (o padrão), o contrário, tons de azul ou de verde.
- **Legenda** e **Título da legenda**.
- **Lista lateral:** some sozinha em painéis estreitos.
- **Nomes dos estados.**
- **Botão de localização.**
- **Zoom com a roda sem Ctrl:** desligado, você aproxima com **Ctrl + roda do mouse**, e a página continua rolando
  normalmente.

Na visão do país inteiro, com o Zabbix, o mapa marca só os equipamentos que precisam de atenção. Marque **todos os
hosts** para ver o restante.

## Filtrar o resto do dashboard ao clicar

Se o seu dashboard tem uma *variável* (aquele menu de filtro no topo), escreva o nome dela em **Variável que recebe a
UF clicada**. Assim, clicar em São Paulo filtra os outros painéis para São Paulo. A variável precisa permitir a opção
"Todos" (*Include All*).
