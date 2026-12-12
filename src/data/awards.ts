import type { MemberId } from "./members";

interface Award {
    id: string;
    title: string;
    enTitle: string;
    winners: readonly MemberId[];
}

// Premios con ganador. Todos los miembros quedan nominados; los ganadores se destacan.
export const awards = [
    {
        id: "pilares",
        title: "Los Pilares de la Gang",
        enTitle: "Pillars of the Gang",
        winners: ["shaytan", "tanbianca", "matu"],
    },
    {
        id: "cerebro",
        title: "El cerebro de la banda",
        enTitle: "The brains of the gang",
        winners: ["shaytan"],
    },
    {
        id: "sosten",
        title: "El sostén del grupo",
        enTitle: "The backbone of the group",
        winners: ["tanbianca"],
    },
    {
        id: "alma",
        title: "El alma de la banda",
        enTitle: "The soul of the gang",
        winners: ["matu"],
    },
    {
        id: "viento",
        title: "El viento que nos unía",
        enTitle: "The wind that united us",
        winners: ["asyozu"],
    },
    {
        id: "alegria",
        title: "La alegría del grupo",
        enTitle: "The joy of the group",
        winners: ["xzi"],
    },
    {
        id: "chispa",
        title: "La chispa eterna",
        enTitle: "The eternal spark",
        winners: ["joaco"],
    },
    {
        id: "fuerza",
        title: "La fuerza que guiaba",
        enTitle: "The guiding force",
        winners: ["mareux"],
    },
] as const satisfies readonly Award[];

export type AwardId = (typeof awards)[number]["id"];
