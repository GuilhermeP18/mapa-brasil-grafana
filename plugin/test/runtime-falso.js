export const getBackendSrv = () => ({ post: (url, corpo) => globalThis.zabbixFalso(url, corpo) });
export const getDataSourceSrv = () => ({ getList: () => [{ type: 'alexanderzobnin-zabbix-datasource', uid: 'zabbix', id: 7 }] });
