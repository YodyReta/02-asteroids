# Asteroids

Clon del clásico arcade **Asteroids** implementado en canvas HTML5 puro, sin dependencias ni bundler.

## Demo:

[Asteroids demo](https://klerith.github.io/claude-asteroids/)

## Descripción del juego

Nave espacial en un campo de asteroides con envolvimiento de bordes (el espacio es toroidal). Destruye asteroides para sumar puntos: los grandes se parten en medianos, los medianos en pequeños. Incluye power-ups especiales y tipos de asteroides únicos como la estrella fugaz...

## Tecnologías

- **HTML5 Canvas** — renderizado 2D
- **JavaScript (ES6+)** — lógica del juego en un solo archivo `game.js`
- Sin frameworks, sin bundler, sin dependencias

## Cómo correr

Abre `index.html` directamente en el navegador (doble clic), o usa un servidor local:

```bash
npx serve .
```

Luego visita `http://localhost:3000`.

## Controles

| Tecla     | Acción     |
| --------- | ---------- |
| `←` `→`   | Rotar nave |
| `↑`       | Propulsar  |
| `Espacio` | Disparar   |
| `B`       | Detonar la Bomba Nova |

## Puntuación

| Asteroide | Puntos |
| --------- | ------ |
| Grande    | 20     |
| Mediano   | 50     |
| Pequeño   | 100    |

## Características

- 3 vidas con invencibilidad temporal al reaparecer (parpadeo)
- Asteroides se parten en fragmentos más pequeños al ser destruidos
- Partículas de explosión al destruir asteroides
- Escudo temporal: aparece uno por nivel, dura 5 segundos y absorbe un impacto
- Slow Motion: un asteroide grande por nivel lo suelta al ser destruido; durante 6 segundos los asteroides se mueven a la mitad de velocidad
- Hiperpropulsión: cada asteroide grande tiene un 25 % de probabilidad de soltarla al ser destruido; durante 8 segundos multiplica la aceleración de la nave por 4,5 y duplica su velocidad máxima
- Bomba Nova: ítem escaso que puede soltar cualquier asteroide al ser destruido (2 %); se guarda una sola, se conserva al perder una vida y, al detonarla, destruye todos los asteroides en pantalla sin dejar fragmentos
