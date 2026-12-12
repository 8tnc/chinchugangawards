# Chinchu Gang Awards 👑

La web de premios de la **Chinchu Gang**, una leyenda de League of Legends nacida en 2026.

🌐 **https://8tnc.github.io/chinchugangawards/**

- **Inicio**: corona 3D giratoria (three.js) y acceso a la historia.
- **La Historia**: la historia de la gang, desde el inicio hasta el desmoronamiento de agosto de 2026.
- **Premiados**: cada premio con los 7 miembros nominados y el ganador destacado (botón de lupa para cambiar de terna).
- **Ternas**: todas las categorías de la gala. Las que tienen corona llevan a su ganador.
- **Pilares**: Shaytan, Tanbianca y Matu.

Disponible en español e inglés (`/en/...`).

## Uso

```bash
npx pnpm install      # instalar dependencias
npx pnpm dev          # servidor local en http://localhost:4321/chinchugangawards/
npx pnpm build        # compilar a dist/
npx pnpm preview      # ver la versión compilada
```

## Despliegue

Cada push a `main` compila y publica la web en GitHub Pages con
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). En los pull requests solo se comprueba que compila.

Requisito (una sola vez): en el repositorio, **Settings → Pages → Build and deployment → Source: GitHub Actions**.

La web vive bajo `/chinchugangawards/` (`base` en `astro.config.mjs`). Para rutas internas usa `url()` de
`src/lib/paths.ts` en vez de escribir rutas que empiecen por `/`.

## Editar el contenido

Todo el contenido está en `src/data/`:

| Archivo | Qué contiene |
| --- | --- |
| `members.ts` | Miembros: apodo, campeón, foto, si es pilar y su frase |
| `awards.ts` | Premios con ganador (página Premiados) |
| `ternas.ts` | Lista de ternas (página Ternas) |
| `history.ts` | Párrafos de La Historia |

Las fotos de los miembros están en `public/members/` y los textos de la interfaz en `src/i18n/lang.ts`.

## Créditos

Basado en la web de los Coscu Army Awards de [valentinawerle/caawards](https://github.com/valentinawerle/caawards)
(Astro + React + Tailwind + three.js). Toda la marca original se reemplazó por la de la Chinchu Gang.
