# Biblioteca local Mystery Dungeon

La biblioteca se mantiene fuera del repositorio y de client/public. Conserva los
nombres nativos y créditos. La estructura PMDO no equivale a los mapas GBA.

Desde la raíz de Mondria, en PowerShell:

```powershell
$source = "C:\Users\briso\OneDrive\Escritorio\developer\public\dungeon\pmdo-recursos-completo"
pnpm test:dungeon:resources
pnpm dungeon:resources --source "$source" --dry-run
pnpm dungeon:resources --source "$source" --install-ground
```

El destino por defecto es la carpeta hermana mistery_dungeon. Se copian las
carpetas nativas a pmdo/, los cuatro metadatos a pmdo/metadata/ y se escribe
manifests/inventory.json. El inventario informa los archivos ausentes,
conflictos, archivos omitidos y número de bytes. No se reemplazan archivos
existentes distintos; no se siguen enlaces y no se copian ejecutables o ROMs.

--install-ground llama al instalador existente, que valida los atlas requeridos
por los mapas importados y conserva una copia de respaldo del paquete anterior.
No instala todo el directorio en el cliente. No implica que se hayan ejecutado
los scripts narrativos GBA, ni que las variantes listadas en transfer.json
tengan sus sprites completos. Los directorios gba/ y runtime/ son reservas
para futuras importaciones verificadas.

Para reinstalar mapas solamente:
```powershell
node tools/mystery-dungeon/install-pmdo-local.mjs "C:\Users\briso\OneDrive\Escritorio\developer\public\dungeon\mistery_dungeon" --upgrade
```

No publicar los datos de contacto de colaboradores ni recursos cuya distribución
no esté autorizada. Cloudflare expone los archivos que efectivamente sirve
el cliente, no la biblioteca externa.

## Reparación incremental de cinemáticas y audio

Desde la raíz del repositorio, con FFmpeg disponible:

```powershell
node tools/mystery-dungeon/repair-explorers-story-assets.mjs
node tools/mystery-dungeon/repair-explorers-story-audio.mjs
```

El reparador busca por especie en la raíz PMDO explícita (--assets o MONDRIA_PMD_ASSETS), en las carpetas hermanas documentadas public/dungeon/pmdo-recursos-completo y public/dungeon/mistery_dungeon/pmdo, y en las bibliotecas locales conocidas. Comprueba AnimData.xml e Idle-Anim.png. Conserva los WebP instalados con hash y tamaño válidos del manifiesto, no modifica originales y utiliza los perfiles compartidos de conversión. El audio usa --audio, MONDRIA_PMD_AUDIO o Downloads/mistery_dungeon_song del usuario actual. Incluye la señal de éxito 52; no sustituye pistas ausentes por música genérica.

Estándar: pixel art WebP Lossless, hojas con metadatos y límite 2048×2048; WebM/Opus BGM 128 kbps estéreo y SFX 96 kbps mono; MP3 opcional con --mp3-fallback. Las coordenadas del atlas actual no se reempaquetan ni se extruyen en esta reparación. Las fuentes y binarios originales quedan locales. Si faltan archivos, el diagnóstico enumera las rutas comprobadas.

## Compilación automática del atlas de Cueva Onda Trueno

```powershell
node tools/mystery-dungeon/repair-explorers-story-assets.mjs --thunderwave
```

El reparador reutiliza un atlas DTEF válido de la etapa, la extracción local GBA 50 o la salida privada de gba:decompile. Si no existe ninguno, busca una ROM local de Equipo de Rescate Rojo en los directorios conocidos y Downloads, valida su código B24P/B24E y compila únicamente el tileset 50 en memoria. La salida se convierte mediante el perfil WebP Lossless compartido y se registra en el manifiesto. No requiere un PNG intermedio preinstalado. Para una fuente local con otro nombre o ubicación, indicar --rom o MONDRIA_PMD_ROM. Se mantiene --atlas como entrada explícita opcional. No se generan terrenos inventados cuando falta la fuente original; los binarios se mantienen locales salvo recursos con derechos de redistribución. No altera partidas, originales ni audio.

Pruebas: `node --test tools/mystery-dungeon/compile-explorers-stage-atlas.test.mjs`.
