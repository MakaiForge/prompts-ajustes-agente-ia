# RUNTIME LINKS — Steam Runtime Ecosystem

## Repos Clonados Localmente

| Repo | Local Path |
|---|---|
| ValveSoftware/steam-runtime | `steam-runtime/` (~205 lines README) |
| ValveSoftware/Proton | `proton/` (~349 lines README) |
| containers/bubblewrap | `bubblewrap/` (~246 lines README) |
| doitsujin/dxvk | `dxvk/` (~184 lines README) |
| HansKristian-Work/vkd3d-proton | `vkd3d/` (~505 lines README) |
| Open-Wine-Components/umu-launcher | `umu-launcher/` (~427 lines README) |
| Flatpak/flatpak | `flatpak/` |
| opencontainers/runtime-spec | `oci-runtime/` |

## Repos Locais (já no disco)

| Repo | Local Path | Description |
|---|---|---|
| MakaiTime Runtime | `$HOME/Desktop/MakaiTime/` | Runtime standalone que replica estrutura da Steam Runtime |
| SteamLinuxRuntime_4 | `$HOME/Desktop/SteamLinuxRuntime_4/` | Steam Runtime 4.0 real instalada no disco |
| Amethyst Mod Manager | `$HOME/Desktop/Amethyst-Mod-Manager-1.3.12/` | Gerenciador de mods Linux com suporte a Proton |
| MakaiCode Forge | `$HOME/Documentos/z_makai/Makai_forge/` | Launcher com integração Proton |

## Links Upstream

### Steam Runtime
- [ValveSoftware/steam-runtime](https://github.com/ValveSoftware/steam-runtime)
- [Pressure Vessel](https://github.com/ValveSoftware/steam-runtime/tree/master/pressure-vessel)
- [Steam Runtime Tools](https://gitlab.freedesktop.org/steamrt/steam-runtime-tools)
- [Steam Runtime 4 SDK](https://gitlab.steamos.cloud/steamrt/steamrt4/sdk)
- [Steam Runtime Known Issues](https://github.com/ValveSoftware/steam-runtime/blob/master/doc/steamlinuxruntime-known-issues.md)
- [Container Runtime Docs](https://gitlab.steamos.cloud/steamrt/steam-runtime-tools/-/blob/main/docs/container-runtime.md)
- [LD_LIBRARY_PATH Runtime Docs](https://gitlab.steamos.cloud/steamrt/steam-runtime-tools/-/blob/main/docs/ld-library-path-runtime.md)

### Proton & Wine
- [ValveSoftware/Proton](https://github.com/ValveSoftware/Proton)
- [Proton 11.0 README](https://github.com/ValveSoftware/Proton/blob/proton_11.0/README.md)
- [Wine upstream](https://gitlab.winehq.org/wine/wine)
- [ProtonDB](https://www.protondb.com/)

### D3D → Vulkan Translation
- [DXVK](https://github.com/doitsujin/dxvk) — D3D9/10/11 → Vulkan
- [VKD3D-Proton](https://github.com/HansKristian-Work/vkd3d-proton) — D3D12 → Vulkan
- [FAudio](https://github.com/FNA-XNA/FAudio) — XAudio2 → Linux
- [DXVK-NVAPI](https://github.com/jp7677/dxvk-nvapi) — NVAPI support

### Community Forks
- [GE-Proton](https://github.com/GloriousEggroll/proton-ge-custom)
- [Proton-CachyOS](https://github.com/CachyOS/proton-cachyos)
- [Wine-GE](https://github.com/GloriousEggroll/wine-ge-custom)
- [Proton-Sarek](https://github.com/pythonlover02/Proton-Sarek)

### UMU Launcher
- [umu-launcher](https://github.com/Open-Wine-Components/umu-launcher)
- [ProtonUp-Qt](https://github.com/DavidoTek/ProtonUp-Qt)

### Containers & Sandbox
- [bubblewrap](https://github.com/containers/bubblewrap)
- [Flatpak](https://github.com/flatpak/flatpak)
- [OCI Runtime Spec](https://github.com/opencontainers/runtime-spec)
- [crun (OCI in C)](https://github.com/containers/crun)
- [runc (OCI in Go)](https://github.com/opencontainers/runc)

### Linux Graphics
- [Mesa](https://gitlab.freedesktop.org/mesa/mesa) — OpenGL/Vulkan drivers
- [libdrm](https://gitlab.freedesktop.org/mesa/drm)
- [Wayland](https://gitlab.freedesktop.org/wayland/wayland)
- [wlroots](https://github.com/swaywm/wlroots) — Wayland compositor library
- [PipeWire](https://gitlab.freedesktop.org/pipewire/pipewire) — Audio/video low-latency
- [libinput](https://gitlab.freedesktop.org/libinput/libinput)
- [systemd/udev](https://github.com/systemd/systemd)

## Repos Clonados e READMEs Extraídos

| Repo | README Extraído | Uso no Conhecimento |
|---|---|---|
| ValveSoftware/steam-runtime | steam-runtime-extracted.md | Versões do runtime (scout→soldier→sniper→steamrt4) |
| ValveSoftware/Proton | proton-extracted.md | Como Proton funciona, SDK container |
| doitsujin/dxvk | dxvk-extracted.md | D3D→Vulkan layers, HUD metrics |
| HansKristian-Work/vkd3d-proton | vkd3d-extracted.md | D3D12→Vulkan, driver requirements |
| containers/bubblewrap | bubblewrap-extracted.md | Sandbox user namespaces |
| Open-Wine-Components/umu-launcher | umu-launcher-extracted.md | Unified launcher, runtimes outside Steam |
| Flatpak/flatpak | flatpak-extracted.md | Desktop sandboxing with bubblewrap |
| opencontainers/runtime-spec | oci-runtime-extracted.md | OCI spec, namespaces, cgroups |
