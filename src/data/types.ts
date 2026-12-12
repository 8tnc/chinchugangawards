// Tipos compartidos por la web y el panel de admin.
// Los datos viven en people.json y awards.json, que el panel edita mediante commits en GitHub.

export type MemberId = string;

export interface Member {
    id: MemberId;
    nickname: string;
    champion: string;
    /** Ruta dentro de public/, p. ej. "/members/matu.webp". Vacía = avatar por defecto. */
    image: string;
    /** Los pilares de la Chinchu Gang (página Pilares) */
    pillar: boolean;
    description: { es: string; en: string };
}

export interface Award {
    id: string;
    title: string;
    enTitle: string;
    nominees: MemberId[];
    winners: MemberId[];
}

export const DEFAULT_AVATAR = "/members/default.webp";

export const avatarOf = (member: Pick<Member, "image">): string => member.image || DEFAULT_AVATAR;
