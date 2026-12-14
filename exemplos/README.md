# Exemplos

Aqui há duas coisas para você experimentar sem medo.

## Um Grafana só para testes

Serve para ver o mapa sem mexer no Grafana que você já usa. Precisa do Docker. Antes, monte o pacote na pasta
principal do projeto (`npm run setup` e `npm run build`). Depois, dentro da pasta `exemplos`:

```bash
GF_ADMIN_PASSWORD=escolha-uma-senha docker compose up -d
```

Abra http://127.0.0.1:3000 e entre com o usuário `admin` e a senha que você escolheu. Ele só pode ser acessado do
próprio computador.

Para desligar: `GF_ADMIN_PASSWORD=x docker compose down`.

## Um dashboard pronto

O arquivo `dashboard-zabbix.json` é uma tela já montada com o mapa.

1. No Grafana, ative o plugin do Zabbix e configure a conexão com o seu Zabbix.
2. Vá em **Dashboards → New → Import** e envie o arquivo.
3. Edite o painel e troque **NOME DO SEU GRUPO** pelo nome do seu grupo.
