// Generates seed/players.json: 80 FICTIONAL players. Run: node scripts/make-players.js
const fs = require('fs'), path = require('path');
let s = 20261231;
const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));

const names = {
  'India': [['Arjun','Vihaan','Rohan','Kabir','Ishaan','Dev','Nikhil','Aditya','Karthik','Surya','Manav','Pranav'], ['Velmore','Tarakesh','Nandivar','Kolluru','Ravendra','Suvarnan','Malhan','Ilango','Bhargan','Chettur']],
  'Australia': [['Jake','Lachlan','Cooper','Mitch','Flynn'], ['Harrowgate','Dunmarr','Kessler','Brackwell','Ashcombe']],
  'England': [['Harry','Ollie','Toby','Reece','Freddie'], ['Pemberly','Stainforth','Wrexley','Ambrose','Coldwell']],
  'South Africa': [['Ruan','Thabo','Wian','Sipho','Dewald'], ['Van Raalte','Mokwena','Steyler','Dlamoyo','Kruissen']],
  'New Zealand': [['Finn','Rory','Tane','Blair'], ['Marlowe','Rangihau','Penwarden','Kirkbride']],
  'West Indies': [['Kemar','Delroy','Jaylen','Shimron'], ['Belgrove','Fontaine','Marchmont','Liverpool-Ray']],
  'Sri Lanka': [['Kusal','Dinesh','Pathum','Nuwan'], ['Weeraratne','Halloluwa','Senavira','Mendarage']],
  'Afghanistan': [['Zahir','Ibrahim','Naveed','Farid'], ['Sherzoi','Kamawal','Totakhel','Zadranzai']],
};
const roles = [['Batter', 24], ['Wicketkeeper', 10], ['All-rounder', 18], ['Fast bowler', 17], ['Spin bowler', 11]];
const countries = [];
[['India', 40], ['Australia', 8], ['England', 8], ['South Africa', 7], ['New Zealand', 5], ['West Indies', 5], ['Sri Lanka', 4], ['Afghanistan', 3]]
  .forEach(([c, n]) => { for (let i = 0; i < n; i++) countries.push(c); });
const roleList = [];
roles.forEach(([r, n]) => { for (let i = 0; i < n; i++) roleList.push(r); });
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
shuffle(countries); shuffle(roleList);

const used = new Set();
const players = countries.map((country, i) => {
  let name;
  do { name = `${pick(names[country][0])} ${pick(names[country][1])}`; } while (used.has(name));
  used.add(name);
  const role = roleList[i];
  const rating = i % 10 === 0 ? int(90, 96) : int(62, 89);
  const basePrice = rating >= 90 ? 2 : rating >= 82 ? 1.5 : rating >= 72 ? 1 : 0.5;
  const matches = int(12, 160);
  const bat = role !== 'Fast bowler' && role !== 'Spin bowler';
  const bowl = role !== 'Batter' && role !== 'Wicketkeeper';
  const stats = { matches };
  if (bat) { stats.runs = Math.round(matches * (10 + (rating - 60) * 0.6 + rnd() * 6)); stats.strikeRate = Math.round(118 + (rating - 60) * 1.1 + rnd() * 14); }
  if (bowl) { stats.wickets = Math.round(matches * (0.6 + (rating - 60) * 0.02 + rnd() * 0.2)); stats.economy = +(9.6 - (rating - 60) * 0.075 + rnd() * 0.5).toFixed(1); }
  return { id: 'p' + String(i + 1).padStart(2, '0'), name, country, role, overseas: country !== 'India', basePrice, rating, stats };
});
fs.writeFileSync(path.join(__dirname, '..', 'seed', 'players.json'), JSON.stringify(players, null, 1) + '\n');
