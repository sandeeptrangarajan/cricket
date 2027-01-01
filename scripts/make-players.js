// Writes seed/players.json (250 players). Run: node scripts/make-players.js
// Names, countries and roles: 2026 Men's T20 World Cup squad lists (cricketresolved.com).
// Left out as retired or retiring: Glenn Maxwell, Graeme Cremer, Navneet Dhaliwal.
// "rating" (game points) and basePrice are game values chosen for this app, NOT real statistics.
const fs = require('fs'), path = require('path');

// Each squad: [batters, wicketkeepers, all-rounders, bowlers] as "Name:points".
const major = {
  'India': ['Suryakumar Yadav:94,Rinku Singh:81,Abhishek Sharma:93,Tilak Varma:88', 'Sanju Samson:90,Ishan Kishan:86', 'Shivam Dube:84,Hardik Pandya:92,Axar Patel:88,Washington Sundar:82', 'Arshdeep Singh:87,Jasprit Bumrah:96,Harshit Rana:78,Varun Chakaravarthy:89,Kuldeep Yadav:88'],
  'Australia': ['Tim David:86,Travis Head:93,Matthew Renshaw:74', 'Josh Inglis:83', 'Mitchell Marsh:87,Cooper Connolly:76,Cameron Green:85,Marcus Stoinis:82', 'Xavier Bartlett:73,Ben Dwarshuis:72,Nathan Ellis:82,Matthew Kuhnemann:70,Adam Zampa:86'],
  'England': ['Harry Brook:89,Ben Duckett:79', 'Tom Banton:75,Jos Buttler:91,Phil Salt:89', 'Rehan Ahmed:74,Jacob Bethell:80,Sam Curran:84,Liam Dawson:73,Will Jacks:83,Jamie Overton:74', 'Jofra Archer:89,Adil Rashid:88,Josh Tongue:71,Luke Wood:70'],
  'South Africa': ['Aiden Markram:87,Tony de Zorzi:72,Dewald Brevis:83,David Miller:84,Jason Smith:68', 'Quinton de Kock:86', 'Donovan Ferreira:74,Marco Jansen:85,George Linde:72,Corbin Bosch:76', 'Keshav Maharaj:82,Kagiso Rabada:88,Kwena Maphaka:71,Lungi Ngidi:80,Anrich Nortje:80'],
  'New Zealand': ['Finn Allen:83', 'Devon Conway:80,Tim Seifert:78', 'Mitchell Santner:86,Michael Bracewell:77,Mark Chapman:76,Daryl Mitchell:81,James Neesham:74,Glenn Phillips:84,Rachin Ravindra:83', 'Jacob Duffy:82,Lockie Ferguson:79,Matt Henry:84,Kyle Jamieson:73,Ish Sodhi:72'],
  'West Indies': ['Shimron Hetmyer:79,Brandon King:76,Rovman Powell:78,Sherfane Rutherford:77,Quentin Sampson:66', 'Shai Hope:80,Johnson Charles:70', 'Roston Chase:73,Jason Holder:81,Romario Shepherd:80', 'Matthew Forde:70,Akeal Hosein:81,Shamar Joseph:72,Gudakesh Motie:76,Jayden Seales:73'],
  'Sri Lanka': ['Kamil Mishara:68,Pathum Nissanka:84,Pavan Rathnayake:66', 'Kusal Mendis:80,Kusal Perera:76', 'Dasun Shanaka:73,Charith Asalanka:78,Wanindu Hasaranga:85,Janith Liyanage:68,Kamindu Mendis:77', 'Dushmantha Chameera:75,Matheesha Pathirana:82,Pramod Madushan:66,Maheesh Theekshana:79,Dunith Wellalage:73'],
  'Afghanistan': ['Ibrahim Zadran:78,Darwish Rasooli:66,Sediqullah Atal:72', 'Rahmanullah Gurbaz:82,Mohammad Ishaq:64', 'Rashid Khan:95,Mohammad Nabi:79,Gulbadin Naib:72,Azmatullah Omarzai:84,Shahidullah Kamal:62', 'Noor Ahmad:85,Abdullah Ahmadzai:63,Fazalhaq Farooqi:77,Naveen Ul Haq:76,Mujeeb Ur Rahman:78'],
  'Pakistan': ['Babar Azam:87,Fakhar Zaman:80,Sahibzada Farhan:82', 'Khawaja Nafay:68,Usman Khan:72', 'Salman Agha:78,Faheem Ashraf:73,Mohammad Nawaz:79,Saim Ayub:83,Shadab Khan:80', 'Abrar Ahmed:81,Naseem Shah:79,Salman Mirza:68,Shaheen Shah Afridi:87,Usman Tariq:74'],
};
// Smaller squads: how many to take from each country (highest points first).
const others = {
  'Ireland': [12, ['Ross Adair:64,Ben Calitz:58,Harry Tector:74,Tim Tector:60', 'Lorcan Tucker:70', 'Paul Stirling:76,Mark Adair:72,Curtis Campher:71,Gareth Delany:65,George Dockrell:67', 'Matthew Humphreys:61,Josh Little:73,Barry McCarthy:63,Ben White:62,Craig Young:59']],
  'Zimbabwe': [12, ['Tadiwanashe Marumani:63,Dion Myers:62', 'Clive Madande:61,Brendan Taylor:65', 'Sikandar Raza:83,Brian Bennett:72,Ryan Burl:68,Brad Evans:64,Tony Munyonga:59,Tashinga Musekiwa:58', 'Tinotenda Maposa:55,Wellington Masakadza:66,Blessing Muzarabani:77,Richard Ngarava:73']],
  'Netherlands': [11, ['Noah Croes:55,Michael Levitt:64,Max O\'Dowd:67', 'Scott Edwards:69', 'Colin Ackermann:66,Bas de Leede:72,Zach Lion-Cachet:56,Saqib Zulfiqar:58,Roelof van der Merwe:65', 'Aryan Dutt:68,Fred Klaassen:60,Kyle Klein:59,Logan van Beek:70,Timm van der Gugten:57,Paul van Meekeren:71']],
  'Nepal': [11, ['Aarif Sheikh:58,Dipendra Singh Airee:75,Basir Ahamad:54,Kushal Bhurtel:66,Sundeep Jora:59,Lokesh Bam:57', 'Aasif Sheikh:65', 'Rohit Paudel:68,Gulsan Jha:63,Karan KC:64,Sompal Kami:61', 'Sandeep Lamichhane:74,Sher Malla:53,Lalit Rajbanshi:60,Nandan Yadav:52']],
  'Scotland': [11, ['Richie Berrington:67,Tom Bruce:63,Michael Jones:64,Finlay McCreath:52,George Munsey:72', 'Matthew Cross:61', 'Oliver Davidson:53,Michael Leask:65,Brandon McMullen:71', 'Brad Currie:62,Chris Greaves:60,Safyaan Sharif:58,Mark Watt:69,Brad Wheal:59,Zainullah Ihsan:50']],
  'USA': [11, ['Monank Patel:66,Saiteja Mukkamalla:58,Shayan Jahangir:57', 'Andries Gous:70', 'Harmeet Singh:67,Shehan Jayasuriya:55,Sanjay Krishnamurthi:61,Milind Kumar:62,Mohammad Mohsin:56,Shubham Ranjane:60,Shadley van Schalkwyk:63', 'Ali Khan:65,Jasdeep Singh:53,Nosthush Kenjige:59,Saurabh Netravalkar:68']],
  'Canada': [10, ['Ravinderpal Singh:52,Yuvraj Samra:64', 'Shreyas Movva:58,Kanwarpal Tathgur:50', 'Dilpreet Bajwa:60,Ajayveer Hundal:49,Nicholas Kirton:62,Saad Bin Zafar:61,Shivam Sharma:48,Harsh Thaker:55', 'Dilon Heyliger:57,Jaskaran Singh:47,Kaleem Sana:56,Ansh Patel:51']],
  'Namibia': [10, ['Jan Balt:53,Malan Kruger:56,Dylan Leicher:46,Louren Steenkamp:55', 'Zane Green:57', 'Gerhard Erasmus:69,Jan Frylinck:64,Jan Nicol Loftie-Eaton:67,Willem Myburgh:48,JJ Smit:65', 'Jack Brassell:50,Max Heingo:52,Bernard Scholtz:61,Ben Shikongo:54,Ruben Trumpelmann:68']],
  'UAE': [10, ['Muhammad Waseem:74,Mayank Kumar:47,Muhammad Zohaib:54,Alishan Sharafu:65,Sohaib Khan:52', 'Aryansh Sharma:58', 'Harshit Kaushik:51,Muhammad Farooq:48,Dhruv Parashar:55', 'Haider Ali:60,Junaid Siddique:63,Muhammad Arfan:49,Muhammad Jawadullah:59,Muhammad Rohid:53,Simranjeet Singh:50']],
  'Oman': [10, ['Jatinder Singh:62,Ashish Odedara:48', 'Vinayak Shukla:54,Hammad Mirza:56', 'Mohammad Nadeem:55,Wasim Ali:53,Karan Sonavale:47,Nadeem Khan:50,Jay Odedra:46', 'Shakeel Ahmad:58,Shah Faisal:57,Sufyan Mehmood:51,Shafiq Jan:49,Jiten Ramanandi:52,Hasnain Ali Shah:45']],
  'Italy': [9, ['Wayne Madsen:60,Marcus Campopiano:48,Anthony Mosca:52,Justin Mosca:53,Syed Naqvi:46', 'Gian-Piero Meade:47', 'Harry Manenti:57,JJ Smuts:63,Grant Stewart:61', 'Ali Hasan:49,Thomas Draca:55,Jaspreet Singh:50,Crishan Kalugamage:56,Ben Manenti:54,Zain Ali:45']],
};
const ROLES = ['Batter', 'Wicketkeeper', 'All-rounder', 'Bowler'];
const parse = (country, groups) => groups.flatMap((list, i) => list.split(',').map(row => {
  const [name, points] = row.split(':');
  const rating = Number(points);
  return { id: name.toLowerCase().replace(/[^a-z]+/g, '-'), name, country, role: ROLES[i], rating,
    basePrice: rating >= 90 ? 2 : rating >= 84 ? 1.5 : rating >= 78 ? 1 : 0.5 };
}));
const players = [
  ...Object.entries(major).flatMap(([c, g]) => parse(c, g)),
  ...Object.entries(others).flatMap(([c, [n, g]]) => parse(c, g).sort((a, b) => b.rating - a.rating).slice(0, n)),
];
fs.writeFileSync(path.join(__dirname, '..', 'seed', 'players.json'), JSON.stringify(players, null, 1) + '\n');
