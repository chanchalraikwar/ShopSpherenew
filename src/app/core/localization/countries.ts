export interface Country {
  code: string;
  name: string;
  currency: string;
  shortName: string;
  flag: string;
}

export const COUNTRIES: Country[] = [
  {
    code: 'CA',
    name: 'Canada',
    currency: 'CAD',
    shortName: 'CAN',
    flag: '🇨🇦'
  },
  {
    code: 'IN',
    name: 'India',
    currency: 'INR',
    shortName: 'IND',
    flag: '🇮🇳'
  },
  {
    code: 'US',
    name: 'United States',
    currency: 'USD',
    shortName: 'USA',
    flag: '🇺🇸'
  }
];