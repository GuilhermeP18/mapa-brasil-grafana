# Antes de usar em produção

## Conferir com os seus hosts
- [ ] Todos têm o item `icmpping`; sem ele aparecem como "sem dados".
- [ ] Desligar um host real e conferir que fica vermelho.
- [ ] Criar uma manutenção no Zabbix e conferir que fica roxo.
- [ ] Uma única falha de ping marca o host como fora do ar (a trigger padrão do Zabbix espera três). Decidir se serve.
- [ ] Latitude e longitude preenchidas; conferir a lista "Não aparecem no mapa".

## Operação
- [ ] Fixar a versão do Grafana (nada de `latest`).
- [ ] Decidir sobre a assinatura do plugin: ele é carregado como não assinado.
- [ ] Dar atualização automática ao dashboard.

## Segurança
Quem pode consultar o datasource do Zabbix no Grafana alcança, por esse proxy, o que o **token** alcança. Isso vem do
datasource, com ou sem este plugin. Use um usuário somente leitura, restrito aos grupos necessários.

## Limites
- Um grupo de hosts por painel, pelo nome exato.
- Até 6 chamadas por atualização e por pessoa com o dashboard aberto, sem cache.
- No máximo 2000 marcadores; a lista não é paginada.
- O contorno dos estados é simplificado: um ponto perto da divisa pode cair no vizinho. A geometria vem de um
  repositório que não declara a fonte primária; para uso institucional, regenere com a malha do IBGE
  (veja o README da biblioteca).

## O que foi testado
Grafana 13.4.0 e Zabbix 7.0 com 120 hosts fictícios, em Chromium. **Não testado:** hosts reais, manutenção criada no
Zabbix, volumes maiores, muitos usuários ao mesmo tempo, celular e outras versões.
