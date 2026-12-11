# Bubblewrap — Extracted from Upstream README

## Objetivo
Entender o bubblewrap como sandbox de containers não-root para usuários não privilegiados no Linux.

## Conceitos-chave
- Ferramenta de container para sandbox de aplicações desktop
- Usa user namespaces do kernel Linux (não requer root)
- Usado internamente pelo Flatpak para sandboxing de apps
- Não é um container completo (sem daemon) — é um sandbox leves
- Removido modo setuid (historical) — user namespaces são o padrão moderno

## Como funciona
1. Usa `unshare()` para criar user namespace isolado
2. Usa `PR_SET_NO_NEW_PRIVS` para prevenir escalation para root
3. Monta sistema de arquivos com bind mounts e chroot-like restrictions
4. Configuração via argumentos de linha de comando (não tem política de segurança embutida)
5. O programa que invoca o bubblewrap define o modelo de segurança (Flatpak, libadwaita apps)
6. Compartilhado entre: Flatpak, rpm-ostree, bwrap-oci, e possivelmente Kubernetes/OpenShift

## Ideias reutilizáveis para MakaiCode
- O modelo de sandbox leve via user namespaces é relevante para containerização do MakaiTime runtime
- PR_SET_NO_NEW_PRIVS como técnica de segurança para runtime sandboxes
- Argument-based sandbox configuração (sem política fixa) permite flexibilidade no MakaiCode runtime
- Flatpak's use of bubblewrap é um padrão de sandbox desktop que pode inspirar MakaiCode desktop integration

## O que NÃO se aplica
- bubblewrap não é Docker/Docker-compose — é sandbox, não orquestração de containers
- Não tem build-in security policy — quem define é o processo que o invoca
- Não suporta multi-container networking (é sandbox de processo único, não uma plataforma de containers)
