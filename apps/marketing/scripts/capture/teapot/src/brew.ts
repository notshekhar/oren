export interface Brew {
  tea: string;
  degrees: number;
  duration: number;
}

export const BREWS: Brew[] = [
  { tea: "green", degrees: 80, duration: 120 },
  { tea: "black", degrees: 96, duration: 240 },
  { tea: "oolong", degrees: 90, duration: 180 },
  { tea: "white", degrees: 75, duration: 150 },
];
