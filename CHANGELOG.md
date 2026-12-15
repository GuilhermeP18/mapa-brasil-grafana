# Histórico de versões

## Não lançado

- O build do plugin gera o zip com Node.js e deixa de depender do Python, o que corrige o `npm run build` no Windows.
- Removidos do painel o botão de localização do usuário e a opção **Botão de localização**.
- Zoom pela roda do mouse agora é animado (suave) e centrado no cursor.
- A opção **Zoom com a roda sem Ctrl** passa a se chamar **Zoom com a roda do mouse** e vem ligada por padrão.
  Painéis já salvos mantêm o valor que tinham.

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
