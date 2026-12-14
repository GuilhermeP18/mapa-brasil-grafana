# Exemplos

## Grafana descartável

`docker-compose.yml` sobe um Grafana 13.4.0 com o plugin e o plugin do Zabbix, acessível apenas em
`127.0.0.1:3000`. O plugin é montado diretamente de `plugin/dist/`, portanto execute `npm run build` na raiz antes.

```bash
cd exemplos
GF_ADMIN_PASSWORD=<senha> docker compose up -d
```

Acesse http://127.0.0.1:3000 com o usuário `admin` e a senha definida. Para encerrar:
`GF_ADMIN_PASSWORD=x docker compose down`.

## Dashboard de exemplo

`dashboard-zabbix.json` contém um painel do mapa configurado para a fonte Zabbix.

1. No Grafana, habilite o plugin do Zabbix e configure o datasource.
2. Importe o arquivo em **Dashboards → New → Import**.
3. Nas opções do painel, substitua `NOME DO SEU GRUPO` pelo nome do grupo de hosts.
