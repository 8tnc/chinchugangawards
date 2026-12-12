# Chinchu Gang Awards 👑

La web de premios de la **Chinchu Gang**, una leyenda de League of Legends nacida en 2026.

🌐 **https://8tnc.github.io/chinchugangawards/**

- **Inicio**: corona 3D giratoria (three.js) y acceso a la historia.
- **La Historia**: la historia de la gang, desde el inicio hasta el desmoronamiento de agosto de 2026.
- **Premiados**: cada premio con sus nominados y los ganadores destacados (botón de lupa para cambiar de terna).
- **Ternas**: todas las categorías de la gala. Las que tienen corona ya tienen ganador.
- **Pilares**: Shaytan, Tanbianca y Matu.
- **Panel de admin** (`/admin/`): crear categorías, nominar gente, elegir ganadores y agregar personas.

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

## Panel de admin

🔧 **https://8tnc.github.io/chinchugangawards/admin/**

Desde el panel se pueden crear, renombrar, ordenar y borrar categorías; nominar o quitar a cualquiera; marcar uno o
varios ganadores; y agregar, editar o borrar personas con su foto (se recorta y se achica sola). Al tocar
**Guardar y publicar**, el panel hace un commit en este repositorio y la web se vuelve a publicar en 1–2 minutos.

La web es estática y no tiene servidor, así que el panel usa la API de GitHub con un token personal:

1. Entrar a **GitHub → Settings → Developer settings → Fine-grained tokens → Generate new token**
   (https://github.com/settings/personal-access-tokens/new).
2. **Repository access → Only select repositories →** `8tnc/chinchugangawards`.
3. **Permissions → Repository permissions → Contents: Read and write**. No hace falta nada más.
4. Copiar el token y pegarlo en el panel.

El token solo se guarda en ese navegador (se borra al cerrar la pestaña, salvo que se marque «Recordar»). Cada persona
que vaya a administrar necesita su propio token y permiso de escritura en el repositorio. Si alguien más guardó
cambios mientras editabas, el panel no pisa nada: avisa y pide recargar.

## Editar el contenido a mano

Todo el contenido está en `src/data/` (el panel edita los dos `.json`):

| Archivo | Qué contiene |
| --- | --- |
| `people.json` | Personas: `id`, apodo, campeón, foto, si es pilar y su frase en español e inglés |
| `awards.json` | Categorías en orden: título, título en inglés, `nominees` y `winners` (ids de `people.json`) |
| `history.ts` | Párrafos de La Historia |

Las fotos están en `public/members/` (si una persona no tiene foto se usa `default.webp`) y los textos de la interfaz
en `src/i18n/lang.ts`. Los ganadores tienen que estar también entre los nominados; los ids desconocidos se ignoran.

## Créditos

Basado en la web de los Coscu Army Awards de [valentinawerle/caawards](https://github.com/valentinawerle/caawards)
(Astro + React + Tailwind + three.js). Toda la marca original se reemplazó por la de la Chinchu Gang.
