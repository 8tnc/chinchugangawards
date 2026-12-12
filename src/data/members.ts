export type MemberId =
    | "shaytan"
    | "tanbianca"
    | "matu"
    | "asyozu"
    | "xzi"
    | "joaco"
    | "mareux";

export interface Member {
    id: MemberId;
    nickname: string;
    champion: string;
    image: string;
    /** Los tres pilares de la Chinchu Gang */
    pillar: boolean;
    description: { es: string; en: string };
}

export const members: Member[] = [
    {
        id: "shaytan",
        nickname: "Shaytan",
        champion: "Kassadin",
        image: "/members/shaytan.webp",
        pillar: true,
        description: { es: "El cerebro de la banda.", en: "The brains of the gang." },
    },
    {
        id: "tanbianca",
        nickname: "Tanbianca",
        champion: "Nautilus",
        image: "/members/tanbianca.webp",
        pillar: true,
        description: { es: "El sostén del grupo.", en: "The backbone of the group." },
    },
    {
        id: "matu",
        nickname: "Matu",
        champion: "Aphelios",
        image: "/members/matu.webp",
        pillar: true,
        description: { es: "El alma de la banda.", en: "The soul of the gang." },
    },
    {
        id: "asyozu",
        nickname: "Asyozu",
        champion: "Yasuo",
        image: "/members/asyozu.webp",
        pillar: false,
        description: { es: "El viento que nos unía.", en: "The wind that brought us together." },
    },
    {
        id: "xzi",
        nickname: "Xzi",
        champion: "Nilah",
        image: "/members/xzi.webp",
        pillar: false,
        description: { es: "La alegría del grupo.", en: "The joy of the group." },
    },
    {
        id: "joaco",
        nickname: "Joaco",
        champion: "Zoe",
        image: "/members/joaco.webp",
        pillar: false,
        description: { es: "La chispa eterna.", en: "The eternal spark." },
    },
    {
        id: "mareux",
        nickname: "Mareux",
        champion: "Hecarim",
        image: "/members/mareux.webp",
        pillar: false,
        description: { es: "La fuerza que guiaba.", en: "The force that guided us." },
    },
];
