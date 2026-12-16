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

## Web BIM ve IFC

| Repo | Commit | Tarih | Lisans | Kullanım alanı |
|---|---|---|---|---|
| [ThatOpen/engine_web-ifc](https://github.com/ThatOpen/engine_web-ifc) | `5972c46581c8` | 2026-12-16 | MPL-2.0 | Tarayıcıda (WebAssembly) hızlı IFC okuma/yazma |
| [ThatOpen/engine_components](https://github.com/ThatOpen/engine_components) | `7888ed9a9f26` | 2026-12-08 | MIT | Web BIM bileşenleri: IFC görüntüleme, ölçüm, kesit, plan, eleman özellikleri |
| [specklesystems/speckle-server](https://github.com/specklesystems/speckle-server) | `51d43b91c468` | 2026-06-15 | Apache-2.0; **`packages/server/modules/workspaces/` ve `gatekeeper/` Speckle EE lisanslı** | AEC veri platformu, model sürümleme ve paylaşım, web görüntüleyici |

## Geometri

| Repo | Commit | Tarih | Lisans | Kullanım alanı |
|---|---|---|---|---|
| [elalish/manifold](https://github.com/elalish/manifold) | `7bcb966b82a0` | 2026-12-16 | Apache-2.0 | Sağlam boolean işlemleri: duvarda kapı/pencere boşluğu, hacim kesişimleri |
| [donalffons/opencascade.js](https://github.com/donalffons/opencascade.js) | `5ff2b750ba4b` | 2023-03-27 | LGPL-2.1 | OCCT'nin tarayıcı (WebAssembly) sürümü; STEP, katı modelleme |
| [sgenoud/replicad](https://github.com/sgenoud/replicad) | `7904f46d3f08` | 2026-12-09 | MIT | opencascade.js üzerinde kolay CAD arayüzü |
| [mapbox/earcut](https://github.com/mapbox/earcut) | `5fe0c616e296` | 2026-12-15 | ISC | Çokgen üçgenleme: döşeme ve çatı yüzeyleri |
| [gkjohnson/three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) | `5f0cba5a1145` | 2026-12-14 | MIT | Hızlı ışın kesişimi, seçim ve çarpışma; path tracer altyapısı |

## Güneş ve enerji

| Repo | Commit | Tarih | Lisans | Kullanım alanı |
|---|---|---|---|---|
| [mourner/suncalc](https://github.com/mourner/suncalc) | `e74c269603dc` | 2026-11-10 | BSD-2-Clause | Konum, tarih ve saatten güneş/ay konumu |
| [pvlib/pvlib-python](https://github.com/pvlib/pvlib-python) | `ee9c0e709209` | 2026-12-16 | BSD-3-Clause | Güneş ışınımı, gölge ve güneş paneli hesapları |
| [NREL/OpenStudio](https://github.com/NREL/OpenStudio) | `35da8c3349be` | 2026-12-10 | BSD tipi (OpenStudio lisansı) | EnergyPlus ile bina enerji modellemesi |

## Render ve malzeme (ek)

| Repo | Commit | Tarih | Lisans | Kullanım alanı |
|---|---|---|---|---|
| [AcademySoftwareFoundation/MaterialX](https://github.com/AcademySoftwareFoundation/MaterialX) | `0cea7c652bf2` | 2026-12-14 | Apache-2.0 | Endüstri standardı PBR malzeme tanımı |
| [RenderKit/oidn](https://github.com/RenderKit/oidn) | `6602ee2ca38a` | 2026-08-14 | Apache-2.0 | Intel Open Image Denoise: render gürültü temizleme |
| [pmndrs/postprocessing](https://github.com/pmndrs/postprocessing) | `a1f103559d15` | 2026-11-01 | zlib | Gerçek zamanlı son işlem: parlama, ton eşleme, efektler |
| [N8python/n8ao](https://github.com/N8python/n8ao) | `d86b3e5c3ebc` | 2026-12-05 | CC0-1.0 | Gerçek zamanlı ortam perdeleme (AO) |
| [erichlof/THREE.js-PathTracing-Renderer](https://github.com/erichlof/THREE.js-PathTracing-Renderer) | `696eeb5bc0d3` | 2026-11-17 | CC0-1.0 | three.js için ikinci path tracing örneği |
| [mitsuba-renderer/mitsuba3](https://github.com/mitsuba-renderer/mitsuba3) | `c174d23dd15e` | 2026-12-02 | BSD tipi | Fiziksel doğrulukta referans render motoru |
| [LuxCoreRender/LuxCore](https://github.com/LuxCoreRender/LuxCore) | `283cdffd2c21` | 2026-12-14 | Apache-2.0 | Fiziksel tabanlı render motoru |
| [google/filament](https://github.com/google/filament) | `470a58acdf9a` | 2026-12-15 | Apache-2.0 | Fiziksel tabanlı gerçek zamanlı render motoru; PBR referansı |

## Dosya formatları ve peyzaj

| Repo | Commit | Tarih | Lisans | Kullanım alanı |
|---|---|---|---|---|
| [donmccurdy/glTF-Transform](https://github.com/donmccurdy/glTF-Transform) | `c5cfdeb0d571` | 2026-12-09 | MIT | GLB sıkıştırma ve optimizasyon (Draco, Meshopt, KTX2) |
| [assimp/assimp](https://github.com/assimp/assimp) | `5e6a4114ef81` | 2026-12-16 | BSD-3-Clause | 40'tan fazla 3D formatını içe aktarma (FBX, 3DS, DAE…) |
| [mozman/ezdxf](https://github.com/mozman/ezdxf) | `aa64a27b38ef` | 2026-12-15 | MIT | DXF okuma/yazma (Python) |
| [gdsestimating/dxf-parser](https://github.com/gdsestimating/dxf-parser) | `0df7a37a4207` | 2023-03-15 | MIT | DXF okuma (JavaScript) |
| [dgreenheck/ez-tree](https://github.com/dgreenheck/ez-tree) | `dcf309bd86bd` | 2026-07-16 | MIT | three.js için prosedürel ağaç üretimi |

## Yalnızca inceleme için

Bu repoların kodu Mimari'ye kopyalanmaz ve uygulamaya gömülmez. AGPL bir web uygulamasında kullanılırsa tüm uygulamanın kaynağını açmayı gerektirir; GPL kod yalnızca ayrı bir araç olarak çalıştırılabilir; CC BY-NC ticari kullanıma izin vermez.

| Repo | Commit | Tarih | Lisans | Kullanım alanı |
|---|---|---|---|---|
| [xeokit/xeokit-sdk](https://github.com/xeokit/xeokit-sdk) | `677a5112f151` | 2026-12-16 | AGPL-3.0 | Web BIM görüntüleyici |
| [ladybug-tools/ladybug](https://github.com/ladybug-tools/ladybug) | `c33e99738528` | 2026-12-16 | AGPL-3.0 | İklim verisi ve güneş analizi |
| [wassimj/Topologic](https://github.com/wassimj/Topologic) | `0f2397593cd1` | 2026-02-17 | AGPL-3.0 | Mimari mekân topolojisi |
| [LibreDWG/libredwg](https://github.com/LibreDWG/libredwg) | `86e0f0b5bb24` | 2026-12-16 | GPL-3.0 | DWG okuma (eksik destek); yalnızca ayrı dönüştürücü olarak çalıştırılabilir |
| [LibreCAD/LibreCAD](https://github.com/LibreCAD/LibreCAD) | `6e53a747686f` | 2026-12-15 | GPL-2.0 | 2D CAD; DWG/DXF |
| [CubiCasa/CubiCasa5k](https://github.com/CubiCasa/CubiCasa5k) | `c34440266665` | 2019-05-24 | CC BY-NC 4.0 (ticari kullanım yasak) | Plan görselinden oda/duvar tanıma veri seti ve modeli |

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

- **MIT, Apache-2.0, BSD, ISC, zlib, CC0:** Kod, telif ve lisans metni korunarak alınabilir.
- **MPL-2.0 (web-ifc):** Kütüphane olarak kullanılabilir; MPL'li dosyalar değiştirilirse o dosyalar MPL ile paylaşılmalıdır.
- **LGPL (IfcOpenShell, FreeCAD, OCCT):** Kütüphane olarak, ayrı bir modül şeklinde kullanılabilir. Kaynağı değiştirilirse değişiklikler de LGPL ile paylaşılmalıdır. Kod parçası doğrudan MIT koda kopyalanmamalıdır.
- **AGPL (xeokit, ladybug, Topologic):** Yalnızca incelenir.
- **GPL (Blender, Bonsai, LibreDWG, LibreCAD):** Yalnızca okuma, inceleme ve ayrı araç olarak çalıştırma için kullanılır. Kod MIT depoya kopyalanmaz. Cycles bu kuralın dışındadır (Apache-2.0).
- **Varlıklar:** Pascal'ın katalog modelleri, dokuları, ikonları ve logoları yeniden dağıtılamaz (`ASSETS.md`).
