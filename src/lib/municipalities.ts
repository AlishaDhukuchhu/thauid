export interface MunicipalityOption {
  code: string;
  name: string;
  province: string;
  center: [number, number]; // [lng, lat]
  maxWard: number;
}

export const DEFAULT_CENTER: [number, number] = [85.4298, 27.671]; // Bhaktapur / Kathmandu Valley
export const DEFAULT_ZOOM = 15;

export const MUNICIPALITIES: readonly MunicipalityOption[] = [
  { code: "BKT", name: "Bhaktapur", province: "Bagmati", center: [85.4298, 27.671], maxWard: 10 },
  { code: "KTM", name: "Kathmandu", province: "Bagmati", center: [85.324, 27.7172], maxWard: 32 },
  { code: "LTP", name: "Lalitpur", province: "Bagmati", center: [85.324, 27.6644], maxWard: 29 },
  { code: "MTH", name: "Madhyapur Thimi", province: "Bagmati", center: [85.3875, 27.6806], maxWard: 9 },
  { code: "KRT", name: "Kirtipur", province: "Bagmati", center: [85.2775, 27.6787], maxWard: 10 },
  { code: "PKR", name: "Pokhara", province: "Gandaki", center: [83.9856, 28.2096], maxWard: 32 },
  { code: "BHR", name: "Bharatpur", province: "Bagmati", center: [84.4297, 27.6833], maxWard: 29 },
  { code: "BRT", name: "Biratnagar", province: "Koshi", center: [87.2718, 26.4525], maxWard: 19 },
  { code: "BRG", name: "Birgunj", province: "Madhesh", center: [84.8767, 27.0104], maxWard: 32 },
  { code: "DHR", name: "Dharan", province: "Koshi", center: [87.2835, 26.8125], maxWard: 20 },
  { code: "ITH", name: "Itahari", province: "Koshi", center: [87.2747, 26.6646], maxWard: 20 },
  { code: "BTW", name: "Butwal", province: "Lumbini", center: [83.4484, 27.7006], maxWard: 19 },
  { code: "HTD", name: "Hetauda", province: "Bagmati", center: [85.0322, 27.4284], maxWard: 19 },
  { code: "JNK", name: "Janakpur", province: "Madhesh", center: [85.9263, 26.7288], maxWard: 25 },
  { code: "NPG", name: "Nepalgunj", province: "Lumbini", center: [81.6167, 28.05], maxWard: 23 },
  { code: "DHG", name: "Dhangadhi", province: "Sudurpashchim", center: [80.5898, 28.6989], maxWard: 19 },
] as const;

const MUNICIPALITY_BY_NAME = new Map(
  MUNICIPALITIES.map((m) => [m.name.toLowerCase(), m])
);

const MUNICIPALITY_BY_CODE = new Map(
  MUNICIPALITIES.map((m) => [m.code.toUpperCase(), m])
);

export function getMunicipalityByName(name: string): MunicipalityOption {
  return MUNICIPALITY_BY_NAME.get(name.toLowerCase()) ?? MUNICIPALITIES[0];
}

export function getMunicipalityByCode(code: string): MunicipalityOption | undefined {
  return MUNICIPALITY_BY_CODE.get(code.toUpperCase());
}
