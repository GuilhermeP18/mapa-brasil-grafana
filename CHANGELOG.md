# Histórico de versões

## Não lançado

- O build do plugin gera o zip com Node.js e deixa de depender do Python, o que corrige o `npm run build` no Windows.
- Removidos do painel o botão de localização do usuário e a opção **Botão de localização**.
- Zoom pela roda do mouse agora é animado (suave) e centrado no cursor.
- A opção **Zoom com a roda sem Ctrl** passa a se chamar **Zoom com a roda do mouse** e vem ligada por padrão.
  Painéis já salvos mantêm o valor que tinham.
- Compatibilidade declarada e testada: Grafana 8.0 a 13.4 (todas as minors) e Zabbix 4.2 a 8.0. O workflow
  **Compatibilidade** testa cada versão em contêineres, a cada mudança no código e uma vez por mês.
- Grafana 8 e 9: a fonte **Consulta do painel** lê os campos no formato desses Grafanas (antes, o painel ficava vazio),
  e o modo Zabbix usa a rota do datasource por id quando a rota por uid não existe (Grafana 8).
- Quando o plugin do Zabbix instalado é antigo demais para o Zabbix (Grafana 8 com Zabbix 6.4+, Grafana 9.0 a 9.2
  com Zabbix 7.2+), o aviso do painel explica a causa.
- Hosts sem o campo `tags` na resposta do Zabbix não interrompem mais o painel; a UF vem das coordenadas.

## 1.1.1 (14/12/2026)

- **Correção:** após alguns minutos, hosts passavam a aparecer como sem dados porque o datasource do Zabbix devolvia
  respostas em cache. **Não use a versão 1.1.0.**

## 1.1.0 (14/12/2026)

- "Fora do ar" passa a ser determinado pelo item de ping, e não pela severidade dos problemas.
- Cores próprias para hosts em manutenção e sem dados.
- Aviso na tela quando a consulta falha ou os dados estão desatualizados.
- A idade da leitura de ping passa a ser medida pela hora do servidor do Grafana.
- Lista dos hosts que não aparecem no mapa, com o motivo.
- Problemas suprimidos deixam de ser contados; nova opção para ignorar os reconhecidos.

## 1.0.0 (14/12/2026)

- Primeira versão, com suporte ao Zabbix e a outros datasources.
