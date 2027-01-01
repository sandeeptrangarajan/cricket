// Writes seed/players.json. Run: node scripts/make-players.js
// Names, countries and roles follow the 2026 Men's T20 World Cup squad lists
// (cricketresolved.com, cross-checked with crictoday.com).
// "rating" (game points) is a game value chosen for this app, NOT a real statistic.
const fs = require('fs'), path = require('path');
const ROLE = { B: 'Batter', W: 'Wicketkeeper', A: 'All-rounder', P: 'Fast bowler', S: 'Spin bowler' };
const squads = {
  'India': 'Suryakumar Yadav,B,94|Jasprit Bumrah,P,96|Hardik Pandya,A,92|Abhishek Sharma,B,93|Sanju Samson,W,90|Ishan Kishan,W,86|Tilak Varma,B,88|Shivam Dube,A,84|Axar Patel,A,88|Washington Sundar,A,82|Rinku Singh,B,81|Arshdeep Singh,P,87|Kuldeep Yadav,S,88|Varun Chakaravarthy,S,89|Harshit Rana,P,78',
  'Australia': 'Travis Head,B,93|Mitchell Marsh,A,87|Glenn Maxwell,A,85|Tim David,B,86|Cameron Green,A,85|Marcus Stoinis,A,82|Josh Inglis,W,83|Adam Zampa,S,86|Nathan Ellis,P,82|Matthew Renshaw,B,74|Cooper Connolly,A,76|Xavier Bartlett,P,73|Matthew Kuhnemann,S,70',
  'England': 'Jos Buttler,W,91|Phil Salt,W,89|Harry Brook,B,89|Jofra Archer,P,89|Adil Rashid,S,88|Sam Curran,A,84|Will Jacks,A,83|Jacob Bethell,A,80|Ben Duckett,B,79|Tom Banton,W,75|Jamie Overton,A,74|Luke Wood,P,70',
  'South Africa': 'Aiden Markram,B,87|Quinton de Kock,W,86|David Miller,B,84|Dewald Brevis,B,83|Marco Jansen,A,85|Kagiso Rabada,P,88|Keshav Maharaj,S,82|Lungi Ngidi,P,80|Anrich Nortje,P,80|Corbin Bosch,A,76|George Linde,A,72|Kwena Maphaka,P,71',
  'New Zealand': 'Finn Allen,B,83|Devon Conway,W,80|Tim Seifert,W,78|Glenn Phillips,A,84|Rachin Ravindra,A,83|Daryl Mitchell,A,81|Mitchell Santner,A,86|Matt Henry,P,84|Lockie Ferguson,P,79',
  'West Indies': 'Shai Hope,W,80|Shimron Hetmyer,B,79|Rovman Powell,B,78|Jason Holder,A,81|Romario Shepherd,A,80|Akeal Hosein,S,81|Shamar Joseph,P,72',
  'Sri Lanka': 'Pathum Nissanka,B,84|Kusal Mendis,W,80|Wanindu Hasaranga,A,85|Dasun Shanaka,A,73|Maheesh Theekshana,S,79|Matheesha Pathirana,P,82',
  'Afghanistan': 'Rashid Khan,A,95|Rahmanullah Gurbaz,W,82|Ibrahim Zadran,B,78|Azmatullah Omarzai,A,84|Noor Ahmad,S,85|Fazalhaq Farooqi,P,77',
};
const players = Object.entries(squads).flatMap(([country, list]) => list.split('|').map(row => {
  const [name, role, points] = row.split(',');
  const rating = Number(points);
  return { id: name.toLowerCase().replace(/[^a-z]+/g, '-'), name, country, role: ROLE[role], rating,
    basePrice: rating >= 90 ? 2 : rating >= 84 ? 1.5 : rating >= 78 ? 1 : 0.5 };
}));
fs.writeFileSync(path.join(__dirname, '..', 'seed', 'players.json'), JSON.stringify(players, null, 1) + '\n');
