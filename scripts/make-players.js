// Writes seed/players.json (international and IPL players). Run: node scripts/make-players.js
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
const slug = (n) => n.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
const price = (r) => r >= 90 ? 2 : r >= 84 ? 1.5 : r >= 78 ? 1 : 0.5;
const parse = (country, groups) => groups.flatMap((list, i) => list.split(',').map(row => {
  const [name, points] = row.split(':');
  const rating = Number(points);
  return { id: slug(name), name, country, role: ROLES[i], rating, basePrice: price(rating) };
}));
const players = [
  ...Object.entries(major).flatMap(([c, g]) => parse(c, g)),
  ...Object.entries(others).flatMap(([c, [n, g]]) => parse(c, g).sort((a, b) => b.rating - a.rating).slice(0, n)),
];
// ---- IPL 2027 squads after the auction. Names: crickettimes.com; roles: adda247. ----
// B batter, W wicketkeeper, A all-rounder, O bowler.
const IPL = {
  CSK: 'Akeal Hosein O,Anshul Kamboj A,Ayush Mhatre B,Dewald Brevis B,Gurjapneet Singh O,Jack Edwards A,Jamie Overton A,Kartik Sharma W,Mukesh Choudhary O,Noor Ahmad O,Rahul Chahar O,Ramakrishna Ghosh A,Ruturaj Gaikwad B,Sanju Samson W,Sarfaraz Khan B,Shivam Dube A,Shreyas Gopal O,Urvil Patel W,Nathan Smith O,Avesh Khan O,Tushar Deshpande O,Nitish Rana B,Prashant Veer B,Samant Jakhar A,Daksh Kamra B',
  DC: 'Ashutosh Sharma B,Auqib Dar A,Axar Patel A,David Miller B,KL Rahul W,Kyle Jamieson O,Lungi Ngidi O,Madhav Tiwari A,Mukesh Kumar O,Prithvi Shaw B,Rishabh Pant W,Sameer Rizvi B,Tripurana Vijay A,Tristan Stubbs B,Vipraj Nigam A,Zeeshan Ansari O,Jaydev Unadkat O,Sukhdeep Singh Bajwa A,Sonny Baker O,Mahli Beardman O,Paul Walter B,Ashwin Hebbar B,Aryaman Singh A,Sahil Parakh B,Vivek Shelar O',
  GT: 'Anuj Rawat W,Ashok Sharma O,Glenn Phillips A,Suryansh Shedge A,Harshal Patel A,Jason Holder A,Jayant Yadav O,Jos Buttler W,Kagiso Rabada O,Kumar Kushagra W,Manav Suthar O,Mohammed Siraj O,Arshad Khan O,Nishant Sindhu A,Prasidh Krishna O,Sai Kishore O,Rahul Tewatia A,Rashid Khan O,Sai Sudharsan B,Shubman Gill B,Tom Banton W,Washington Sundar A,Anrich Nortje O,Md Kounain Quraishi A,Yash Rathod A',
  KKR: 'Angkrish Raghuvanshi B,Anukul Roy A,Cameron Green A,Finn Allen W,Harshit Rana O,Kartik Tyagi O,Manish Pandey B,Prashant Solanki O,Ramandeep Singh A,Rinku Singh B,Rovman Powell A,Sarthak Ranjan A,Saurabh Dubey O,Sunil Narine A,Tim Seifert W,Vaibhav Arora O,Varun Chakaravarthy O,Ben Stokes A,Nehal Wadhera B,Onkar Tarmale B,Dan Lawrence A,Sairaj Patil A,Yudhvir Singh O,Rahul Tripathi B,Shamar Joseph O',
  LSG: 'Abdul Samad B,Aiden Markram B,Akash Singh O,Akshat Raghuwanshi B,Arjun Tendulkar O,Arshin Kulkarni A,Ayush Badoni A,Digvesh Rathi O,Josh Inglis W,Kuldeep Yadav O,Mayank Yadav O,Mohsin Khan O,Mukul Choudhary W,Nicholas Pooran W,Prince Yadav O,Sam Curran A,Shahbaz Ahmed A,Deepak Chahar O,Uday Saharan B,Siddharth Joon W,Rohan Rana B,Emanjot Singh Chahal A,Raj Limbani O,Spencer Johnson O,Dushmantha Chameera O',
  MI: 'Arshdeep Singh O,Ashwani Kumar O,Corbin Bosch A,Jasprit Bumrah O,Mitchell Santner A,Naman Dhir A,Quinton de Kock W,Raghu Sharma O,Raj Angad Bawa A,Rohit Sharma B,Ryan Rickelton W,Shardul Thakur A,Sherfane Rutherford B,Suryakumar Yadav B,Tilak Varma B,Will Jacks A,Matheesha Pathirana O,Rahul Kumar B,Jhathavedh Subramanyan O,Divyansh Joshi A,Krish Bhagat B,SDNV Prasad W,Navpreet Singh O,Kartik Yadav A',
  PBKS: 'Azmatullah Omarzai A,Ben Dwarshuis A,Cooper Connolly A,Hardik Pandya A,Harnoor Pannu B,Harpreet Brar A,Marcus Stoinis A,Musheer Khan A,Prabhsimran Singh W,Priyansh Arya B,Shashank Singh B,Shreyas Iyer B,Vishnu Vinod W,Vyshak Vijaykumar O,Xavier Bartlett O,Yash Thakur O,Yuzvendra Chahal O,Gurnoor Brar O,Akash Deep O,Trent Boult O,Tejasvi Dahiya W,Kartik Chadha O,Nikhil Chaudhary A,Richard Gleeson O,Aman Khan B',
  RR: 'Aman Rao Perala B,Brijesh Sharma O,Dasun Shanaka A,Dhruv Jurel W,Donovan Ferreira W,Jofra Archer O,Lhuan-dre Pretorius B,Manimaran Siddharth O,Mohammed Shami O,Nandre Burger O,Ravi Bishnoi O,Ravindra Jadeja A,Riyan Parag A,Sandeep Sharma O,Shubham Dubey B,Sushant Mishra O,Vaibhav Sooryavanshi B,Yash Raj Punja O,Yashasvi Jaiswal B,Vikalp Tiwari A,Nahid Rana O,Pukhraj Mann B,James Coles A,Kodimela Himateja B,JJ Basson O',
  RCB: 'Abhinandan Singh O,Bhuvneshwar Kumar O,Devdutt Padikkal B,Jacob Duffy O,Jitesh Sharma W,Jordan Cox B,Josh Hazlewood O,Kanishk Chouhan A,Krunal Pandya A,Nuwan Thushara O,Phil Salt W,Rajat Patidar B,Rasikh Dar O,Romario Shepherd A,Suyash Sharma O,Tim David A,Venkatesh Iyer A,Vicky Ostwal A,Virat Kohli B,Yash Dayal O,Shahrukh Khan B,Manvanth Kumar A,Pratyush Kumar O,Badal Rawat O,Tom Curran A',
  SRH: 'Abhishek Sharma A,Aniket Verma B,Brydon Carse A,Eshan Malinga O,Harsh Dubey A,Heinrich Klaasen W,Ishan Kishan W,Khaleel Ahmed O,Krains Fuletra O,Nathan Ellis O,Nitish Kumar Reddy A,Pat Cummins O,Praful Hinge O,Sakib Hussain O,Salil Arora W,Shivang Kumar A,Smaran Ravichandran B,T. Natarajan O,Shai Hope W,Shimron Hetmyer B,Bailapudi Yeswanth O,Abhilash Shetty O,Rachin Ravindra B,Abishek Porel B,Ravi Singh O',
};
// Anyone new and not listed here counts as Indian (matches each squad's overseas total).
const ABROAD = {
  'Australia': 'Nikhil Chaudhary,Josh Hazlewood,Pat Cummins,Jack Edwards,Mahli Beardman,Spencer Johnson',
  'England': 'Jordan Cox,Tom Curran,Ben Stokes,Dan Lawrence,Sonny Baker,Paul Walter,Richard Gleeson,James Coles,Brydon Carse',
  'South Africa': 'Tristan Stubbs,Ryan Rickelton,Lhuan-dre Pretorius,Nandre Burger,JJ Basson,Heinrich Klaasen',
  'New Zealand': 'Nathan Smith,Trent Boult', 'West Indies': 'Sunil Narine,Nicholas Pooran',
  'Sri Lanka': 'Nuwan Thushara,Eshan Malinga', 'Bangladesh': 'Nahid Rana',
};
// Game points for better-known players; everyone else new gets 64.
const STARS = { 'Virat Kohli': 95, 'Heinrich Klaasen': 92, 'Rohit Sharma': 90, 'Shubman Gill': 90, 'Nicholas Pooran': 90, 'Yashasvi Jaiswal': 90,
  'KL Rahul': 89, 'Sunil Narine': 89, 'Pat Cummins': 89, 'Shreyas Iyer': 89, 'Rishabh Pant': 88, 'Sai Sudharsan': 88, 'Josh Hazlewood': 88,
  'Mohammed Siraj': 85, 'Ravindra Jadeja': 86, 'Trent Boult': 84, 'Vaibhav Sooryavanshi': 86, 'Yuzvendra Chahal': 84, 'Tristan Stubbs': 83,
  'Bhuvneshwar Kumar': 83, 'Ruturaj Gaikwad': 85, 'Prasidh Krishna': 83, 'Mohammed Shami': 82, 'Ben Stokes': 85, 'Ravi Bishnoi': 81,
  'Rajat Patidar': 83, 'Riyan Parag': 80, 'Dhruv Jurel': 79, 'Ryan Rickelton': 80, 'Priyansh Arya': 79, 'Prabhsimran Singh': 79,
  'Nitish Kumar Reddy': 78, 'Jitesh Sharma': 78, 'Devdutt Padikkal': 78, 'Krunal Pandya': 79, 'Deepak Chahar': 77, 'T. Natarajan': 78,
  'Khaleel Ahmed': 76, 'Harshal Patel': 80, 'Shardul Thakur': 75, 'Venkatesh Iyer': 77, 'Nehal Wadhera': 74, 'Ayush Mhatre': 74,
  'Angkrish Raghuvanshi': 73, 'Shashank Singh': 77, 'Sai Kishore': 76, 'Brydon Carse': 76, 'Lhuan-dre Pretorius': 72, 'Nuwan Thushara': 74,
  'Spencer Johnson': 74, 'Nahid Rana': 74, 'Mayank Yadav': 74, 'Abishek Porel': 72, 'Rahul Tripathi': 72, 'Manish Pandey': 70,
  'Rahul Tewatia': 73, 'Ayush Badoni': 73, 'Abdul Samad': 72, 'Prithvi Shaw': 70, 'Sarfaraz Khan': 70, 'Avesh Khan': 75 };
const LETTER = { B: 'Batter', W: 'Wicketkeeper', A: 'All-rounder', O: 'Bowler' };
const byName = new Map(players.map(p => [p.name, p]));
for (const [team, list] of Object.entries(IPL)) {
  for (const row of list.split(',')) {
    const name = row.slice(0, -2), role = LETTER[row.slice(-1)];
    let p = byName.get(name);
    if (!p) {
      const country = Object.keys(ABROAD).find(c => ABROAD[c].split(',').includes(name)) || 'India';
      const rating = STARS[name] || 64;
      p = { id: slug(name), name, country, role, rating, basePrice: price(rating) };
      players.push(p); byName.set(name, p);
    }
    p.ipl = team;
  }
}
fs.writeFileSync(path.join(__dirname, '..', 'seed', 'players.json'), JSON.stringify(players, null, 1) + '\n');
