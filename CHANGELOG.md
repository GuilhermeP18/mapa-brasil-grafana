# Novidades de cada versão

## 1.1.1 (14/12/2026)
- **Correção importante:** depois de alguns minutos, o mapa passava a mostrar equipamentos como "sem informação",
  porque recebia dados antigos guardados pelo Grafana. **Não use a versão 1.1.0.**

## 1.1.0 (14/12/2026)
- "Fora do ar" agora significa mesmo que o equipamento não respondeu ao teste de conexão. Antes, um disco cheio
  podia contar como fora do ar.
- Equipamentos em manutenção ou sem informação passaram a ter cores próprias.
- O mapa avisa quando não consegue buscar os dados ou quando eles estão velhos.
- Lista dos equipamentos que não puderam ser colocados no mapa, com o motivo.
- Novo ajuste para não contar os alertas que alguém já reconheceu.

## 1.0.0 (14/12/2026)
- Primeira versão, funcionando com o Zabbix ou com outras fontes de dados.
