// Ayudas para rutas internas: el sitio se publica bajo una base (p. ej. /chinchugangawards en GitHub Pages).
const BASE = import.meta.env.BASE_URL.replace(/\/+$/, "");

/** Antepone la base a una ruta interna: url("premiados/") -> "/chinchugangawards/premiados/" */
export const url = (path = ""): string => `${BASE}/${path.replace(/^\/+/, "")}`;

/** Quita la base de una ruta del navegador: "/chinchugangawards/en/ternas/" -> "/en/ternas/" */
export const stripBase = (pathname: string): string =>
  BASE && pathname.startsWith(BASE) ? pathname.slice(BASE.length) || "/" : pathname;

/** Ruta sin barra final, para comparar ("/a/b/" y "/a/b" son la misma página). */
export const normalizePath = (pathname: string): string => pathname.replace(/\/+$/, "") || "/";

/** Idioma según la ruta actual. */
export const langFromPath = (pathname: string): "es" | "en" =>
  /^\/en(\/|$)/.test(stripBase(pathname)) ? "en" : "es";

/** La misma página en el otro idioma: "/base/ternas/" -> "/base/en/ternas/" y al revés. */
export const switchLangPath = (pathname: string, lang: "es" | "en"): string => {
  const esPath = stripBase(pathname).replace(/^\/en(?=\/|$)/, "") || "/";
  return lang === "en" ? url(`en${esPath === "/" ? "/" : esPath}`) : url(esPath);
};
