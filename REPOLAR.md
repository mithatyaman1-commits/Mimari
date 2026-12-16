# Referans repolar

Mimari çalışmalarında yararlanılan açık kaynak repoların kaydı. Her repo aşağıdaki commit'e sabitlenmiştir; aynı sürümler `scripts/repolar-indir.sh` ile yeniden indirilebilir (geçmişsiz, `--depth 1`).

Repolar bu depoya **kopyalanmaz**; yalnızca okunur ve referans alınır. Kod alınacaksa lisans sütunu esas alınır.

## Web 3D editör ve BIM

| Repo | Commit | Tarih | Lisans | Kullanım alanı |
|---|---|---|---|---|
| [pascalorg/editor](https://github.com/pascalorg/editor) | `d1b6ab781218` | 2026-12-13 | MIT (varlıklar hariç, bkz. `ASSETS.md`) | Mimari'nin tabanı. Parametrik duvar, döşeme, çatı, merdiven, açıklık, oda; 2D/3D eşzamanlı plan; IFC/GLB/USDZ/OBJ/PDF dışa aktarma; MCP ajan araçları |
| [TangSY/aedifex](https://github.com/TangSY/aedifex) | `8cb1164ac017` | 2026-12-15 | MIT | Pascal'dan türetilmiş editör; ek özellik ve çözüm örnekleri |
| [laanlabs/openplan3d](https://github.com/laanlabs/openplan3d) | `791cd8d9f3fd` | 2026-12-16 | MIT | 2D plandan 3D model üretimi |
| [laurent512/opencalque](https://github.com/laurent512/opencalque) | `dd839ba10f5a` | 2026-12-16 | MIT | Plan altlığı (calque) ve çizim katmanları |

## Render ve 3D çekirdek

| Repo | Commit | Tarih | Lisans | Kullanım alanı |
|---|---|---|---|---|
| [mrdoob/three.js](https://github.com/mrdoob/three.js) | `9094bfa1797c` | 2026-12-16 | MIT | WebGL/WebGPU 3D motoru, PBR malzemeler, yükleyiciler (GLTF, Draco, KTX2) |
| [pmndrs/react-three-fiber](https://github.com/pmndrs/react-three-fiber) | `d23a8b4b6415` | 2026-12-04 | MIT | three.js için React katmanı |
| [pmndrs/drei](https://github.com/pmndrs/drei) | `cde4f6aedb2a` | 2026-12-03 | MIT | R3F yardımcıları: kamera denetimleri, HDRI ortam, gizmo, ölçü |
| [gkjohnson/three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer) | `398074a75a0c` | 2026-12-10 | MIT | Tarayıcıda fiziksel tabanlı path tracing (fotogerçekçi render) |
| [blender/blender](https://github.com/blender/blender) | `2324bb294521` | 2026-12-16 | GPL-2.0-or-later; **Cycles (`intern/cycles`) Apache-2.0** | Cycles render motoru, malzeme düğümleri, referans render karşılaştırması |

## CAD ve geometri çekirdeği

| Repo | Commit | Tarih | Lisans | Kullanım alanı |
|---|---|---|---|---|
| [IfcOpenShell/IfcOpenShell](https://github.com/IfcOpenShell/IfcOpenShell) | `3fd10f5cc91b` | 2026-12-15 | Kütüphane ve araçlar LGPL-3.0-or-later; **Bonsai eklentisi GPL-3.0-or-later** | IFC okuma/yazma (`ifcopenshell-python`), IfcConvert, çakışma kontrolü (`ifcclash`), maliyet (`ifc5d`), iş programı (`ifc4d`) |
| [FreeCAD/FreeCAD](https://github.com/FreeCAD/FreeCAD) | `47c851a2f753` | 2026-12-16 | LGPL-2.1-or-later | BIM tezgâhı, parametrik modelleme, DXF/IFC içe-dışa aktarma |
| [Open-Cascade-SAS/OCCT](https://github.com/Open-Cascade-SAS/OCCT) | `e9852726ce12` | 2026-12-10 | LGPL-2.1 + OCCT istisnası | B-rep geometri çekirdeği (IfcOpenShell ve FreeCAD'in altyapısı), STEP/IGES |

## Pascal eklentileri

`scripts/mimari/upstream.lock` içinde sabitlenmiştir, `scripts/mimari/fetch-upstream.sh` ile indirilir. Hepsi MIT.

| Eklenti | Kaynak | Not |
|---|---|---|
| bath | sudhir9297/pascal-cluster | Banyo elemanları |
| landscape | sudhir9297/pascal-cluster | Peyzaj; içindeki FABOTANIC modelleri tek başına dağıtılamaz |
| pool | sudhir9297/pool-pascal-plugin | Havuz |
| trees | pascalorg/plugin-trees | Ağaçlar |
| streetscape | pascalorg/plugin-streetscape | Sokak donatıları |
| environment | AxiomeCG/environment | Ortam ve gökyüzü |
| bones | pascalorg/plugin-bones | İskelet/animasyon |
| mint | mintdotgg/mint-pascal-plugin | Mint entegrasyonu |
| webxr | sudhir9297/webxr-pascal-plugin | VR/AR görüntüleme |

## Lisans notları

- **MIT ve Apache-2.0:** Kod, telif ve lisans metni korunarak alınabilir.
- **LGPL (IfcOpenShell, FreeCAD, OCCT):** Kütüphane olarak, ayrı bir modül şeklinde kullanılabilir. Kaynağı değiştirilirse değişiklikler de LGPL ile paylaşılmalıdır. Kod parçası doğrudan MIT koda kopyalanmamalıdır.
- **GPL (Blender, Bonsai):** Yalnızca okuma, inceleme ve ayrı araç olarak çalıştırma için kullanılır. Kod MIT depoya kopyalanmaz. Cycles bu kuralın dışındadır (Apache-2.0).
- **Varlıklar:** Pascal'ın katalog modelleri, dokuları, ikonları ve logoları yeniden dağıtılamaz (`ASSETS.md`).
