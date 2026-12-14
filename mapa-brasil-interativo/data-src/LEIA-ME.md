# De onde vem o desenho dos estados

Esta pasta guarda o arquivo bruto com o contorno dos estados. Você só precisa dele se quiser **refazer o desenho do
mapa**, por exemplo com mais detalhes.

Ele não vem junto porque é grande (cerca de 5,6 MB). Para baixar o mesmo que usamos:

    curl -L -o data-src/br_states.geojson \
      https://raw.githubusercontent.com/giuliano-macedo/geodata-br-states/master/geojson/br_states.json

Se for usar outro arquivo, ele precisa ser um GeoJSON com os 27 estados (uma `FeatureCollection`), cada um
identificado pela sigla no campo `id`, com coordenadas em latitude e longitude (WGS84).

Depois de colocar o arquivo aqui, rode `npm run build:data` e `npm run build`.
