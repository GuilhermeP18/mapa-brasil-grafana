# data-src

Coloque aqui o GeoJSON de entrada de `npm run build:data` (por padrão `br_states.geojson`).

Fonte usada na versão publicada:

    curl -L -o data-src/br_states.geojson \
      https://raw.githubusercontent.com/giuliano-macedo/geodata-br-states/master/geojson/br_states.json

Requisitos do arquivo: FeatureCollection com 27 features cujo `id` seja a sigla da UF (AC, AL, …, TO),
geometrias Polygon/MultiPolygon em WGS84 (lon/lat). O arquivo não é incluído no pacote (≈ 5,6 MB).
