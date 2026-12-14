// Everything the owner is likely to change lives in this file.
// Prices are in rand. The server charges from here, never from what the browser sends.

export const catalog = {
  // EXAMPLE DATA. Replace prices, hours and location, then set this to false
  // to remove the "example prices" notice from the website.
  isExample: true,

  sizes: [
    { id: 'car', name: 'Hatch or sedan' },
    { id: 'large', name: 'SUV, bakkie or van' },
  ],

  packages: [
    {
      id: 'express-wash',
      name: 'Express Wash',
      summary: 'A proper hand wash for a car that just needs freshening up.',
      duration: '45 min',
      price: { car: 180, large: 230 },
      mobile: true,
      includes: ['Hand wash and dry', 'Wheels and tyre shine', 'Quick vacuum', 'Windows inside and out'],
    },
    {
      id: 'full-valet',
      name: 'Full Valet',
      summary: 'Inside and out, including the places you stopped looking at.',
      duration: '2 to 3 hours',
      price: { car: 650, large: 800 },
      mobile: true,
      includes: ['Everything in Express Wash', 'Seats and carpets shampooed', 'Dash, doors and trim cleaned', 'Spray wax finish'],
    },
    {
      id: 'engine-interior',
      name: 'Interior and Engine Bay',
      summary: 'Deep clean for the cabin, then the bonnet goes up.',
      duration: '3 to 4 hours',
      price: { car: 950, large: 1200 },
      mobile: false,
      includes: ['Cabin steam clean', 'Leather cleaned and fed', 'Odour treatment', 'Engine bay degrease and dress'],
    },
    {
      id: 'paint-correction',
      name: 'Paint Correction',
      summary: 'Machine polishing to take out swirls and bring back the colour.',
      duration: '1 day',
      price: { car: 2200, large: 2800 },
      mobile: false,
      includes: ['Full decontamination wash', 'Clay bar treatment', 'Two-stage machine polish', 'Sealant finish'],
    },
    {
      id: 'ceramic-coating',
      name: 'Ceramic Coating',
      summary: 'Corrected paint, locked in under a hard, glossy layer.',
      duration: '2 days',
      price: { car: 4500, large: 5500 },
      mobile: false,
      includes: ['Single-stage paint correction', 'Ceramic coat on all paintwork', 'Wheel faces coated', 'Indoor curing time'],
    },
  ],

  // Billed monthly. "credits" are the bookings a member can make each calendar month at no charge.
  plans: [
    { id: 'street', name: 'Street', price: 329, summary: 'Keep the daily clean.', credits: { 'express-wash': 2 } },
    { id: 'cruise', name: 'Cruise', price: 899, summary: 'Always ready for the weekend.', credits: { 'express-wash': 2, 'full-valet': 1 } },
    { id: 'show', name: 'Show', price: 1499, summary: 'For the car people walk over to.', credits: { 'express-wash': 4, 'full-valet': 1, 'engine-interior': 1 } },
  ],

  location: {
    name: 'Johannesburg workshop',
    address: 'Johannesburg, Gauteng',
    mobileArea: 'Greater Johannesburg',
    mobileFee: 150,
    hours: 'Monday to Saturday, 08:00 to 17:30',
  },

  booking: {
    closedDays: [0], // 0 is Sunday
    slots: ['08:00', '10:30', '13:00', '15:30'],
    daysAhead: 30,
    leadHours: 2,
    holdMinutes: 30, // how long an unpaid slot is kept
  },
};

export const findPackage = (id) => catalog.packages.find((p) => p.id === id);
export const findPlan = (id) => catalog.plans.find((p) => p.id === id);
