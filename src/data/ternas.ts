import type { AwardId } from "./awards";

interface Terna {
    es: string;
    en: string;
    /** Si la terna ya tiene ganador, enlaza a su premio en /premiados */
    award?: AwardId;
}

export const ternas: Terna[] = [
    { es: "Los Pilares de la Gang", en: "Pillars of the Gang", award: "pilares" },
    { es: "El cerebro de la banda", en: "The brains of the gang", award: "cerebro" },
    { es: "El sostén del grupo", en: "The backbone of the group", award: "sosten" },
    { es: "El alma de la banda", en: "The soul of the gang", award: "alma" },
    { es: "El viento que nos unía", en: "The wind that united us", award: "viento" },
    { es: "La alegría del grupo", en: "The joy of the group", award: "alegria" },
    { es: "La chispa eterna", en: "The eternal spark", award: "chispa" },
    { es: "La fuerza que guiaba", en: "The guiding force", award: "fuerza" },
    { es: "Tilteo del año", en: "Tilt of the year" },
    { es: "Clip del año", en: "Clip of the year" },
    { es: "Fail del año", en: "Fail of the year" },
    { es: "Dupla del año", en: "Duo of the year" },
    { es: "Pentakill del año", en: "Pentakill of the year" },
    { es: "Meme del año", en: "Meme of the year" },
    { es: "Partida del año", en: "Game of the year" },
];
