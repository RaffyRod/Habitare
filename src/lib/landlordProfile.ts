export type LandlordIdType = "cedula" | "rnc";

export type LandlordProfile = {
  name: string;
  idType: LandlordIdType;
  idNumber: string;
  phone: string;
  city: string;
  address: string;
};

const STORAGE_KEY = "habitare-landlord-profile";

export const DEFAULT_LANDLORD: LandlordProfile = {
  name: "Mariel Moreta",
  idType: "cedula",
  idNumber: "40220532820",
  phone: "8495815572",
  city: "Santo Domingo Norte",
  address: "Calle Penetración No. 65",
};

export function landlordIdLabel(type: LandlordIdType): string {
  return type === "rnc" ? "RNC" : "Cédula";
}

export function loadLandlordProfile(): LandlordProfile {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return { ...DEFAULT_LANDLORD };
  const parsed = JSON.parse(raw) as Partial<LandlordProfile>;
  return {
    name: parsed.name ?? DEFAULT_LANDLORD.name,
    idType: parsed.idType === "rnc" ? "rnc" : "cedula",
    idNumber: parsed.idNumber ?? DEFAULT_LANDLORD.idNumber,
    phone: parsed.phone ?? DEFAULT_LANDLORD.phone,
    city: parsed.city ?? DEFAULT_LANDLORD.city,
    address: parsed.address ?? DEFAULT_LANDLORD.address,
  };
}

export function saveLandlordProfile(profile: LandlordProfile): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
}
