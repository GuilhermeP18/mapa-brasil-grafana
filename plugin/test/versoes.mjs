// Versões cobertas pelos testes de compatibilidade. O workflow Compatibilidade lê estas listas para montar a matriz:
// para incluir uma versão nova, basta acrescentá-la aqui.
//   node test/versoes.mjs zabbix|grafana   imprime a lista em JSON

/** Zabbix: cada minor do 4.2 ao 8.0 (as imagens "-latest" trazem o último patch). */
export const ZABBIX = ['4.2', '4.4', '5.0', '5.2', '5.4', '6.0', '6.2', '6.4', '7.0', '7.2', '7.4', '8.0'];

/** Grafana: último patch de cada minor, do 8.0 ao 13.4. */
export const GRAFANA = [
  '8.0.7', '8.1.8', '8.2.7', '8.3.11', '8.4.11', '8.5.27',
  '9.0.9', '9.1.8', '9.2.20', '9.3.16', '9.4.17', '9.5.21',
  '10.0.13', '10.1.10', '10.2.9', '10.3.12', '10.4.19',
  '11.0.11', '11.1.13', '11.2.10', '11.3.9', '11.4.8', '11.5.10', '11.6.16',
  '12.0.10', '12.1.10', '12.2.10', '12.3.11', '12.4.17',
  '13.0.15', '13.1.12', '13.2.8', '13.3.3', '13.4.0',
];

if (process.argv[1]?.endsWith('versoes.mjs')) {
  const lista = { zabbix: ZABBIX, grafana: GRAFANA }[process.argv[2]];
  if (!lista) throw new Error('uso: node test/versoes.mjs zabbix|grafana');
  console.log(JSON.stringify(lista));
}
