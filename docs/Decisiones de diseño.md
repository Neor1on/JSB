---
tags: [jardin, decisiones, adr]
aliases: [ADR, Registro de decisiones]
---

# Decisiones de diseño

Cada decisión registra **las opciones que se consideraron**, **cuál se eligió** y **por qué**. Las decisiones de las últimas rondas las tomó el autor a partir de opciones presentadas; las primeras salieron de las preguntas iniciales.

> [!info] Formato
> **Contexto** → **Opciones** → **Elegida** → **Consecuencias**.

---

## D-01 Representación del fractal
- **Contexto**: dibujar «El jardín de senderos que se bifurcan» siguiendo un boceto (un tallo que se abre en un abanico de senderos casi paralelos).
- **Opciones**: (a) solo se re-bifurca un sendero, (b) todos, con foco en uno, (c) **todos por igual**.
- **Elegida**: (c). Ninguna rama es más real que otra, como en la novela de Ts'ui Pên.
- **Consecuencias**: el árbol crece exponencialmente, de ahí el trabajo de rendimiento posterior.

## D-02 Curvas en S y 22 a 36 senderos por decisión
- **Contexto**: las primeras líneas rectas se veían pobres, y con pocas ramas no se sentía el infinito.
- **Elegida**: senderos que nacen del nodo con una curva en S, y entre 22 y 36 por decisión.
- **Consecuencias**: cada hijo mide como mucho 1/45 del padre, así que los abanicos diminutos se amplían visualmente (×1,85 como máximo) para leerse como pinceles.

## D-03 Infinito en ambas direcciones
- **Contexto**: al alejarse no debía llegarse nunca a un inicio.
- **Elegida**: re-anclaje con pasados inventados de forma determinista. Ver [[Jardín infinito y re-anclaje]].

## D-04 Menú tipo isla dinámica
- **Elegida**: una píldora solo con íconos que se transforma en menú y en lectura, con resortes. Ver [[Isla dinámica]].

## D-05 Solo existe lo que se mira
- **Contexto**: «que los que no se ven más se borren de la memoria y se carguen los nuevos».
- **Elegida**: caché LRU de abanicos (1200 máx.), generación limitada por cuadro y recorrido en anchura con presupuesto. Ver [[Geometría de un abanico#Memoria]].

## D-06 Recortar curvas gigantes
- **Contexto**: congelamientos de hasta 1,4 s al cruzar una decisión.
- **Elegida**: partir con de Casteljau las curvas de más de 2400 px y trazar solo lo visible. Ver [[Render#Recorte de curvas gigantes]].

## D-07 Música: tono de Shepard con ecos
- **Opciones**: notas sueltas / **tono infinito ligado al zoom**.
- **Elegida**: Shepard–Risset con reverberación y ecos, más una capa de pausa conectada a la altura alcanzada. Ver [[Paisaje sonoro]].

## D-08 Buscar tu sendero (inspirado en Library of Babel)
- **Opciones presentadas**: direcciones permanentes, **buscar tu sendero**, **sendero al azar**, cada decisión como página, marcadores, archivo de hallazgos, postales, **teoría**.
- **Elegidas**: las tres en negrita.
- **Consecuencias**: el texto se convierte en un camino determinista desde el presente; el sendero se marca en rojo con rótulos y frases que lo nombran. Ver [[Funciones de navegación#Buscar tu sendero]].

## D-09 Dibujar en un hilo aparte
- **Contexto**: la web seguía pesada en una notebook sin GPU dedicada.
- **Opciones**: sellos para abanicos chicos · pincel simple en lo chico · 30 fps si el equipo sufre · dibujar en un hilo aparte (OffscreenCanvas).
- **Elegidas**: **sellos**, **pincel simple** e **hilo aparte**. No se eligió limitar a 30 fps.
- **Consecuencias**: el motor se separó del DOM (`GardenCore`) y corre en un Worker, con respaldo local; los lienzos se crean en cada montaje. Ver [[Worker y protocolo]] y [[Render#Sellos]].

## D-10 Aplanar el fondo
- **Opciones**: **aplanar en una imagen** · aplanar y quitar efectos · dejar las capas.
- **Elegida**: aplanar. La marca de agua deja de girar y el atardecer pasa a ser escalones horneados en la imagen. Ver [[Fondo aplanado]].

## D-11 Jardín fantasma como instantánea
- **Opciones**: **instantánea que se desliza** · solo en calidad alta · quitarlo.
- **Elegida**: instantánea. Ver [[Jardín fantasma]].

## D-12 Documentación en Obsidian
- **Opciones**: **`docs/` en el proyecto** · carpeta `notas/`.
- **Elegida**: `docs/` como vault, con una nota por módulo, diagramas Mermaid y este registro.

## D-13 Corregir el parpadeo
- **Contexto**: destellos periódicos en la pantalla.
- **Causas**: (1) el fondo cambiaba de imagen sin decodificarla antes; (2) la calidad cambiaba al final del cuadro y el lienzo quedaba vacío; (3) la calidad oscilaba entre dos niveles.
- **Solución** (es un error, así que no hubo opciones a elegir): decodificar antes de cambiar el fondo, decidir la calidad al inicio del cuadro y agregar histéresis. Ver [[Calidad adaptativa]].

## D-14 Dibujo con WebGL
- **Opciones**: **WebGL** · 30 fps en equipos modestos · **menos senderos de entrada** · modo liviano manual.
- **Elegidas**: WebGL y menos senderos.
- **Consecuencias**: un adaptador (`InkBatch`) permite reutilizar el render. El fantasma pasa a la GPU y el texto a una capa 2D. Si no hay WebGL2, se usa Canvas 2D. Ver [[Dibujo con WebGL]].

## D-15 Menos senderos de entrada
- **Elegida**: 16 a 24 senderos por decisión (antes 22 a 36), y arranque en el nivel de calidad más liviano.
- **Por qué fijo y no según la calidad**: la cantidad de senderos define la forma del jardín (dónde está cada hijo). Si cambiara con la calidad, el jardín se deformaría al subir o bajar de nivel.

## D-16 Sección de lógica
- **Opciones**: **didáctica + interactiva** · didáctica con ejemplos · formal y rigurosa.
- **Elegida**: didáctica + interactiva. Ver [[Sección Lógica]].

## D-17 Textos de la vida por etapas
- **Opciones de base**: **temas + gramática** · solo base curada · solo gramática.
- **Opciones de orden**: **etapas de la vida** · por temas en cada rama · al azar.
- **Elegidas**: temas + gramática, por etapas. Da 172 693 frases posibles. Ver [[Base de textos de la vida]].

## D-18 Repositorio público sin material ajeno
- **Problema**: para publicar el repositorio no puede contener texto protegido ni archivos de terceros sin sus licencias.
- **Hecho**:
  - `Cuento.md` queda fuera del repositorio (nunca entró al historial). La obra de Borges está protegida hasta 2056.
  - Las variantes que repetían el ejemplo de Fang y el intruso se reescribieron con palabras propias.
  - Las skills de `.claude/skills/` y el tema Cupertino de Obsidian quedan en el disco pero fuera de git.
  - Se agregaron `LICENSE` (MIT) y `README.md` con el aviso de independencia y los créditos del grabado de 1709.

## D-19 Consumir mucho menos
- **Opciones del motor**: **reusar geometría entre cuadros** · tope de 30 fps · pausa cuando la cámara está quieta · menos resolución.
- **Opciones de extras**: **isla sin `motion`** · fantasma solo en equipos potentes · sin luciérnagas en equipos lentos · **fuentes locales y sonido a demanda**.
- **Elegidas**: las marcadas. Ver [[Dibujo con WebGL#Reutilizar la geometría entre cuadros]], [[Isla dinámica#Animación]] y [[Rendimiento]].

## D-20 Buscar solo nombres, con recorrido guiado
- **Recorrido**: **paso a paso con botón** · visita automática · hacer clic en la rama marcada.
- **Cómo se leen las decisiones**: **elección y alternativas** · una historia de vida · las dos cosas.
- **Pasos**: **uno por etapa (6)** · entre 5 y 9 · 12.
- **Dónde se muestra**: **ficha abajo + rótulos en el dibujo** · solo rótulos · solo ficha.
- **Qué es un nombre**: **hasta 3 palabras** (letras, espacio, guion, apóstrofo; 2–40 caracteres) · solo nombre de pila · sin límite de palabras.
- **Por qué**: antes el buscador llevaba directo a la última decisión y las frases eran ambiguas. Ahora cada paso es un dilema concreto con opciones que se excluyen. Ver [[Recorrido de un nombre]].

## D-21 Perfeccionar sin perder eficiencia
- **Eficiencia**: pausa en reposo · 30 fps en equipos lentos · modo ahorro manual · **curvas calculadas en la GPU**.
- **Nombres**: resumen al terminar · **«¿y si hubiera elegido otra cosa?»** · link para compartir · **cruce de dos nombres**.
- **Experiencia**: **celulares** · más dilemas por etapa · lámina para imprimir · accesibilidad.
- **Publicación**: GitHub Pages · imagen al compartir · sin conexión · **nada por ahora**.
- **Cruce**: **jardín común** (la pregunta pertenece a la decisión; misma respuesta, misma rama) · vidas independientes.
- **«¿Y si?»**: **sigue otra vida** desde esa decisión · solo asomarse.
- **Color del segundo sendero**: **azul de tinta ferrogálica** · verde de cobre · ocre dorado.
- Ver [[Recorrido de un nombre]] y [[Dibujo con WebGL#Las curvas, en la GPU]].

---

## Opciones abiertas para próximas mejoras

> [!question] Para decidir
> Estas alternativas se evaluaron pero no se aplicaron. Quedan como candidatas.

| Opción | Ganancia esperada | Costo / riesgo |
|---|---|---|
| **30 fps si el equipo sufre** | Mitad del trabajo por segundo en el nivel 0 | La deriva se ve un poco menos fluida |
| **Modo liviano manual** | El visitante fija la calidad mínima | Una opción más en la isla |
| **Direcciones permanentes en la URL** | Compartir un sendero exacto con un link | Hay que serializar el camino desde el presente |
| **Pausa en reposo** | Detener el dibujo cuando la cámara está quieta, la pestaña sin foco o un texto abierto | Ninguno importante |
| **Resumen al terminar** | La vida completa en seis frases al llegar a la vejez | Ninguno: solo texto |
| **Link para compartir** | El nombre y el paso en la dirección de la página | Hay que leerlo al cargar |
| **Más dilemas por etapa** | De 4 a 8 preguntas: más vidas distintas | Solo texto |
| **Publicar en GitHub Pages** | La web visitable, actualizada con cada push | Ajustar la ruta base de Vite |
