# Geometria de origem

Diretório do GeoJSON bruto usado para gerar `src/data/states.ts`. Só é necessário para regenerar a geometria dos
estados. O arquivo não é versionado por causa do tamanho (cerca de 5,6 MB).

Para obter o mesmo arquivo usado no build atual:

```bash
curl -L -o data-src/br_states.geojson \
  https://raw.githubusercontent.com/giuliano-macedo/geodata-br-states/master/geojson/br_states.json
```

Outra fonte, como a malha do IBGE, deve ser uma `FeatureCollection` GeoJSON com os 27 estados, coordenadas em WGS84 e
a sigla da UF no campo `id` de cada feature.

Em seguida, execute `npm run build:data` e `npm run build`.
