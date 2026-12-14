# Histórico de versões

## 1.1.1 (2026-12-14)
- Correção: o cache do datasource do Zabbix (`cacheTTL`) entregava hosts e ping antigos, e depois de 5 minutos os
  hosts apareciam como "sem dados". Não use a 1.1.0.

## 1.1.0 (2026-12-14)
- "Fora do ar" passa a vir do item `icmpping`, e não da severidade do problema.
- Hosts em manutenção e sem dados são mostrados à parte.
- Aviso de erro e de dados velhos; idade do ping medida pela hora do servidor.
- Lista dos hosts que não aparecem no mapa, com o motivo.
- Problemas suprimidos deixam de contar; opção para ignorar os reconhecidos.

## 1.0.0 (2026-12-14)
- Primeira versão: fontes "Consulta do painel" e "Grupo do Zabbix".
