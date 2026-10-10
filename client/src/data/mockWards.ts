export interface Ward {
  id: string;
  code: string;
  number: number;
  name: string;
  sectorName: string;
  fullName: string;
}

export const MUNICIPAL_WARDS: Ward[] = [
  { id: "1", code: "W-01", number: 1, name: "Ward 1", sectorName: "North Sector", fullName: "Ward 1 - North Sector" },
  { id: "2", code: "W-02", number: 2, name: "Ward 2", sectorName: "Civil Lines", fullName: "Ward 2 - Civil Lines" },
  { id: "3", code: "W-03", number: 3, name: "Ward 3", sectorName: "Railway Colony", fullName: "Ward 3 - Railway Colony" },
  { id: "4", code: "W-04", number: 4, name: "Ward 4", sectorName: "Market Area", fullName: "Ward 4 - Market Area" },
  { id: "5", code: "W-05", number: 5, name: "Ward 5", sectorName: "Central Zone", fullName: "Ward 5 - Central Zone" },
  { id: "6", code: "W-06", number: 6, name: "Ward 6", sectorName: "East Extension", fullName: "Ward 6 - East Extension" },
  { id: "7", code: "W-07", number: 7, name: "Ward 7", sectorName: "Shastri Nagar", fullName: "Ward 7 - Shastri Nagar" },
  { id: "8", code: "W-08", number: 8, name: "Ward 8", sectorName: "Old Mandi", fullName: "Ward 8 - Old Mandi" },
  { id: "9", code: "W-09", number: 9, name: "Ward 9", sectorName: "Industrial Belt", fullName: "Ward 9 - Industrial Belt" },
  { id: "10", code: "W-10", number: 10, name: "Ward 10", sectorName: "South Point", fullName: "Ward 10 - South Point" },
  { id: "11", code: "W-11", number: 11, name: "Ward 11", sectorName: "Subhash Park", fullName: "Ward 11 - Subhash Park" },
  { id: "12", code: "W-12", number: 12, name: "Ward 12", sectorName: "Nehru Enclave", fullName: "Ward 12 - Nehru Enclave" },
  { id: "13", code: "W-13", number: 13, name: "Ward 13", sectorName: "University Ridge", fullName: "Ward 13 - University Ridge" },
  { id: "14", code: "W-14", number: 14, name: "Ward 14", sectorName: "West Gate", fullName: "Ward 14 - West Gate" },
  { id: "15", code: "W-15", number: 15, name: "Ward 15", sectorName: "Greenfield Valley", fullName: "Ward 15 - Greenfield Valley" },
];

export const getWardById = (id: string | number): Ward | undefined => {
  const normalizedId = String(id);
  return MUNICIPAL_WARDS.find((w) => w.id === normalizedId || String(w.number) === normalizedId);
};
