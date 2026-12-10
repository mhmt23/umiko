export type Who = 'bebek' | 'anne';
export type EvType = 'mama' | 'emzirme' | 'bez' | 'uyku' | 'ates' | 'semptom' | 'ilac' | 'not';

export interface Ev {
  id: string;
  type: EvType;
  who: Who;
  t: number;
  value?: number | null;
  detail?: string;
  medId?: string;
  medName?: string;
  by?: string;
}

export interface Med {
  id: string;
  who: Who;
  name: string;
  dose: string;
  everyH: number;
  start: number;
  until?: string; // YYYY-MM-DD
  note?: string;
  active: boolean;
}

export type Cat = 'evrak' | 'izin' | 'asi' | 'saglik' | 'diger';

export interface Task {
  id: string;
  title: string;
  cat: Cat;
  due?: string; // YYYY-MM-DD
  remind: number; // kaç gün önce
  done: boolean;
  note?: string;
}

export interface Lab {
  id: string;
  date: string;
  who: Who;
  name: string;
  value: string;
  unit?: string;
  range?: string;
  note?: string;
}

export interface Settings {
  name?: string;
  birth?: number | null;
  weight?: string;
  feedH?: number;
}

export interface Data {
  settings: Settings;
  events: Ev[];
  meds: Med[];
  tasks: Task[];
  labs: Lab[];
}

export type Col = 'events' | 'meds' | 'tasks' | 'labs';

export const EMPTY: Data = { settings: { feedH: 3 }, events: [], meds: [], tasks: [], labs: [] };
