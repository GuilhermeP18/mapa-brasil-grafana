# Uso em produção

O plugin foi validado apenas com hosts fictícios. Antes de usá-lo em produção, confira o comportamento com o seu
ambiente.

## Validação

- [ ] Todos os hosts têm o item de ping. Hosts sem ele aparecem como sem dados.
- [ ] Um host real desligado aparece em vermelho.
- [ ] Um host com manutenção criada no Zabbix aparece em roxo.
- [ ] A lista **Não aparecem no mapa** está vazia ou contém apenas hosts esperados.
- [ ] Com o dashboard aberto e em atualização automática por 10 minutos, nenhum host fica cinza sem motivo.

## Riscos operacionais

**Falsos positivos.** Uma única falha de ping marca o host como fora do ar, enquanto a trigger padrão do Zabbix espera
três. Em redes instáveis, o mapa oscilará mais que os alertas do Zabbix.

**Atualizações do Grafana.** Fixe a versão do Grafana. Por não ser assinado nem testado em outras versões, o plugin
pode deixar de funcionar após uma atualização.

**Atualização automática.** Configure o *refresh* do dashboard. Sem ele, os dados envelhecem e o painel exibe o aviso
de dados desatualizados.

**Permissões.** Quem pode consultar o datasource do Zabbix no Grafana tem acesso, pelo proxy, a tudo o que a
credencial do datasource alcança. Isso é uma característica do datasource, independente deste plugin. Use um usuário
somente leitura, restrito aos grupos necessários.

## Limites

- Um grupo de hosts por painel, informado pelo nome exato.
- Até 6 requisições por atualização, por usuário com o dashboard aberto, sem cache. Avalie a carga sobre o Zabbix com
  muitos usuários simultâneos.
- No máximo 2.000 marcadores por painel; a lista lateral não é paginada.
- O contorno dos estados é simplificado e serve para visualização, não para fins cadastrais ou oficiais. A fonte
  primária da geometria não é declarada; para uso institucional, regenere-a a partir da malha do IBGE (veja o
  [README da biblioteca](../mapa-brasil-interativo/README.md#precisão-da-geometria)).

## Cobertura dos testes

Os testes automatizados cobrem Grafana 10.0 a 13.4 e Zabbix 4.2 a 8.0, com 30 hosts fictícios, no Chrome
(veja a seção Compatibilidade do [README](../README.md#compatibilidade)).

Não testado: hosts reais, manutenção criada pelo Zabbix, volumes acima de 120 hosts, uso simultâneo por muitos
usuários e dispositivos móveis.
