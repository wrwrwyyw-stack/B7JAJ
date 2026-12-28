export const AIRCRAFT_MODELS=[
  ['swept-jet','نفاثة انسيابية'],['flying-wing','جناح طائر'],
  ['airliner','ركاب'],['cargo','شحن'],['private-jet','نفاثة خاصة'],
  ['biplane','ثنائية السطح'],['seaplane','مائية'],['turboprop','توربينية'],
  ['agricultural','زراعية'],['glider','شراعية'],
] as const;
export type AircraftModel=typeof AIRCRAFT_MODELS[number][0];
