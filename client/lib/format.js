export const rand = (n) => `R${String(n).replace(/\B(?=(\d{3})+$)/g, ' ')}`;

export const longDate = (date) =>
  new Date(`${date.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-ZA', {
    weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });

export const INSTAGRAM = 'https://www.instagram.com/officialpolapimp_customs/';
