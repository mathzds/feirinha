# Incidentes

Postmortems de incidentes, reais ou simulados de propósito para testar o sistema. O formato é sem culpados: o foco é o que no sistema permitiu a falha e o que muda para ela não se repetir, não quem errou.

| #                                                            | Incidente                                             | Tipo     | Ações em aberto |
| ------------------------------------------------------------ | ----------------------------------------------------- | -------- | --------------- |
| [0001](0001-busca-desatualizada-apos-queda-do-opensearch.md) | Busca desatualizada depois de uma queda do OpenSearch | Simulado | 4               |

## Como escrever um

Copie a estrutura do 0001:

1. **Resumo e impacto:** o que a pessoa usando o sistema viu.
2. **Linha do tempo:** horários em UTC, do começo da falha até a confirmação da correção.
3. **Detecção:** como foi percebido e quanto tempo levou. Se dependeu de sorte, diga isso.
4. **Causa raiz e fatores que contribuíram.**
5. **Resolução.**
6. **O que funcionou e o que não funcionou.**
7. **Ações:** uma linha por ação, com tipo (detecção, mitigação, correção) e status.
