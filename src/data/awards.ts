import data from "./awards.json";
import { members } from "./members";
import type { Award } from "./types";

export type { Award } from "./types";

const known = new Set(members.map((member) => member.id));

// Se edita desde el panel de admin (/admin) o a mano en awards.json.
// Por seguridad se ignoran personas que ya no existen y todo ganador cuenta como nominado.
export const awards: Award[] = (data as Award[]).map((award) => {
    const winners = award.winners.filter((id) => known.has(id));
    const nominees = [...new Set([...award.nominees, ...winners])].filter((id) => known.has(id));
    return { ...award, enTitle: award.enTitle || award.title, nominees, winners };
});
