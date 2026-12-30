# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Clon de Asteroids en canvas HTML5 puro: sin dependencias, bundler ni `package.json`. Toda la lógica está en `game.js`, cargado como script clásico (no módulo ES) desde `index.html`. Los comentarios y los textos de la interfaz están mayormente en español.

## Ejecución

Abrir `index.html` directamente en el navegador, o bien:

```bash
npx serve .   # http://localhost:3000
```

No hay build, linter ni tests; los cambios se verifican jugando en el navegador. `node --check game.js` detecta errores de sintaxis.

## Arquitectura

- **Bucle**: `loop(ts)` → `update(dt)` → `draw()` con `requestAnimationFrame`. `dt` va en segundos y está limitado a 0.05; velocidades en px/s y temporizadores en segundos.
- **Estado**: variables globales de `game.js` (`ship`, `bullets`, `asteroids`, `particles`, `powerUps`, `powerUpSpawned`, `shieldDropIn`, `slowDropIn`, `novaBlast`, `score`, `lives`, `level`, `state`, `deadTimer`). `initGame()` reinicia todo; `nextLevel()` limpia balas y partículas, reposiciona la nave y genera `3 + level` asteroides (conserva a propósito `powerUps`, `ship.tripleShot`, `ship.shield`, `ship.slowMotion`, `ship.hyper`, `ship.nova` y `novaBlast`). Una colección nueva debe contemplarse en ambas funciones, además de en `update()` y `draw()`.
- **Máquina de estados** (`state`): `'playing'`, `'dead'` (2 s hasta reaparecer) y `'gameover'`. `update()` tiene una rama con retorno anticipado para `dead` y `gameover`, y cada una actualiza solo parte de las entidades: lo que deba seguir animándose en esos estados hay que añadirlo también allí.
- **Entidades**: clases con `update(dt)` y `draw()`, sin clase base. Para eliminar una bala, asteroide o partícula se marca `dead = true` y `update()` la filtra después; no se quita del array durante la iteración.
- **Tamaños de asteroide**: 1 = pequeño, 3 = grande; indexan `RADII`, `SPEEDS` y `POINTS` (el índice 0 no se usa).
- **Input**: `keys[code]` para teclas mantenidas; `pressed(code)` para pulsaciones únicas, y *consume* el evento al leerlo, así que solo debe llamarse una vez por pulsación.

## Particularidades

- El espacio es toroidal para el movimiento (`wrap`), pero `dist()` es euclídea simple: las colisiones no cruzan los bordes. Las partículas no se envuelven.
- El `DRAG` de la nave se aplica por fotograma, no se escala con `dt`, por lo que la inercia depende de la tasa de refresco.
- `W` y `H` en `game.js` deben coincidir con el `width` y `height` del canvas en `index.html`.
- Hay cinco power-ups (`PowerUp`, según `type`): `'triple'`, como máximo una vez por partida; `'shield'`, exactamente uno por nivel (`spawnAsteroids()` sortea en `shieldDropIn` qué destrucción lo suelta); `'slow'`, exactamente uno por nivel, al destruir un asteroide grande (`slowDropIn` cuenta solo los de tamaño 3); `'hyper'`, con probabilidad `HYPER_CHANCE` al destruir un asteroide grande y solo si no hay otro en pantalla; y `'nova'`, con probabilidad `NOVA_CHANCE` por destrucción y solo si no hay otra guardada o en pantalla. `detonateNova()` descarta los fragmentos, así que suelta ella misma el escudo si seguía pendiente. Toda destrucción de asteroide debe pasar por `destroyAsteroid()` para que esas cuentas sean correctas. El README menciona además una "estrella fugaz" que no existe en el código.
