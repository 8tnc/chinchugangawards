// Cliente mínimo de la API de GitHub para el panel de admin.
// Lee los datos de la web y guarda los cambios como un único commit en la rama principal,
// lo que dispara el flujo de GitHub Actions que vuelve a publicar la web.
import type { Award, Member } from "@/data/types";
import { REPO } from "@/lib/repo";

const API = "https://api.github.com";
const REPO_PATH = `/repos/${REPO.owner}/${REPO.name}`;

export const DATA_PATHS = {
  people: "src/data/people.json",
  awards: "src/data/awards.json",
} as const;

/** Carpeta del repo donde se guardan las fotos (se sirven como /members/...) */
export const PHOTOS_DIR = "public/members";

export interface Snapshot {
  /** Commit del que se leyeron los datos */
  head: string;
  /** sha de cada archivo de datos en ese commit, para detectar cambios ajenos */
  shas: { people: string; awards: string };
  people: Member[];
  awards: Award[];
}

export interface PhotoUpload {
  /** Ruta en el repo, p. ej. public/members/juan-1a2b.webp */
  path: string;
  base64: string;
}

export class GitHubError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Alguien guardó cambios en los datos mientras se editaba. */
export class ConflictError extends Error {}

const decodeBase64Utf8 = (b64: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, "")), (c) => c.charCodeAt(0)));

export function createClient(token: string) {
  async function gh<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${API}${path}`, {
      ...init,
      cache: "no-store",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
      },
    });
    if (!response.ok) {
      let message = response.statusText;
      try {
        message = ((await response.json()) as { message?: string }).message ?? message;
      } catch {
        // respuesta sin JSON
      }
      throw new GitHubError(response.status, message);
    }
    return (await response.json()) as T;
  }

  const post = <T>(path: string, body: unknown, method = "POST") =>
    gh<T>(path, { method, body: JSON.stringify(body) });

  const headSha = async () =>
    (await gh<{ object: { sha: string } }>(`${REPO_PATH}/git/ref/heads/${REPO.branch}`)).object.sha;

  async function readJson<T>(path: string, ref: string): Promise<{ data: T; sha: string }> {
    const file = await gh<{ content: string; sha: string }>(
      `${REPO_PATH}/contents/${path}?ref=${encodeURIComponent(ref)}`,
    );
    return { data: JSON.parse(decodeBase64Utf8(file.content)) as T, sha: file.sha };
  }

  /** Lee los datos en un commit concreto (por defecto, el último de la rama). */
  async function load(ref?: string): Promise<Snapshot> {
    const head = ref ?? (await headSha());
    const [people, awards] = await Promise.all([
      readJson<Member[]>(DATA_PATHS.people, head),
      readJson<Award[]>(DATA_PATHS.awards, head),
    ]);
    return { head, shas: { people: people.sha, awards: awards.sha }, people: people.data, awards: awards.data };
  }

  /** Guarda datos, fotos nuevas y fotos borradas en un solo commit. Devuelve los datos ya guardados. */
  async function save(
    base: Snapshot,
    data: { people: Member[]; awards: Award[] },
    photos: PhotoUpload[],
    photosToDelete: string[],
    message: string,
  ): Promise<Snapshot> {
    const head = await headSha();

    if (head !== base.head) {
      // Hubo commits nuevos: solo se sigue si no tocaron los datos que estamos editando
      const latest = await load(head);
      if (latest.shas.people !== base.shas.people || latest.shas.awards !== base.shas.awards) {
        throw new ConflictError("Los datos cambiaron en GitHub mientras editabas.");
      }
    }

    const commit = await gh<{ tree: { sha: string } }>(`${REPO_PATH}/git/commits/${head}`);

    // Solo se borran fotos que existen de verdad en el repo (si no, la API rechaza el árbol)
    let existingPhotos = new Set<string>();
    if (photosToDelete.length) {
      const listing = await gh<{ path: string }[]>(
        `${REPO_PATH}/contents/${PHOTOS_DIR}?ref=${encodeURIComponent(head)}`,
      ).catch(() => []);
      existingPhotos = new Set(listing.map((item) => item.path));
    }

    const photoEntries = await Promise.all(
      photos.map(async (photo) => {
        const blob = await post<{ sha: string }>(`${REPO_PATH}/git/blobs`, {
          content: photo.base64,
          encoding: "base64",
        });
        return { path: photo.path, mode: "100644", type: "blob", sha: blob.sha };
      }),
    );

    const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
    const tree = await post<{ sha: string }>(`${REPO_PATH}/git/trees`, {
      base_tree: commit.tree.sha,
      tree: [
        { path: DATA_PATHS.people, mode: "100644", type: "blob", content: json(data.people) },
        { path: DATA_PATHS.awards, mode: "100644", type: "blob", content: json(data.awards) },
        ...photoEntries,
        ...photosToDelete
          .filter((path) => existingPhotos.has(path))
          .map((path) => ({ path, mode: "100644", type: "blob", sha: null })),
      ],
    });

    const newCommit = await post<{ sha: string }>(`${REPO_PATH}/git/commits`, {
      message,
      tree: tree.sha,
      parents: [head],
    });

    try {
      await post(`${REPO_PATH}/git/refs/heads/${REPO.branch}`, { sha: newCommit.sha, force: false }, "PATCH");
    } catch (error) {
      // 422 = la rama avanzó justo ahora (no es "fast-forward")
      if (error instanceof GitHubError && error.status === 422) {
        throw new ConflictError("Alguien guardó al mismo tiempo.");
      }
      throw error;
    }

    return load(newCommit.sha);
  }

  return {
    user: () => gh<{ login: string; avatar_url: string }>("/user"),
    repo: () => gh<{ permissions?: { push?: boolean } }>(REPO_PATH),
    load,
    save,
  };
}

export type GitHubClient = ReturnType<typeof createClient>;
