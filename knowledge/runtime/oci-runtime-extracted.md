# OCI Runtime Specification — Extracted from Upstream README

## Objetivo
Entender a especificação de runtime de containers OCI como padrão aberto para Linux containers.

## Conceitos-chave
- Especificação aberta para runtime de containers Linux
- Define como configurar namespaces, cgroups, mounts, processos
- Implementações: runc (Go), crun (C, mais rápido)
- Usado por Podman, Docker, CRI-O, kubernetes, Flatpak (via bwrap)
- Container = um bundle de filesystem + configuração OCI

## Como funciona
1. Um OCI bundle é um diretório com `config.json` (spec) e `rootfs/` (filesystem)
2. `config.json` define: process args, namespaces, cgroups, mounts, capabilities
3. O runtime (runc/crun) lê o bundle e executa o processo em sandbox
4. Namespaces isolam: PID, mount, network, UTS, IPC, user
5. Cgroups limitam: CPU, memory, I/O, PIDs
6. Seccomp/BPF filtra syscalls permitidas
7. Após criação, o processo executa dentro do ambiente isolado

## Ideias reutilizáveis para MakaiCode
- O modelo OCI de bundle + runtime é similar ao modelo Steam Runtime (runtime + content)
- Namespaces e cgroups são o que isola o Steam Runtime container do host
- crun (C implementation) é relevante para MakaiCode porque MakaiCode é C/C++ e pode consumir uma lib C diretamente
- Seccomp filtering é pattern security relevante para MakaiCode runtime

## O que NÃO se aplica
- OCI spec não é sobre jogos ou apps desktop — é sobre containers genéricos
- runc não é usado diretamente pelo Steam Runtime (o Steam Runtime usa seu próprio container implementation)
- OCI spec é uma especificação, não uma implementação (runc/crun são as implementações)
