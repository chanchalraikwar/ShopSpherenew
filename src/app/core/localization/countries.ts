export interface Country {
  code: string;
  name: string;
  currency: string;
  shortName: string;
  flag: string;
  flagUrl: string;
}

export const COUNTRIES: Country[] = [
  {
    code: 'CA',
    name: 'Canada',
    currency: 'CAD',
    shortName: 'CAN',
    flag: '🇨🇦',
    flagUrl: 'images/flags/ca.svg'
  },
  {
    code: 'IN',
    name: 'India',
    currency: 'INR',
    shortName: 'IND',
    flag: '🇮🇳',
    flagUrl: 'images/flags/in.svg'
  },
  {
    code: 'US',
    name: 'United States',
    currency: 'USD',
    shortName: 'USA',
    flag: '🇺🇸',
    flagUrl: 'images/flags/us.svg'
  }
];