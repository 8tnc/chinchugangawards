import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { avatarOf, DEFAULT_AVATAR, type Award, type Member } from "@/data/types";
import { REPO, REPO_URL } from "@/lib/repo";
import { ConflictError, createClient, GitHubError, type Snapshot } from "./github";
import { processPhoto, type ProcessedPhoto } from "./image";

interface Props {
  /** Base de la web, p. ej. "/chinchugangawards/" */
  base: string;
}

type Tab = "awards" | "people";
type Busy = null | "login" | "load" | "save";
type Notice = { kind: "info" | "ok" | "error"; text: string; link?: { href: string; label: string } } | null;
type PendingPhotos = Record<string, { base64: string; dataUrl: string }>;

const TOKEN_KEY = "cga-admin-token";
const NEW_TOKEN_URL = "https://github.com/settings/personal-access-tokens/new";

// ---------- utilidades ----------

const slugify = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "item";

const uniqueId = (base: string, taken: Set<string>) => {
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  return id;
};

const readStoredToken = () => sessionStorage.getItem(TOKEN_KEY) ?? localStorage.getItem(TOKEN_KEY);
const clearStoredToken = () => {
  sessionStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
};

function describeError(error: unknown): string {
  if (error instanceof ConflictError) return `${error.message} Recargá los datos y volvé a hacer tus cambios.`;
  if (error instanceof GitHubError) {
    if (error.status === 401) return "El token no es válido o venció.";
    if (error.status === 403)
      return `GitHub no deja escribir con este token (necesita "Contents: Read and write"). Detalle: ${error.message}`;
    if (error.status === 404) return `El token no tiene acceso a ${REPO.owner}/${REPO.name}.`;
    return `GitHub respondió ${error.status}: ${error.message}`;
  }
  return error instanceof Error ? error.message : String(error);
}

function commitMessage(before: Snapshot, people: Member[], awards: Award[]) {
  const count = <T extends { id: string }>(a: T[], b: T[]) => a.filter((x) => !b.some((y) => y.id === x.id)).length;
  const parts = [
    [count(awards, before.awards), "categoría nueva", "categorías nuevas"],
    [count(before.awards, awards), "categoría borrada", "categorías borradas"],
    [count(people, before.people), "persona nueva", "personas nuevas"],
    [count(before.people, people), "persona borrada", "personas borradas"],
  ]
    .filter(([n]) => (n as number) > 0)
    .map(([n, one, many]) => `${n} ${n === 1 ? one : many}`);
  return `Panel de admin: ${parts.length ? parts.join(", ") : "actualizar premios y nominados"}`;
}

const inputClass =
  "w-full rounded-md bg-black/30 border border-white/15 px-3 py-2 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-primary";
const buttonClass =
  "rounded-md px-3 py-2 text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-white/70">
      {label}
      {children}
    </label>
  );
}

function CrownIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        d="M3 8.5l4.6 3.8L12 4l4.4 8.3L21 8.5 19.2 18H4.8L3 8.5z"
        fill="currentColor"
        stroke="#9a6a12"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <rect x="4.8" y="18" width="14.4" height="2.4" rx="0.6" fill="currentColor" />
    </svg>
  );
}

// ---------- aplicación ----------

export default function AdminApp({ base }: Props) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<{ login: string; avatar_url: string } | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [people, setPeople] = useState<Member[]>([]);
  const [awards, setAwards] = useState<Award[]>([]);
  const [photos, setPhotos] = useState<PendingPhotos>({});
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<Tab>("awards");
  const [busy, setBusy] = useState<Busy>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [openAward, setOpenAward] = useState<string | null>(null);

  const client = useMemo(() => (token ? createClient(token) : null), [token]);

  const applySnapshot = (next: Snapshot) => {
    setSnapshot(next);
    setPeople(next.people);
    setAwards(next.awards);
    setPhotos({});
  };

  const connect = useCallback(async (newToken: string, remember: boolean | null) => {
    setBusy("login");
    setNotice(null);
    try {
      const github = createClient(newToken);
      const [account, repo] = await Promise.all([github.user(), github.repo()]);
      if (repo.permissions?.push === false) {
        throw new Error(`Tu cuenta (${account.login}) no tiene permiso de escritura en ${REPO.owner}/${REPO.name}.`);
      }
      if (remember !== null) {
        clearStoredToken();
        (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, newToken);
      }
      setUser(account);
      setToken(newToken);
      setBusy("load");
      applySnapshot(await github.load());
    } catch (error) {
      if (remember === null && error instanceof GitHubError && error.status === 401) clearStoredToken();
      setToken(null);
      setUser(null);
      setNotice({ kind: "error", text: describeError(error) });
    } finally {
      setBusy(null);
    }
  }, []);

  useEffect(() => {
    const stored = readStoredToken();
    if (stored) void connect(stored, null);
  }, [connect]);

  const dirty = useMemo(
    () =>
      !!snapshot &&
      (JSON.stringify(people) !== JSON.stringify(snapshot.people) ||
        JSON.stringify(awards) !== JSON.stringify(snapshot.awards)),
    [snapshot, people, awards],
  );

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const problems = useMemo(() => {
    const list: string[] = [];
    awards.forEach((award) => !award.title.trim() && list.push(`Hay una categoría sin título (${award.id}).`));
    people.forEach((person) => !person.nickname.trim() && list.push(`Hay una persona sin apodo (${person.id}).`));
    return list;
  }, [awards, people]);

  const imageSrc = (person: Member) => previews[person.image] ?? `${base}${avatarOf(person).replace(/^\//, "")}`;

  // ----- premios -----

  const updateAward = (id: string, change: (award: Award) => Award) =>
    setAwards((list) => list.map((award) => (award.id === id ? change(award) : award)));

  const toggleNominee = (awardId: string, personId: string) =>
    updateAward(awardId, (award) =>
      award.nominees.includes(personId)
        ? {
            ...award,
            nominees: award.nominees.filter((id) => id !== personId),
            winners: award.winners.filter((id) => id !== personId),
          }
        : { ...award, nominees: [...award.nominees, personId] },
    );

  const toggleWinner = (awardId: string, personId: string) =>
    updateAward(awardId, (award) =>
      award.winners.includes(personId)
        ? { ...award, winners: award.winners.filter((id) => id !== personId) }
        : {
            ...award,
            winners: [...award.winners, personId],
            nominees: award.nominees.includes(personId) ? award.nominees : [...award.nominees, personId],
          },
    );

  const moveAward = (index: number, delta: number) =>
    setAwards((list) => {
      const target = index + delta;
      if (target < 0 || target >= list.length) return list;
      const copy = [...list];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });

  const removeAward = (award: Award) => {
    if (!window.confirm(`¿Borrar la categoría "${award.title || award.id}"?`)) return;
    setAwards((list) => list.filter((item) => item.id !== award.id));
  };

  const addAward = (title: string, enTitle: string) => {
    const id = uniqueId(slugify(title), new Set(awards.map((award) => award.id)));
    setAwards((list) => [...list, { id, title, enTitle, nominees: [], winners: [] }]);
    setOpenAward(id);
  };

  // ----- personas -----

  const registerPhoto = (personId: string, photo: ProcessedPhoto) => {
    const sitePath = `/members/${personId}-${Date.now().toString(36)}.${photo.ext}`;
    setPhotos((map) => ({ ...map, [sitePath]: { base64: photo.base64, dataUrl: photo.dataUrl } }));
    setPreviews((map) => ({ ...map, [sitePath]: photo.dataUrl }));
    return sitePath;
  };

  const updatePerson = (id: string, change: Partial<Member>) =>
    setPeople((list) => list.map((person) => (person.id === id ? { ...person, ...change } : person)));

  const changePhoto = async (personId: string, file: File) => {
    try {
      updatePerson(personId, { image: registerPhoto(personId, await processPhoto(file)) });
    } catch (error) {
      setNotice({ kind: "error", text: describeError(error) });
    }
  };

  const removePerson = (person: Member) => {
    if (!window.confirm(`¿Borrar a ${person.nickname || person.id}? También se quita de todas las categorías.`)) return;
    setPeople((list) => list.filter((item) => item.id !== person.id));
    setAwards((list) =>
      list.map((award) => ({
        ...award,
        nominees: award.nominees.filter((id) => id !== person.id),
        winners: award.winners.filter((id) => id !== person.id),
      })),
    );
  };

  const addPerson = (draft: Omit<Member, "id" | "image">, photo: ProcessedPhoto | null) => {
    const id = uniqueId(slugify(draft.nickname), new Set(people.map((person) => person.id)));
    const image = photo ? registerPhoto(id, photo) : "";
    setPeople((list) => [...list, { id, image, ...draft }]);
  };

  // ----- guardar / recargar / salir -----

  const save = async () => {
    if (!client || !snapshot || problems.length) return;
    setBusy("save");
    setNotice({ kind: "info", text: "Guardando en GitHub…" });
    try {
      const ids = new Set(people.map((person) => person.id));
      const cleanPeople = people.map((person) => ({
        ...person,
        nickname: person.nickname.trim(),
        champion: person.champion.trim(),
        description: { es: person.description.es.trim(), en: person.description.en.trim() },
      }));
      const cleanAwards = awards.map((award) => {
        const nominees = award.nominees.filter((id) => ids.has(id));
        return {
          ...award,
          title: award.title.trim(),
          enTitle: award.enTitle.trim(),
          nominees,
          winners: award.winners.filter((id) => nominees.includes(id)),
        };
      });

      const used = new Set(cleanPeople.map((person) => person.image).filter(Boolean));
      const uploads = Object.entries(photos)
        .filter(([path]) => used.has(path))
        .map(([path, photo]) => ({ path: `public${path}`, base64: photo.base64 }));
      const unused = snapshot.people
        .map((person) => person.image)
        .filter((path) => path && !used.has(path) && path.startsWith("/members/") && path !== DEFAULT_AVATAR)
        .map((path) => `public${path}`);

      const saved = await client.save(
        snapshot,
        { people: cleanPeople, awards: cleanAwards },
        uploads,
        unused,
        commitMessage(snapshot, cleanPeople, cleanAwards),
      );
      applySnapshot(saved);
      setNotice({
        kind: "ok",
        text: "¡Guardado! La web se actualiza sola en 1–2 minutos.",
        link: { href: `${REPO_URL}/actions`, label: "Ver el despliegue en GitHub" },
      });
    } catch (error) {
      setNotice({ kind: "error", text: describeError(error) });
    } finally {
      setBusy(null);
    }
  };

  const reload = async () => {
    if (!client) return;
    if (dirty && !window.confirm("Hay cambios sin guardar. ¿Descartarlos y recargar desde GitHub?")) return;
    setBusy("load");
    try {
      applySnapshot(await client.load());
      setNotice(null);
    } catch (error) {
      setNotice({ kind: "error", text: describeError(error) });
    } finally {
      setBusy(null);
    }
  };

  const discard = () => {
    if (snapshot && window.confirm("¿Descartar todos los cambios sin guardar?")) applySnapshot(snapshot);
  };

  const logout = () => {
    if (dirty && !window.confirm("Hay cambios sin guardar. ¿Salir igual?")) return;
    clearStoredToken();
    setToken(null);
    setUser(null);
    setSnapshot(null);
    setNotice(null);
  };

  // ----- vista -----

  if (!snapshot || !user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-10">
        {notice && <NoticeBanner notice={notice} />}
        {busy ? (
          <p className="text-center text-white/70 py-16">
            {busy === "login" ? "Comprobando el token…" : "Cargando datos desde GitHub…"}
          </p>
        ) : (
          <LoginForm onSubmit={connect} />
        )}
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 pb-32">
      <div className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div className="flex items-center gap-3">
          <img src={user.avatar_url} alt="" className="w-8 h-8 rounded-full" />
          <span className="text-sm text-white/80">
            Conectado como <strong className="text-white">{user.login}</strong>
          </span>
        </div>
        <div className="flex gap-2">
          <a href={base} target="_blank" rel="noreferrer" className={`${buttonClass} bg-white/10 hover:bg-white/20`}>
            Ver la web
          </a>
          <button type="button" onClick={reload} disabled={!!busy} className={`${buttonClass} bg-white/10 hover:bg-white/20`}>
            Recargar
          </button>
          <button type="button" onClick={logout} disabled={!!busy} className={`${buttonClass} bg-white/10 hover:bg-white/20`}>
            Salir
          </button>
        </div>
      </div>

      {notice && <NoticeBanner notice={notice} />}

      <div className="flex gap-2 border-b border-white/10 mb-6" role="tablist">
        {(
          [
            ["awards", `Categorías (${awards.length})`],
            ["people", `Personas (${people.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`px-4 py-2 text-sm font-semibold border-b-2 -mb-px transition-colors ${
              tab === key ? "border-primary text-primary" : "border-transparent text-white/60 hover:text-white"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "awards" ? (
        <div className="flex flex-col gap-3">
          <NewAwardForm onAdd={addAward} />
          {awards.map((award, index) => (
            <AwardCard
              key={award.id}
              award={award}
              people={people}
              imageSrc={imageSrc}
              open={openAward === award.id}
              first={index === 0}
              last={index === awards.length - 1}
              base={base}
              onToggle={() => setOpenAward(openAward === award.id ? null : award.id)}
              onChange={(change) => updateAward(award.id, (current) => ({ ...current, ...change }))}
              onNominee={(personId) => toggleNominee(award.id, personId)}
              onWinner={(personId) => toggleWinner(award.id, personId)}
              onNominateAll={() =>
                updateAward(award.id, (current) => ({ ...current, nominees: people.map((person) => person.id) }))
              }
              onClear={() => updateAward(award.id, (current) => ({ ...current, nominees: [], winners: [] }))}
              onMove={(delta) => moveAward(index, delta)}
              onRemove={() => removeAward(award)}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <NewPersonForm onAdd={addPerson} onError={(text) => setNotice({ kind: "error", text })} />
          <div className="grid gap-4 sm:grid-cols-2">
            {people.map((person) => (
              <PersonCard
                key={person.id}
                person={person}
                src={imageSrc(person)}
                nominations={awards.filter((award) => award.nominees.includes(person.id)).length}
                wins={awards.filter((award) => award.winners.includes(person.id)).length}
                onChange={(change) => updatePerson(person.id, change)}
                onPhoto={(file) => changePhoto(person.id, file)}
                onRemove={() => removePerson(person)}
              />
            ))}
          </div>
        </div>
      )}

      {(dirty || busy === "save") && (
        <div className="fixed bottom-0 inset-x-0 z-40 border-t border-primary/30 bg-[#140b22]/95 backdrop-blur">
          <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm">
              {problems.length ? (
                <span className="text-red-300">{problems[0]}</span>
              ) : (
                <span className="text-white/80">Tenés cambios sin guardar.</span>
              )}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={discard} disabled={!!busy} className={`${buttonClass} bg-white/10 hover:bg-white/20`}>
                Descartar
              </button>
              <button
                type="button"
                onClick={save}
                disabled={!!busy || problems.length > 0}
                className={`${buttonClass} bg-violet-600 hover:bg-violet-500 shadow-lg shadow-violet-900/50`}
              >
                {busy === "save" ? "Guardando…" : "Guardar y publicar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- componentes ----------

function NoticeBanner({ notice }: { notice: NonNullable<Notice> }) {
  const tone = {
    info: "border-primary/40 bg-primary/10 text-white",
    ok: "border-emerald-400/40 bg-emerald-400/10 text-emerald-100",
    error: "border-red-400/40 bg-red-500/10 text-red-100",
  }[notice.kind];
  return (
    <div className={`rounded-lg border px-4 py-3 text-sm mb-4 ${tone}`} role={notice.kind === "error" ? "alert" : "status"}>
      {notice.text}{" "}
      {notice.link && (
        <a href={notice.link.href} target="_blank" rel="noreferrer" className="underline font-medium">
          {notice.link.label}
        </a>
      )}
    </div>
  );
}

function LoginForm({ onSubmit }: { onSubmit: (token: string, remember: boolean) => void }) {
  const [value, setValue] = useState("");
  const [remember, setRemember] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (value.trim()) onSubmit(value.trim(), remember);
  };

  return (
    <form onSubmit={submit} className="rounded-xl border border-primary/30 bg-[#140b22] p-6 flex flex-col gap-4">
      <h2 className="text-xl font-bold">Entrar al panel</h2>
      <p className="text-sm text-white/75">
        Los cambios se guardan en el repositorio{" "}
        <a href={REPO_URL} target="_blank" rel="noreferrer" className="text-primary underline">
          {REPO.owner}/{REPO.name}
        </a>
        , así que necesitás un token de GitHub con permiso de escritura en él. Tu cuenta tiene que ser dueña o colaboradora del
        repositorio.
      </p>
      <ol className="text-sm text-white/75 list-decimal pl-5 flex flex-col gap-1">
        <li>
          Abrí{" "}
          <a href={NEW_TOKEN_URL} target="_blank" rel="noreferrer" className="text-primary underline">
            Crear token (fine-grained)
          </a>
          .
        </li>
        <li>
          En <em>Repository access</em> elegí <em>Only select repositories</em> → <strong>{REPO.name}</strong>.
        </li>
        <li>
          En <em>Permissions → Contents</em> elegí <strong>Read and write</strong>.
        </li>
        <li>Generalo y pegalo acá.</li>
      </ol>
      <Field label="Token de GitHub">
        <input
          type="password"
          autoComplete="off"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          className={inputClass}
          placeholder="github_pat_…"
        />
      </Field>
      <label className="flex items-center gap-2 text-sm text-white/80">
        <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
        Recordar en este navegador (solo en tu dispositivo)
      </label>
      <button
        type="submit"
        disabled={!value.trim()}
        className={`${buttonClass} bg-violet-600 hover:bg-violet-500 self-start px-5`}
      >
        Entrar
      </button>
    </form>
  );
}

function NewAwardForm({ onAdd }: { onAdd: (title: string, enTitle: string) => void }) {
  const [title, setTitle] = useState("");
  const [enTitle, setEnTitle] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    onAdd(title.trim(), enTitle.trim());
    setTitle("");
    setEnTitle("");
  };

  return (
    <form onSubmit={submit} className="rounded-xl border border-dashed border-primary/40 p-4 flex flex-wrap items-end gap-3">
      <div className="flex-1 min-w-48">
        <Field label="Nueva categoría (español)">
          <input value={title} onChange={(event) => setTitle(event.target.value)} className={inputClass} placeholder="Ej.: Jugada del año" />
        </Field>
      </div>
      <div className="flex-1 min-w-48">
        <Field label="En inglés (opcional)">
          <input value={enTitle} onChange={(event) => setEnTitle(event.target.value)} className={inputClass} placeholder="Ej.: Play of the year" />
        </Field>
      </div>
      <button type="submit" disabled={!title.trim()} className={`${buttonClass} bg-violet-600 hover:bg-violet-500`}>
        + Agregar categoría
      </button>
    </form>
  );
}

interface AwardCardProps {
  award: Award;
  people: Member[];
  imageSrc: (person: Member) => string;
  open: boolean;
  first: boolean;
  last: boolean;
  base: string;
  onToggle: () => void;
  onChange: (change: Partial<Award>) => void;
  onNominee: (personId: string) => void;
  onWinner: (personId: string) => void;
  onNominateAll: () => void;
  onClear: () => void;
  onMove: (delta: number) => void;
  onRemove: () => void;
}

function AwardCard(props: AwardCardProps) {
  const { award, people, open } = props;
  const winners = people.filter((person) => award.winners.includes(person.id));

  return (
    <div className={`rounded-xl border bg-white/5 ${open ? "border-primary/50" : "border-white/10"}`}>
      <div className="flex items-center gap-3 p-3">
        <button type="button" onClick={props.onToggle} className="flex-1 text-left flex items-center gap-3 min-w-0" aria-expanded={open}>
          <span className={`text-white/50 transition-transform ${open ? "rotate-90" : ""}`}>▶</span>
          <span className="min-w-0">
            <span className="block font-semibold truncate">{award.title || <em className="text-red-300">Sin título</em>}</span>
            <span className="block text-xs text-white/55">
              {award.nominees.length} nominados
              {winners.length > 0 && (
                <span className="text-gold"> · 👑 {winners.map((person) => person.nickname).join(", ")}</span>
              )}
            </span>
          </span>
        </button>
        <div className="flex gap-1">
          <button type="button" onClick={() => props.onMove(-1)} disabled={props.first} className={`${buttonClass} bg-white/10 hover:bg-white/20 px-2`} aria-label="Subir">
            ↑
          </button>
          <button type="button" onClick={() => props.onMove(1)} disabled={props.last} className={`${buttonClass} bg-white/10 hover:bg-white/20 px-2`} aria-label="Bajar">
            ↓
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-white/10 p-4 flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Título (español)">
              <input value={award.title} onChange={(event) => props.onChange({ title: event.target.value })} className={inputClass} />
            </Field>
            <Field label="Título (inglés, opcional)">
              <input
                value={award.enTitle}
                onChange={(event) => props.onChange({ enTitle: event.target.value })}
                className={inputClass}
                placeholder="Si queda vacío se usa el español"
              />
            </Field>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-white/75">
              Tocá a alguien para <strong>nominarlo</strong>; tocá la corona para hacerlo <strong className="text-gold">ganador</strong>.
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={props.onNominateAll} className={`${buttonClass} bg-white/10 hover:bg-white/20 text-xs`}>
                Nominar a todos
              </button>
              <button type="button" onClick={props.onClear} className={`${buttonClass} bg-white/10 hover:bg-white/20 text-xs`}>
                Quitar a todos
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {people.map((person) => {
              const nominated = award.nominees.includes(person.id);
              const winner = award.winners.includes(person.id);
              return (
                <div
                  key={person.id}
                  className={`rounded-xl border p-2 flex flex-col items-center gap-2 transition-colors ${
                    winner ? "border-gold bg-gold/10" : nominated ? "border-primary/70 bg-primary/10" : "border-white/10"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => props.onNominee(person.id)}
                    aria-pressed={nominated}
                    className={`flex flex-col items-center gap-1 ${nominated ? "" : "opacity-50 hover:opacity-80"}`}
                  >
                    <img src={props.imageSrc(person)} alt="" className={`w-14 h-14 rounded-full object-cover ${nominated ? "" : "grayscale"}`} />
                    <span className="text-sm font-medium">{person.nickname || "—"}</span>
                    <span className="text-[11px] uppercase tracking-wider text-white/60">{nominated ? "Nominado" : "No nominado"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => props.onWinner(person.id)}
                    aria-pressed={winner}
                    title={winner ? "Quitar como ganador" : "Marcar como ganador"}
                    className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-xs border ${
                      winner ? "border-gold text-gold bg-gold/15" : "border-white/15 text-white/45 hover:text-gold hover:border-gold/60"
                    }`}
                  >
                    <CrownIcon className="w-3.5 h-3.5" /> Ganador
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <span className="text-xs text-white/45">
              Enlace: <code>{props.base}premiados/?category={award.id}</code>
            </span>
            <button type="button" onClick={props.onRemove} className={`${buttonClass} bg-red-500/15 text-red-200 hover:bg-red-500/30`}>
              Borrar categoría
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function PhotoPicker({ onPick, label }: { onPick: (file: File) => void; label: string }) {
  return (
    <label className={`${buttonClass} bg-white/10 hover:bg-white/20 cursor-pointer text-xs inline-block`}>
      {label}
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onPick(file);
          event.target.value = "";
        }}
      />
    </label>
  );
}

interface PersonCardProps {
  person: Member;
  src: string;
  nominations: number;
  wins: number;
  onChange: (change: Partial<Member>) => void;
  onPhoto: (file: File) => void;
  onRemove: () => void;
}

function PersonCard({ person, src, nominations, wins, onChange, onPhoto, onRemove }: PersonCardProps) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-4 flex flex-col gap-3">
      <div className="flex items-center gap-4">
        <img src={src} alt="" className={`w-16 h-16 rounded-full object-cover ${person.pillar ? "ring-2 ring-gold" : ""}`} />
        <div className="flex flex-col gap-1 min-w-0">
          <span className="font-semibold truncate">{person.nickname || "—"}</span>
          <span className="text-xs text-white/55">
            {nominations} nominaciones · {wins} {wins === 1 ? "premio" : "premios"}
          </span>
          <div className="flex gap-2">
            <PhotoPicker onPick={onPhoto} label="Cambiar foto" />
            {person.image && (
              <button type="button" onClick={() => onChange({ image: "" })} className={`${buttonClass} bg-white/10 hover:bg-white/20 text-xs`}>
                Quitar foto
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="grid gap-3 grid-cols-2">
        <Field label="Apodo">
          <input value={person.nickname} onChange={(event) => onChange({ nickname: event.target.value })} className={inputClass} />
        </Field>
        <Field label="Campeón">
          <input value={person.champion} onChange={(event) => onChange({ champion: event.target.value })} className={inputClass} />
        </Field>
        <Field label="Frase (español)">
          <input
            value={person.description.es}
            onChange={(event) => onChange({ description: { ...person.description, es: event.target.value } })}
            className={inputClass}
          />
        </Field>
        <Field label="Frase (inglés)">
          <input
            value={person.description.en}
            onChange={(event) => onChange({ description: { ...person.description, en: event.target.value } })}
            className={inputClass}
          />
        </Field>
      </div>
      <div className="flex items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-sm text-white/80">
          <input type="checkbox" checked={person.pillar} onChange={(event) => onChange({ pillar: event.target.checked })} />
          Es pilar de la gang
        </label>
        <button type="button" onClick={onRemove} className={`${buttonClass} bg-red-500/15 text-red-200 hover:bg-red-500/30 text-xs`}>
          Borrar
        </button>
      </div>
    </div>
  );
}

function NewPersonForm({
  onAdd,
  onError,
}: {
  onAdd: (draft: Omit<Member, "id" | "image">, photo: ProcessedPhoto | null) => void;
  onError: (text: string) => void;
}) {
  const empty = { nickname: "", champion: "", es: "", en: "", pillar: false };
  const [draft, setDraft] = useState(empty);
  const [photo, setPhoto] = useState<ProcessedPhoto | null>(null);

  const pick = async (file: File) => {
    try {
      setPhoto(await processPhoto(file));
    } catch (error) {
      onError(error instanceof Error ? error.message : String(error));
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.nickname.trim()) return;
    onAdd(
      {
        nickname: draft.nickname.trim(),
        champion: draft.champion.trim(),
        pillar: draft.pillar,
        description: { es: draft.es.trim(), en: draft.en.trim() },
      },
      photo,
    );
    setDraft(empty);
    setPhoto(null);
  };

  return (
    <form onSubmit={submit} className="rounded-xl border border-dashed border-primary/40 p-4 flex flex-col gap-3">
      <h3 className="font-semibold">Agregar persona</h3>
      <div className="flex flex-wrap items-center gap-4">
        {photo ? (
          <img src={photo.dataUrl} alt="" className="w-16 h-16 rounded-full object-cover" />
        ) : (
          <div className="w-16 h-16 rounded-full bg-white/10 grid place-items-center text-white/40 text-xs">Sin foto</div>
        )}
        <PhotoPicker onPick={pick} label={photo ? "Cambiar foto" : "Elegir foto"} />
        <span className="text-xs text-white/50">Se recorta en cuadrado y se achica a 256 px.</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Apodo *">
          <input value={draft.nickname} onChange={(event) => setDraft({ ...draft, nickname: event.target.value })} className={inputClass} required />
        </Field>
        <Field label="Campeón">
          <input value={draft.champion} onChange={(event) => setDraft({ ...draft, champion: event.target.value })} className={inputClass} />
        </Field>
        <Field label="Frase (español)">
          <input value={draft.es} onChange={(event) => setDraft({ ...draft, es: event.target.value })} className={inputClass} />
        </Field>
        <Field label="Frase (inglés)">
          <input value={draft.en} onChange={(event) => setDraft({ ...draft, en: event.target.value })} className={inputClass} />
        </Field>
      </div>
      <div className="flex items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-sm text-white/80">
          <input type="checkbox" checked={draft.pillar} onChange={(event) => setDraft({ ...draft, pillar: event.target.checked })} />
          Es pilar de la gang
        </label>
        <button type="submit" disabled={!draft.nickname.trim()} className={`${buttonClass} bg-violet-600 hover:bg-violet-500`}>
          + Agregar persona
        </button>
      </div>
    </form>
  );
}
