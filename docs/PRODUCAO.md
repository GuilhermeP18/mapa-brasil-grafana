# Antes de usar para valer

O mapa foi testado com **equipamentos de mentira**. Antes de confiar nele no dia a dia, vale gastar uma hora
conferindo com os de verdade.

## Faça estes testes

- [ ] Desligue um equipamento e veja se ele fica vermelho.
- [ ] Coloque outro em manutenção no Zabbix e veja se ele fica roxo.
- [ ] Olhe a lista **Não aparecem no mapa** e complete as coordenadas que faltarem.
- [ ] Confira se todos têm o teste de conexão. Os que não têm ficam cinza.
- [ ] Deixe a tela aberta por uns 10 minutos, atualizando sozinha, e veja se nada fica cinza sem motivo.

## Pense nisto

**Alarme falso.** Uma única falha no teste de conexão já deixa o equipamento vermelho. O Zabbix, por padrão, espera
três falhas antes de avisar. Se a sua rede costuma oscilar, o mapa vai piscar mais que o Zabbix.

**Atualizações do Grafana.** Fixe a versão que você instalou. Uma atualização automática pode fazer o plugin parar de
funcionar.

**Atualização da tela.** Ative a atualização automática do dashboard. Sem ela, o mapa mostra uma foto antiga, com um
aviso.

**Quem pode ver o quê.** Quem tem acesso à conexão com o Zabbix dentro do Grafana consegue ver tudo o que o usuário
dessa conexão vê. Isso é do próprio Grafana com o Zabbix, não do mapa. Crie um usuário que só possa ler, e só os
grupos necessários.

## Até onde ele vai

- Cada mapa mostra **um grupo** do Zabbix.
- Desenha no máximo 2.000 pontos. Testamos com 120.
- Cada pessoa com a tela aberta gera algumas consultas ao Zabbix a cada atualização. Com muita gente olhando, fique de
  olho no desempenho.
- O contorno dos estados é simplificado. Serve para visualizar, não para documentos oficiais. Se precisar de precisão
  oficial, a biblioteca explica como refazer o desenho com o mapa do IBGE.

## O que ainda não testamos

Equipamentos reais, manutenção criada no próprio Zabbix, grande quantidade de pontos, várias pessoas ao mesmo tempo,
celular e outras versões do Grafana e do Zabbix.
