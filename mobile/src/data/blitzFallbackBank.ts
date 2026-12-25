export interface BlitzLocalQuestion {
  id: string;
  category: string;
  difficulty: string;
  badge: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const BLITZ_LOCAL_BANK: BlitzLocalQuestion[] = [
  {
    "id": "fb-0",
    "category": "general",
    "difficulty": "beginner",
    "badge": "ზოგადი",
    "question": "რომელი ქვეყნის დედაქალაქია ტოკიო?",
    "options": [
      "სამხრეთ კორეა",
      "იაპონია",
      "ჩინეთი",
      "ტაილანდი"
    ],
    "correctIndex": 1,
    "explanation": "ტოკიო იაპონიის დედაქალაქი და მსოფლიოს ერთ-ერთი უდიდესი მეგაპოლისია."
  },
  {
    "id": "fb-1",
    "category": "general",
    "difficulty": "beginner",
    "badge": "ზოგადი",
    "question": "რამდენი კონტინენტია დედამიწაზე?",
    "options": [
      "5",
      "6",
      "7",
      "8"
    ],
    "correctIndex": 2,
    "explanation": "ტრადიციული დაყოფით გამოიყოფა 7 კონტინენტი."
  },
  {
    "id": "fb-2",
    "category": "general",
    "difficulty": "beginner",
    "badge": "ზოგადი",
    "question": "რომელია მსოფლიოს ყველაზე გრძელი მდინარეების დუეტიდან აფრიკაში მდებარე?",
    "options": [
      "ამაზონი",
      "ნილოსი",
      "მისისიპი",
      "იანძი"
    ],
    "correctIndex": 1,
    "explanation": "ნილოსი აფრიკაში მიედინება და მსოფლიოში ერთ-ერთი ყველაზე გრძელი მდინარეა."
  },
  {
    "id": "fb-3",
    "category": "general",
    "difficulty": "beginner",
    "badge": "ზოგადი",
    "question": "რომელი ოკეანეა ყველაზე დიდი ფართობით?",
    "options": [
      "ატლანტის",
      "ინდოეთის",
      "წყნარი",
      "ჩრდილოეთ ყინულოვანი"
    ],
    "correctIndex": 2,
    "explanation": "წყნარი ოკეანე დედამიწის ზედაპირის დაახლოებით მესამედს ფარავს."
  },
  {
    "id": "fb-4",
    "category": "general",
    "difficulty": "beginner",
    "badge": "ზოგადი",
    "question": "რა არის საქართველოს უმაღლესი მწვერვალი?",
    "options": [
      "ყაზბეგი",
      "შხარა",
      "თეთნულდი",
      "უშბა"
    ],
    "correctIndex": 1,
    "explanation": "შხარა (5,193 მ) საქართველოს უმაღლესი მწვერვალია სვანეთში."
  },
  {
    "id": "fb-5",
    "category": "general",
    "difficulty": "beginner",
    "badge": "ზოგადი",
    "question": "რომელ წელს გამოიგონეს World Wide Web (WWW)?",
    "options": [
      "1979",
      "1989",
      "1999",
      "2004"
    ],
    "correctIndex": 1,
    "explanation": "ტიმ ბერნერს-ლიმ World Wide Web 1989 წელს CERN-ში შექმნა."
  },
  {
    "id": "fb-6",
    "category": "general",
    "difficulty": "beginner",
    "badge": "ზოგადი",
    "question": "რამდენი წამია ერთ საათში?",
    "options": [
      "600",
      "1800",
      "3600",
      "7200"
    ],
    "correctIndex": 2,
    "explanation": "60 წუთი × 60 წამი = 3,600 წამი."
  },
  {
    "id": "fb-7",
    "category": "general",
    "difficulty": "intermediate",
    "badge": "ზოგადი",
    "question": "რომელი ქვეყანაა ცნობილი როგორც „ათასი ტბის ქვეყანა“?",
    "options": [
      "ნორვეგია",
      "ფინეთი",
      "შვეიცარია",
      "კანადა"
    ],
    "correctIndex": 1,
    "explanation": "ფინეთში 180,000-ზე მეტი ტბა მდებარეობს."
  },
  {
    "id": "fb-8",
    "category": "general",
    "difficulty": "intermediate",
    "badge": "ზოგადი",
    "question": "რომელი ენაა ყველაზე გავრცელებული მშობლიურ მოლაპარაკეთა რაოდენობით?",
    "options": [
      "ინგლისური",
      "ესპანური",
      "მანდარინი (ჩინური)",
      "ჰინდი"
    ],
    "correctIndex": 2,
    "explanation": "მანდარინი ჩინური მსოფლიოში ყველაზე მეტი ადამიანის მშობლიური ენაა."
  },
  {
    "id": "fb-9",
    "category": "general",
    "difficulty": "intermediate",
    "badge": "ზოგადი",
    "question": "რა ჰქვია იაპონიის უმაღლეს მთას?",
    "options": [
      "კილიმანჯარო",
      "ფუძიამა",
      "მონბლანი",
      "აკონკაგუა"
    ],
    "correctIndex": 1,
    "explanation": "ფუძიამა (3,776 მ) იაპონიის სიმბოლო და უმაღლესი ვულკანია."
  },
  {
    "id": "fb-10",
    "category": "general",
    "difficulty": "intermediate",
    "badge": "ზოგადი",
    "question": "რომელ ქალაქში მდებარეობს კოლიზეუმი?",
    "options": [
      "ათენი",
      "რომი",
      "მილანი",
      "ლისაბონი"
    ],
    "correctIndex": 1,
    "explanation": "რომის კოლიზეუმი ანტიკური არქიტექტურის ერთ-ერთი ყველაზე ცნობილი ძეგლია."
  },
  {
    "id": "fb-11",
    "category": "general",
    "difficulty": "intermediate",
    "badge": "ზოგადი",
    "question": "რომელი მწერლის შექმნილია „ვეფხისტყაოსანი“?",
    "options": [
      "ილია ჭავჭავაძე",
      "შოთა რუსთაველი",
      "აკაკი წერეთელი",
      "ვაჟა-ფშაველა"
    ],
    "correctIndex": 1,
    "explanation": "„ვეფხისტყაოსანი“ XII საუკუნის ქართული ეპოსია, შოთა რუსთაველის ნაწარმოები."
  },
  {
    "id": "fb-12",
    "category": "general",
    "difficulty": "intermediate",
    "badge": "ზოგადი",
    "question": "რომელი კომპანიის შექმნილია ოპერაციული სისტემა Android?",
    "options": [
      "Apple",
      "Microsoft",
      "Google",
      "Meta"
    ],
    "correctIndex": 2,
    "explanation": "Google-მა Android 2005 წელს შეიძინა და განავითარა."
  },
  {
    "id": "fb-13",
    "category": "general",
    "difficulty": "advanced",
    "badge": "ზოგადი",
    "question": "რომელი ქვეყანა ფლობს დროის ყველაზე მეტ სარტყელს (ტერიტორიების ჩათვლით)?",
    "options": [
      "რუსეთი",
      "აშშ",
      "საფრანგეთი",
      "კანადა"
    ],
    "correctIndex": 2,
    "explanation": "საზღვარგარეთული ტერიტორიების წყალობით საფრანგეთს 12 დროის სარტყელი აქვს."
  },
  {
    "id": "fb-14",
    "category": "general",
    "difficulty": "advanced",
    "badge": "ზოგადი",
    "question": "რა არის საერთაშორისო ფრენებში გამოყენებული მთავარი სამუშაო ენა?",
    "options": [
      "ფრანგული",
      "ინგლისური",
      "ესპანური",
      "გერმანული"
    ],
    "correctIndex": 1,
    "explanation": "ICAO-ს სტანდარტით ავიაციაში საერთაშორისო კომუნიკაციის ენა ინგლისურია."
  },
  {
    "id": "fb-15",
    "category": "general",
    "difficulty": "beginner",
    "badge": "ზოგადი",
    "question": "რომელია მზის სისტემის უდიდესი პლანეტა?",
    "options": [
      "მარსი",
      "იუპიტერი",
      "სატურნი",
      "ვენერა"
    ],
    "correctIndex": 1,
    "explanation": "იუპიტერი გაზის გიგანტია და მზის სისტემის ყველა სხვა პლანეტაზე დიდია."
  },
  {
    "id": "fb-16",
    "category": "science",
    "difficulty": "beginner",
    "badge": "მეცნიერება",
    "question": "რა ქიმიური ფორმულა აქვს წყალს?",
    "options": [
      "CO2",
      "H2O",
      "O2",
      "NaCl"
    ],
    "correctIndex": 1,
    "explanation": "წყლის მოლეკულა შედგება წყალბადის ორი და ჟანგბადის ერთი ატომისგან."
  },
  {
    "id": "fb-17",
    "category": "science",
    "difficulty": "beginner",
    "badge": "მეცნიერება",
    "question": "რომელი აირი სჭირდება ადამიანს სუნთქვისთვის?",
    "options": [
      "აზოტი",
      "ჟანგბადი",
      "ჰელიუმი",
      "ნახშირორჟანგი"
    ],
    "correctIndex": 1,
    "explanation": "ჟანგბადი უჯრედული სუნთქვისა და ენერგიის წარმოებისთვის აუცილებელია."
  },
  {
    "id": "fb-18",
    "category": "science",
    "difficulty": "beginner",
    "badge": "მეცნიერება",
    "question": "რომელი პლანეტაა ცნობილი როგორც „წითელი პლანეტა“?",
    "options": [
      "ვენერა",
      "მარსი",
      "მერკური",
      "ნეპტუნი"
    ],
    "correctIndex": 1,
    "explanation": "მარსის ზედაპირზე არსებული რკინის ოქსიდი მას მოწითალო ფერს აძლევს."
  },
  {
    "id": "fb-19",
    "category": "science",
    "difficulty": "beginner",
    "badge": "მეცნიერება",
    "question": "რა სიჩქარით ვრცელდება სინათლე ვაკუუმში (დაახლოებით)?",
    "options": [
      "30,000 კმ/წმ",
      "150,000 კმ/წმ",
      "300,000 კმ/წმ",
      "1,000,000 კმ/წმ"
    ],
    "correctIndex": 2,
    "explanation": "სინათლის სიჩქარე ვაკუუმში დაახლოებით 299,792 კმ/წმ-ია."
  },
  {
    "id": "fb-20",
    "category": "science",
    "difficulty": "beginner",
    "badge": "მეცნიერება",
    "question": "რომელი ორგანო ტუმბავს სისხლს ადამიანის ორგანიზმში?",
    "options": [
      "ფილტვები",
      "ღვიძლი",
      "გული",
      "თირკმელი"
    ],
    "correctIndex": 2,
    "explanation": "გული კუნთოვანი ორგანოა, რომელიც უწყვეტად უზრუნველყოფს სისხლის მიმოქცევას."
  },
  {
    "id": "fb-21",
    "category": "science",
    "difficulty": "intermediate",
    "badge": "მეცნიერება",
    "question": "რა არის ოქროს ქიმიური სიმბოლო?",
    "options": [
      "Ag",
      "Au",
      "Gd",
      "Go"
    ],
    "correctIndex": 1,
    "explanation": "Au მომდინარეობს ლათინური სიტყვიდან Aurum."
  },
  {
    "id": "fb-22",
    "category": "science",
    "difficulty": "intermediate",
    "badge": "მეცნიერება",
    "question": "რომელი აირი შეადგენს დედამიწის ატმოსფეროს დაახლოებით 78%-ს?",
    "options": [
      "ჟანგბადი",
      "აზოტი",
      "არგონი",
      "ნახშირორჟანგი"
    ],
    "correctIndex": 1,
    "explanation": "ატმოსფეროს 78% აზოტია, ხოლო 21% — ჟანგბადი."
  },
  {
    "id": "fb-23",
    "category": "science",
    "difficulty": "intermediate",
    "badge": "მეცნიერება",
    "question": "რომელი ვიტამინი წარმოიქმნება კანში მზის სხივების ზემოქმედებით?",
    "options": [
      "ვიტამინი A",
      "ვიტამინი C",
      "ვიტამინი D",
      "ვიტამინი B12"
    ],
    "correctIndex": 2,
    "explanation": "ვიტამინი D კანში UVB სხივების დახმარებით სინთეზდება."
  },
  {
    "id": "fb-24",
    "category": "science",
    "difficulty": "intermediate",
    "badge": "მეცნიერება",
    "question": "რა ტემპერატურაზე დუღს წყალი ნორმალურ ატმოსფერულ წნევაზე?",
    "options": [
      "90°C",
      "95°C",
      "100°C",
      "110°C"
    ],
    "correctIndex": 2,
    "explanation": "ზღვის დონეზე სუფთა წყალი 100°C-ზე დუღს."
  },
  {
    "id": "fb-25",
    "category": "science",
    "difficulty": "intermediate",
    "badge": "მეცნიერება",
    "question": "რა არის უჯრედის „ენერგეტიკული სადგური“?",
    "options": [
      "რიბოსომა",
      "მიტოქონდრია",
      "ბირთვი",
      "ლიზოსომა"
    ],
    "correctIndex": 1,
    "explanation": "მიტოქონდრია წარმოქმნის ATP-ს — უჯრედის ძირითად ენერგიის წყაროს."
  },
  {
    "id": "fb-26",
    "category": "science",
    "difficulty": "advanced",
    "badge": "მეცნიერება",
    "question": "რომელი ფიზიკური მოვლენა ხსნის რატომ არის ცა ლურჯი?",
    "options": [
      "დიფრაქცია",
      "რეილის გაბნევა",
      "ინტერფერენცია",
      "რეფრაქცია"
    ],
    "correctIndex": 1,
    "explanation": "ატმოსფერო მოკლე ტალღის სიგრძის ლურჯ შუქს უფრო ძლიერად აბნევს."
  },
  {
    "id": "fb-27",
    "category": "science",
    "difficulty": "advanced",
    "badge": "მეცნიერება",
    "question": "რამდენი ქრომოსომაა ადამიანის სტანდარტულ სომატურ უჯრედში?",
    "options": [
      "23",
      "42",
      "46",
      "48"
    ],
    "correctIndex": 2,
    "explanation": "ადამიანს აქვს 23 წყვილი, ანუ სულ 46 ქრომოსომა."
  },
  {
    "id": "fb-28",
    "category": "history",
    "difficulty": "beginner",
    "badge": "ისტორია",
    "question": "რომელ ქვეყანაში მდებარეობს გიზას დიდი პირამიდები?",
    "options": [
      "საბერძნეთი",
      "ეგვიპტე",
      "მექსიკა",
      "ერაყი"
    ],
    "correctIndex": 1,
    "explanation": "გიზას პირამიდები ეგვიპტეში, ქაიროს მახლობლად მდებარეობს."
  },
  {
    "id": "fb-29",
    "category": "history",
    "difficulty": "beginner",
    "badge": "ისტორია",
    "question": "რომელ წელს ადამიანმა პირველად დაადგა ფეხი მთვარეზე?",
    "options": [
      "1959",
      "1969",
      "1975",
      "1981"
    ],
    "correctIndex": 1,
    "explanation": "ნილ არმსტრონგმა მთვარეზე ფეხი 1969 წლის 20 ივლისს დაადგა (Apollo 11)."
  },
  {
    "id": "fb-30",
    "category": "history",
    "difficulty": "beginner",
    "badge": "ისტორია",
    "question": "ვინ დააარსა საქართველოს გაერთიანებული სამეფოს სათავეში დავით IV-მდე?",
    "options": [
      "ფარნავაზ I",
      "ბაგრატ III",
      "ვახტანგ გორგასალი",
      "გიორგი V"
    ],
    "correctIndex": 1,
    "explanation": "ბაგრატ III-მ X საუკუნის ბოლოს გააერთიანა საქართველოს სამეფოები."
  },
  {
    "id": "fb-31",
    "category": "history",
    "difficulty": "intermediate",
    "badge": "ისტორია",
    "question": "რომელ წელს გაიმართა დიდგორის ბრძოლა?",
    "options": [
      "1089",
      "1121",
      "1184",
      "1225"
    ],
    "correctIndex": 1,
    "explanation": "დიდგორის ბრძოლა 1121 წლის 12 აგვისტოს გაიმართა დავით აღმაშენებლის მეთაურობით."
  },
  {
    "id": "fb-32",
    "category": "history",
    "difficulty": "intermediate",
    "badge": "ისტორია",
    "question": "ვინ გამოიგონა ბეჭდვის მოძრავი შრიფტის პრესი ევროპაში?",
    "options": [
      "ლეონარდო და ვინჩი",
      "იოჰანეს გუტენბერგი",
      "გალილეო გალილეი",
      "თომას ედისონი"
    ],
    "correctIndex": 1,
    "explanation": "გუტენბერგმა XV საუკუნეში შექმნა საბეჭდი პრესი, რამაც ცოდნის გავრცელება დააჩქარა."
  },
  {
    "id": "fb-33",
    "category": "history",
    "difficulty": "intermediate",
    "badge": "ისტორია",
    "question": "რომელ წელს დაინგრა ბერლინის კედელი?",
    "options": [
      "1985",
      "1989",
      "1991",
      "1995"
    ],
    "correctIndex": 1,
    "explanation": "ბერლინის კედელი 1989 წლის 9 ნოემბერს დაინგრა."
  },
  {
    "id": "fb-34",
    "category": "history",
    "difficulty": "intermediate",
    "badge": "ისტორია",
    "question": "რომელ წელს გამოაცხადა საქართველომ დამოუკიდებლობის აღდგენა?",
    "options": [
      "1989",
      "1990",
      "1991",
      "1992"
    ],
    "correctIndex": 2,
    "explanation": "1991 წლის 9 აპრილს საქართველომ სახელმწიფოებრივი დამოუკიდებლობა აღადგინა."
  },
  {
    "id": "fb-35",
    "category": "history",
    "difficulty": "intermediate",
    "badge": "ისტორია",
    "question": "რომელმა ქვეყანამ დაიწყო პირველი ინდუსტრიული რევოლუცია?",
    "options": [
      "საფრანგეთი",
      "დიდი ბრიტანეთი",
      "გერმანია",
      "აშშ"
    ],
    "correctIndex": 1,
    "explanation": "XVIII საუკუნეში ინდუსტრიული რევოლუცია დიდ ბრიტანეთში დაიწყო."
  },
  {
    "id": "fb-36",
    "category": "history",
    "difficulty": "advanced",
    "badge": "ისტორია",
    "question": "რომელი ცივილიზაცია უკავშირდება ლურსმული დამწერლობის შექმნას?",
    "options": [
      "რომაელები",
      "შუმერები",
      "მაიას ცივილიზაცია",
      "ბერძნები"
    ],
    "correctIndex": 1,
    "explanation": "შუმერებმა მესოპოტამიაში შექმნეს ერთ-ერთი უძველესი დამწერლობა."
  },
  {
    "id": "fb-37",
    "category": "history",
    "difficulty": "advanced",
    "badge": "ისტორია",
    "question": "რომელი ხელშეკრულებით შეიქმნა ევროკავშირი (1992)?",
    "options": [
      "მაასტრიხტის",
      "ვერსალის",
      "შენგენის",
      "ვენის"
    ],
    "correctIndex": 0,
    "explanation": "მაასტრიხტის ხელშეკრულებამ საფუძველი ჩაუყარა თანამედროვე ევროკავშირს."
  },
  {
    "id": "fb-38",
    "category": "logic",
    "difficulty": "beginner",
    "badge": "ლოგიკა",
    "question": "რა რიცხვი მოდის მიმდევრობაში: 2, 4, 8, 16, ...?",
    "options": [
      "24",
      "30",
      "32",
      "36"
    ],
    "correctIndex": 2,
    "explanation": "თითოეული წევრი წინა რიცხვის გაორმაგებაა: 16 × 2 = 32."
  },
  {
    "id": "fb-39",
    "category": "logic",
    "difficulty": "beginner",
    "badge": "ლოგიკა",
    "question": "თუ 3 კალამი ღირს 9 ლარი, რამდენი ეღირება 5 კალამი?",
    "options": [
      "12 ლარი",
      "15 ლარი",
      "18 ლარი",
      "20 ლარი"
    ],
    "correctIndex": 1,
    "explanation": "1 კალამი = 3 ლარი, ამიტომ 5 × 3 = 15 ლარი."
  },
  {
    "id": "fb-40",
    "category": "logic",
    "difficulty": "beginner",
    "badge": "ლოგიკა",
    "question": "რა რიცხვი აკლია მიმდევრობას: 1, 1, 2, 3, 5, 8, ...?",
    "options": [
      "11",
      "12",
      "13",
      "15"
    ],
    "correctIndex": 2,
    "explanation": "ეს ფიბონაჩის მიმდევრობაა: 5 + 8 = 13."
  },
  {
    "id": "fb-41",
    "category": "logic",
    "difficulty": "beginner",
    "badge": "ლოგიკა",
    "question": "რომელი მეთოდი ამყარებს მეხსიერებას ყველაზე ეფექტურად?",
    "options": [
      "პასიური გადაკითხვა",
      "ინტერვალური გამეორება (SM-2)",
      "ყველაფრის ერთ ღამეში სწავლა",
      "კონსპექტის არგაკეთება"
    ],
    "correctIndex": 1,
    "explanation": "აქტიური გახსენება მზარდი ინტერვალებით გრძელვადიან მეხსიერებაში ამაგრებს ცოდნას."
  },
  {
    "id": "fb-42",
    "category": "logic",
    "difficulty": "intermediate",
    "badge": "ლოგიკა",
    "question": "რას ნიშნავს პარეტოს 80/20 პრინციპი?",
    "options": [
      "დროის 80% დასვენებაა",
      "შედეგის 80% მოდის ძალისხმევის 20%-დან",
      "ყველა საქმე თანაბარია",
      "20%-ს არ აქვს მნიშვნელობა"
    ],
    "correctIndex": 1,
    "explanation": "მცირე რაოდენობის მთავარი მოქმედებები ქმნის შედეგის დიდ ნაწილს."
  },
  {
    "id": "fb-43",
    "category": "logic",
    "difficulty": "intermediate",
    "badge": "ლოგიკა",
    "question": "თუ ყველა A არის B, და ზოგი B არის C, რა არის ყოველთვის მართალი?",
    "options": [
      "ყველა A არის C",
      "არცერთი A არ არის C",
      "მხოლოდ ის, რომ ყველა A არის B",
      "ყველა C არის A"
    ],
    "correctIndex": 2,
    "explanation": "A და C-ს შორის კავშირი აუცილებლად არ გამომდინარეობს."
  },
  {
    "id": "fb-44",
    "category": "logic",
    "difficulty": "intermediate",
    "badge": "ლოგიკა",
    "question": "რას გულისხმობს პომოდოროს ტექნიკა?",
    "options": [
      "25 წთ ფოკუსი + 5 წთ შესვენება",
      "2 საათი უწყვეტი მუშაობა",
      "მხოლოდ ღამით სწავლა",
      "ყველა ტელეფონის გაყიდვა"
    ],
    "correctIndex": 0,
    "explanation": "მოკლე ფოკუს-ინტერვალები ამცირებს გადაღლას და ზრდის კონცენტრაციას."
  },
  {
    "id": "fb-45",
    "category": "logic",
    "difficulty": "intermediate",
    "badge": "ლოგიკა",
    "question": "რა არის „აქტიური გახსენება“ (Active Recall)?",
    "options": [
      "ტექსტის მარკერით გაფერადება",
      "პასუხის დახურვით გახსენება",
      "ვიდეოს ფონზე ჩართვა",
      "კითხვების გამოტოვება"
    ],
    "correctIndex": 1,
    "explanation": "ინფორმაციის მეხსიერებიდან დამოუკიდებლად ამოღება საუკეთესო ვარჯიშია."
  },
  {
    "id": "fb-46",
    "category": "logic",
    "difficulty": "advanced",
    "badge": "ლოგიკა",
    "question": "რა ეწოდება კოგნიტურ ცდომილებას, როცა მხოლოდ საკუთარ აზრს ვადასტურებთ?",
    "options": [
      "Confirmation Bias",
      "Placebo Effect",
      "Dunning-Kruger",
      "Survivorship Bias"
    ],
    "correctIndex": 0,
    "explanation": "Confirmation Bias გვიბიძგებს ვეძებოთ მხოლოდ ის ფაქტები, რაც ჩვენს მოსაზრებას ემთხვევა."
  },
  {
    "id": "fb-47",
    "category": "logic",
    "difficulty": "advanced",
    "badge": "ლოგიკა",
    "question": "რა არის ალბათობა, რომ სამართლიანი მონეტის ორჯერ აგდებისას ორივეჯერ არიოლი დაჯდეს?",
    "options": [
      "1/2",
      "1/3",
      "1/4",
      "3/4"
    ],
    "correctIndex": 2,
    "explanation": "დამოუკიდებელი მოვლენებია: 1/2 × 1/2 = 1/4 (25%)."
  },
  {
    "id": "fb-48",
    "category": "flags",
    "difficulty": "beginner",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇬🇪",
    "options": [
      "საქართველო",
      "ინგლისი",
      "შვეიცარია",
      "მალტა"
    ],
    "correctIndex": 0,
    "explanation": "საქართველოს ხუთჯვრიანი დროშა."
  },
  {
    "id": "fb-49",
    "category": "flags",
    "difficulty": "beginner",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇯🇵",
    "options": [
      "ჩინეთი",
      "იაპონია",
      "სამხრეთ კორეა",
      "ვიეტნამი"
    ],
    "correctIndex": 1,
    "explanation": "იაპონიის დროშა — წითელი მზის დისკო თეთრ ფონზე (ჰინომარუ)."
  },
  {
    "id": "fb-50",
    "category": "flags",
    "difficulty": "beginner",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇫🇷",
    "options": [
      "ნიდერლანდები",
      "საფრანგეთი",
      "იტალია",
      "ბელგია"
    ],
    "correctIndex": 1,
    "explanation": "საფრანგეთის ტრიკოლორი: ლურჯი, თეთრი, წითელი."
  },
  {
    "id": "fb-51",
    "category": "flags",
    "difficulty": "beginner",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇮🇹",
    "options": [
      "ირლანდია",
      "იტალია",
      "მექსიკა",
      "უნგრეთი"
    ],
    "correctIndex": 1,
    "explanation": "იტალიის დროშა: მწვანე, თეთრი, წითელი."
  },
  {
    "id": "fb-52",
    "category": "flags",
    "difficulty": "beginner",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇩🇪",
    "options": [
      "ბელგია",
      "გერმანია",
      "ესპანეთი",
      "ავსტრია"
    ],
    "correctIndex": 1,
    "explanation": "გერმანიის დროშა: შავი, წითელი, ოქროსფერი."
  },
  {
    "id": "fb-53",
    "category": "flags",
    "difficulty": "beginner",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇧🇷",
    "options": [
      "არგენტინა",
      "ბრაზილია",
      "პორტუგალია",
      "კოლუმბია"
    ],
    "correctIndex": 1,
    "explanation": "ბრაზილიის დროშა მწვანე ფონით, ყვითელი რომბით და ცისფერი სფეროთი."
  },
  {
    "id": "fb-54",
    "category": "flags",
    "difficulty": "beginner",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇨🇦",
    "options": [
      "კანადა",
      "შვეიცარია",
      "პერუ",
      "ავსტრია"
    ],
    "correctIndex": 0,
    "explanation": "კანადის დროშაზე გამოსახულია ნეკერჩხლის წითელი ფოთოლი."
  },
  {
    "id": "fb-55",
    "category": "flags",
    "difficulty": "beginner",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇬🇷",
    "options": [
      "ფინეთი",
      "საბერძნეთი",
      "ისრაელი",
      "არგენტინა"
    ],
    "correctIndex": 1,
    "explanation": "საბერძნეთის ცისფერ-თეთრი ზოლები და ჯვარი."
  },
  {
    "id": "fb-56",
    "category": "flags",
    "difficulty": "beginner",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇹🇷",
    "options": [
      "ტუნისი",
      "თურქეთი",
      "აზერბაიჯანი",
      "პაკისტანი"
    ],
    "correctIndex": 1,
    "explanation": "თურქეთის დროშა წითელ ფონზე თეთრი ნახევარმთვარითა და ვარსკვლავით."
  },
  {
    "id": "fb-57",
    "category": "flags",
    "difficulty": "beginner",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇺🇦",
    "options": [
      "შვედეთი",
      "უკრაინა",
      "ყაზახეთი",
      "პოლონეთი"
    ],
    "correctIndex": 1,
    "explanation": "უკრაინის დროშა — ლურჯი ცა და ოქროსფერი პურის ყანები."
  },
  {
    "id": "fb-58",
    "category": "flags",
    "difficulty": "beginner",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇨🇭",
    "options": [
      "დანია",
      "შვეიცარია",
      "საქართველო",
      "ნორვეგია"
    ],
    "correctIndex": 1,
    "explanation": "შვეიცარიის კვადრატული დროშა თეთრი ჯვრით წითელ ფონზე."
  },
  {
    "id": "fb-59",
    "category": "flags",
    "difficulty": "beginner",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇪🇸",
    "options": [
      "პორტუგალია",
      "ესპანეთი",
      "იტალია",
      "რუმინეთი"
    ],
    "correctIndex": 1,
    "explanation": "ესპანეთის წითელ-ყვითელი დროშა გერბით."
  },
  {
    "id": "fb-60",
    "category": "flags",
    "difficulty": "beginner",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇦🇿",
    "options": [
      "სომხეთი",
      "აზერბაიჯანი",
      "თურქეთი",
      "უზბეკეთი"
    ],
    "correctIndex": 1,
    "explanation": "აზერბაიჯანის სამფერიანი დროშა: ცისფერი, წითელი, მწვანე."
  },
  {
    "id": "fb-61",
    "category": "flags",
    "difficulty": "beginner",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇦🇲",
    "options": [
      "სომხეთი",
      "კოლუმბია",
      "რუმინეთი",
      "ვენესუელა"
    ],
    "correctIndex": 0,
    "explanation": "სომხეთის დროშა: წითელი, ლურჯი, ნარინჯისფერი."
  },
  {
    "id": "fb-62",
    "category": "flags",
    "difficulty": "beginner",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇰🇷",
    "options": [
      "იაპონია",
      "ჩინეთი",
      "სამხრეთ კორეა",
      "ტაივანი"
    ],
    "correctIndex": 2,
    "explanation": "სამხრეთ კორეის ტაეგუკი და ოთხი ტრიგრამა."
  },
  {
    "id": "fb-63",
    "category": "flags",
    "difficulty": "intermediate",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇵🇹",
    "options": [
      "ესპანეთი",
      "პორტუგალია",
      "იტალია",
      "მექსიკა"
    ],
    "correctIndex": 1,
    "explanation": "პორტუგალიის მწვანე-წითელი დროშა არმილარული სფეროთი."
  },
  {
    "id": "fb-64",
    "category": "flags",
    "difficulty": "intermediate",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇳🇴",
    "options": [
      "დანია",
      "შვედეთი",
      "ნორვეგია",
      "ისლანდია"
    ],
    "correctIndex": 2,
    "explanation": "ნორვეგიის წითელ ფონზე ლურჯ-თეთრი სკანდინავიური ჯვარი."
  },
  {
    "id": "fb-65",
    "category": "flags",
    "difficulty": "intermediate",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇸🇪",
    "options": [
      "ფინეთი",
      "უკრაინა",
      "შვედეთი",
      "ნორვეგია"
    ],
    "correctIndex": 2,
    "explanation": "შვედეთის ლურჯ ფონზე ყვითელი სკანდინავიური ჯვარი."
  },
  {
    "id": "fb-66",
    "category": "flags",
    "difficulty": "intermediate",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇫🇮",
    "options": [
      "საბერძნეთი",
      "ფინეთი",
      "ესტონეთი",
      "შვედეთი"
    ],
    "correctIndex": 1,
    "explanation": "ფინეთის თეთრ ფონზე ლურჯი ჯვარი."
  },
  {
    "id": "fb-67",
    "category": "flags",
    "difficulty": "intermediate",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇦🇷",
    "options": [
      "ურუგვაი",
      "არგენტინა",
      "ჩილე",
      "ჰონდურასი"
    ],
    "correctIndex": 1,
    "explanation": "არგენტინის ცისფერ-თეთრი დროშა მაისის მზით."
  },
  {
    "id": "fb-68",
    "category": "flags",
    "difficulty": "intermediate",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇲🇽",
    "options": [
      "იტალია",
      "მექსიკა",
      "ირლანდია",
      "უნგრეთი"
    ],
    "correctIndex": 1,
    "explanation": "მექსიკის დროშაზე გამოსახულია არწივი კაქტუსზე."
  },
  {
    "id": "fb-69",
    "category": "flags",
    "difficulty": "intermediate",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇳🇱",
    "options": [
      "ლუქსემბურგი",
      "ნიდერლანდები",
      "საფრანგეთი",
      "ხორვატია"
    ],
    "correctIndex": 1,
    "explanation": "ნიდერლანდების დროშა: წითელი, თეთრი, ლურჯი."
  },
  {
    "id": "fb-70",
    "category": "flags",
    "difficulty": "intermediate",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇵🇱",
    "options": [
      "ინდონეზია",
      "მონაკო",
      "პოლონეთი",
      "ავსტრია"
    ],
    "correctIndex": 2,
    "explanation": "პოლონეთის დროშაში თეთრი ზემოთაა, წითელი — ქვემოთ."
  },
  {
    "id": "fb-71",
    "category": "flags",
    "difficulty": "intermediate",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇦🇺",
    "options": [
      "ახალი ზელანდია",
      "ავსტრალია",
      "დიდი ბრიტანეთი",
      "ფიჯი"
    ],
    "correctIndex": 1,
    "explanation": "ავსტრალიის დროშაზე დიდი თეთრი თანამეგობრობის ვარსკვლავია."
  },
  {
    "id": "fb-72",
    "category": "flags",
    "difficulty": "intermediate",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇿🇦",
    "options": [
      "კენია",
      "სამხრეთ აფრიკა",
      "ნიგერია",
      "ბრაზილია"
    ],
    "correctIndex": 1,
    "explanation": "სამხრეთ აფრიკის მრავალფეროვანი Y-ფორმის დროშა."
  },
  {
    "id": "fb-73",
    "category": "flags",
    "difficulty": "intermediate",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇪🇬",
    "options": [
      "ერაყი",
      "ეგვიპტე",
      "სირია",
      "იემენი"
    ],
    "correctIndex": 1,
    "explanation": "ეგვიპტის დროშის შუაში სალადინის ოქროსფერი არწივია."
  },
  {
    "id": "fb-74",
    "category": "flags",
    "difficulty": "intermediate",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇮🇪",
    "options": [
      "იტალია",
      "კოტ-დ'ივუარი",
      "ირლანდია",
      "ინდოეთი"
    ],
    "correctIndex": 2,
    "explanation": "ირლანდიის დროშა: მწვანე, თეთრი, ნარინჯისფერი."
  },
  {
    "id": "fb-75",
    "category": "flags",
    "difficulty": "intermediate",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇨🇿",
    "options": [
      "სლოვაკეთი",
      "ჩეხეთი",
      "პოლონეთი",
      "სერბეთი"
    ],
    "correctIndex": 1,
    "explanation": "ჩეხეთის თეთრ-წითელი დროშა ლურჯი სამკუთხედით."
  },
  {
    "id": "fb-76",
    "category": "flags",
    "difficulty": "advanced",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇮🇸",
    "options": [
      "ნორვეგია",
      "ისლანდია",
      "ფარერები",
      "შვედეთი"
    ],
    "correctIndex": 1,
    "explanation": "ისლანდიის ლურჯ ფონზე წითელ-თეთრი ჯვარი."
  },
  {
    "id": "fb-77",
    "category": "flags",
    "difficulty": "advanced",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇪🇪",
    "options": [
      "ლატვია",
      "ლიეტუვა",
      "ესტონეთი",
      "ფინეთი"
    ],
    "correctIndex": 2,
    "explanation": "ესტონეთის დროშა: ლურჯი, შავი, თეთრი."
  },
  {
    "id": "fb-78",
    "category": "flags",
    "difficulty": "advanced",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇱🇹",
    "options": [
      "ლატვია",
      "ლიეტუვა",
      "ბულგარეთი",
      "უნგრეთი"
    ],
    "correctIndex": 1,
    "explanation": "ლიეტუვის დროშა: ყვითელი, მწვანე, წითელი."
  },
  {
    "id": "fb-79",
    "category": "flags",
    "difficulty": "advanced",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇳🇵",
    "options": [
      "ბუტანი",
      "ნეპალი",
      "ინდოეთი",
      "ტიბეტი"
    ],
    "correctIndex": 1,
    "explanation": "ნეპალი ერთადერთი ქვეყანაა მსოფლიოში არამართკუთხა დროშით."
  },
  {
    "id": "fb-80",
    "category": "flags",
    "difficulty": "advanced",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇨🇱",
    "options": [
      "ტეხასი",
      "ჩილე",
      "კუბა",
      "პუერტო-რიკო"
    ],
    "correctIndex": 1,
    "explanation": "ჩილეს დროშა ერთი თეთრი ვარსკვლავით ლურჯ კვადრატში."
  },
  {
    "id": "fb-81",
    "category": "flags",
    "difficulty": "advanced",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇲🇦",
    "options": [
      "ტუნისი",
      "მაროკო",
      "ალჟირი",
      "თურქეთი"
    ],
    "correctIndex": 1,
    "explanation": "მაროკოს წითელ ფონზე მწვანე ხუთქიმიანი ვარსკვლავია."
  },
  {
    "id": "fb-82",
    "category": "flags",
    "difficulty": "advanced",
    "badge": "დროშები",
    "question": "რომელი ქვეყნის დროშაა? 🇳🇿",
    "options": [
      "ავსტრალია",
      "ახალი ზელანდია",
      "ტუვალუ",
      "კუკის კუნძულები"
    ],
    "correctIndex": 1,
    "explanation": "ახალი ზელანდიის დროშაზე 4 წითელი ვარსკვლავია თეთრი არშიით."
  },
  {
    "id": "fb-83",
    "category": "georgia_history",
    "difficulty": "beginner",
    "badge": "საქ. ისტორია",
    "question": "ვინ დააარსა თბილისი ქართული მატიანეს მიხედვით?",
    "options": [
      "დავით აღმაშენებელი",
      "ვახტანგ გორგასალი",
      "ფარნავაზ I",
      "ერეკლე II"
    ],
    "correctIndex": 1,
    "explanation": "V საუკუნეში ვახტანგ გორგასალმა დედაქალაქის მცხეთიდან თბილისში გადატანა გადაწყვიტა."
  },
  {
    "id": "fb-84",
    "category": "georgia_history",
    "difficulty": "beginner",
    "badge": "საქ. ისტორია",
    "question": "რომელ საუკუნეში მიიღო ქართლმა ქრისტიანობა სახელმწიფო რელიგიად?",
    "options": [
      "II საუკუნე",
      "IV საუკუნე",
      "VI საუკუნე",
      "VIII საუკუნე"
    ],
    "correctIndex": 1,
    "explanation": "ქართლმა ქრისტიანობა IV საუკუნეში (326/337 წ.) მიიღო მეფე მირიანისა და წმინდა ნინოს დროს."
  },
  {
    "id": "fb-85",
    "category": "georgia_history",
    "difficulty": "beginner",
    "badge": "საქ. ისტორია",
    "question": "ვინ იყო საქართველოს პირველი ქალი მეფე?",
    "options": [
      "ქეთევან დედოფალი",
      "თამარ მეფე",
      "რუსუდანი",
      "თინათინი"
    ],
    "correctIndex": 1,
    "explanation": "თამარ მეფის (1184–1213) ეპოქას საქართველოს „ოქროს ხანას“ უწოდებენ."
  },
  {
    "id": "fb-86",
    "category": "georgia_history",
    "difficulty": "beginner",
    "badge": "საქ. ისტორია",
    "question": "რომელ მეფეს უკავშირდება გელათის აკადემიის დაარსება?",
    "options": [
      "ბაგრატ III",
      "დავით IV აღმაშენებელი",
      "გიორგი V",
      "ვახტანგ VI"
    ],
    "correctIndex": 1,
    "explanation": "დავით აღმაშენებელმა გელათი 1106 წელს დააარსა."
  },
  {
    "id": "fb-87",
    "category": "georgia_history",
    "difficulty": "beginner",
    "badge": "საქ. ისტორია",
    "question": "რომელ წელს გამოცხადდა საქართველოს პირველი რესპუბლიკის დამოუკიდებლობა?",
    "options": [
      "1917",
      "1918",
      "1921",
      "1991"
    ],
    "correctIndex": 1,
    "explanation": "1918 წლის 26 მაისს გამოცხადდა საქართველოს დემოკრატიული რესპუბლიკა."
  },
  {
    "id": "fb-88",
    "category": "georgia_history",
    "difficulty": "beginner",
    "badge": "საქ. ისტორია",
    "question": "რომელი ქალაქი იყო საქართველოს უძველესი დედაქალაქი თბილისამდე?",
    "options": [
      "ქუთაისი",
      "მცხეთა",
      "გორი",
      "თელავი"
    ],
    "correctIndex": 1,
    "explanation": "მცხეთა ქართლის სამეფოს (იბერიის) უძველესი დედაქალაქი იყო."
  },
  {
    "id": "fb-89",
    "category": "georgia_history",
    "difficulty": "beginner",
    "badge": "საქ. ისტორია",
    "question": "ვინ დაწერა „გლახის ნაამბობი“ და „ოთარაანთ ქვრივი“?",
    "options": [
      "ვაჟა-ფშაველა",
      "ილია ჭავჭავაძე",
      "აკაკი წერეთელი",
      "ალექსანდრე ყაზბეგი"
    ],
    "correctIndex": 1,
    "explanation": "ილია ჭავჭავაძე XIX საუკუნის ეროვნულ-განმათავისუფლებელი მოძრაობის ლიდერი და მწერალი იყო."
  },
  {
    "id": "fb-90",
    "category": "georgia_history",
    "difficulty": "beginner",
    "badge": "საქ. ისტორია",
    "question": "ვინ იყო ცნობილი ქართველი პრიმიტივისტი მხატვარი?",
    "options": [
      "ლადო გუდიაშვილი",
      "ნიკო ფიროსმანი",
      "ელენე ახვლედიანი",
      "დავით კაკაბაძე"
    ],
    "correctIndex": 1,
    "explanation": "ნიკო ფიროსმანაშვილი (ფიროსმანი) მსოფლიოში აღიარებული ქართველი მხატვარია."
  },
  {
    "id": "fb-91",
    "category": "georgia_history",
    "difficulty": "beginner",
    "badge": "საქ. ისტორია",
    "question": "რომელმა ქართველმა მეფემ შექმნა პირველი ქართული სამართლის კოდექსი XVIII ს-ში?",
    "options": [
      "ერეკლე II",
      "ვახტანგ VI",
      "სოლომონ I",
      "გიორგი XII"
    ],
    "correctIndex": 1,
    "explanation": "ვახტანგ VI-მ შეადგინა „სამართლის წიგნთა კრებული“ და დააარსა პირველი სტამბა თბილისში."
  },
  {
    "id": "fb-92",
    "category": "georgia_history",
    "difficulty": "intermediate",
    "badge": "საქ. ისტორია",
    "question": "რომელ წელს გაიხსნა თბილისის სახელმწიფო უნივერსიტეტი?",
    "options": [
      "1912",
      "1918",
      "1924",
      "1930"
    ],
    "correctIndex": 1,
    "explanation": "თსუ 1918 წლის 26 იანვარს (ძვ. სტილით) დაარსდა ივანე ჯავახიშვილის თაოსნობით."
  },
  {
    "id": "fb-93",
    "category": "georgia_history",
    "difficulty": "intermediate",
    "badge": "საქ. ისტორია",
    "question": "რომელ წელს დაიდო გეორგიევსკის ტრაქტატი?",
    "options": [
      "1762",
      "1783",
      "1795",
      "1801"
    ],
    "correctIndex": 1,
    "explanation": "გეორგიევსკის ტრაქტატი 1783 წელს დაიდო ქართლ-კახეთსა და რუსეთს შორის."
  },
  {
    "id": "fb-94",
    "category": "georgia_history",
    "difficulty": "intermediate",
    "badge": "საქ. ისტორია",
    "question": "რომელ წელს გაიმართა კრწანისის ბრძოლა?",
    "options": [
      "1783",
      "1795",
      "1801",
      "1812"
    ],
    "correctIndex": 1,
    "explanation": "1795 წელს ერეკლე II-მ კრწანისში იბრძოლა აღა-მაჰმად ხანის წინააღმდეგ."
  },
  {
    "id": "fb-95",
    "category": "georgia_history",
    "difficulty": "intermediate",
    "badge": "საქ. ისტორია",
    "question": "რომელი მეფის დროს აშენდა კლდეში ნაკვეთი ქალაქი ვარძია?",
    "options": [
      "ბაგრატ III",
      "გიორგი III და თამარი",
      "დავით აღმაშენებელი",
      "გიორგი V"
    ],
    "correctIndex": 1,
    "explanation": "ვარძიის მშენებლობა გიორგი III-მ დაიწყო და თამარ მეფემ დაასრულა XII საუკუნეში."
  },
  {
    "id": "fb-96",
    "category": "georgia_history",
    "difficulty": "intermediate",
    "badge": "საქ. ისტორია",
    "question": "რომელ მეფეს ეწოდა „ბრწყინვალე“ საქართველოს გაერთიანებისთვის XIV საუკუნეში?",
    "options": [
      "გიორგი IV",
      "გიორგი V",
      "დემეტრე II",
      "ალექსანდრე I"
    ],
    "correctIndex": 1,
    "explanation": "გიორგი V ბრწყინვალემ მონღოლებისგან გაათავისუფლა ქვეყანა და აღადგინა ერთიანობა."
  },
  {
    "id": "fb-97",
    "category": "georgia_history",
    "difficulty": "intermediate",
    "badge": "საქ. ისტორია",
    "question": "რომელი საბჭოთა ეპოქის მნიშვნელოვანი გამოსვლა გაიმართა თბილისში 1978 წლის 14 აპრილს?",
    "options": [
      "საპარლამენტო არჩევნები",
      "ქართული ენის დაცვის დემონსტრაცია",
      "კონსტიტუციის გაუქმება",
      "უნივერსიტეტის გახსნა"
    ],
    "correctIndex": 1,
    "explanation": "14 აპრილი ქართული ენის დღედ აღინიშნება."
  },
  {
    "id": "fb-98",
    "category": "georgia_history",
    "difficulty": "intermediate",
    "badge": "საქ. ისტორია",
    "question": "ვინ იყო საქართველოს დემოკრატიული რესპუბლიკის მთავრობის თავმჯდომარე (1918–1921)?",
    "options": [
      "ნოე რამიშვილი",
      "ნოე ჟორდანია",
      "აკაკი ჩხენკელი",
      "კარლო ჩხეიძე"
    ],
    "correctIndex": 1,
    "explanation": "ნოე ჟორდანია პირველი რესპუბლიკის მთავრობას ხელმძღვანელობდა."
  },
  {
    "id": "fb-99",
    "category": "georgia_history",
    "difficulty": "intermediate",
    "badge": "საქ. ისტორია",
    "question": "ვინ დააარსა პირველი ქართული სტამბა თბილისში 1709 წელს?",
    "options": [
      "სულხან-საბა ორბელიანი",
      "ვახტანგ VI",
      "ანთიმოზ ივერიელი",
      "დავით გურამიშვილი"
    ],
    "correctIndex": 1,
    "explanation": "ვახტანგ VI-მ თბილისში დააარსა სტამბა, სადაც 1712 წელს „ვეფხისტყაოსანიც“ დაიბეჭდა."
  },
  {
    "id": "fb-100",
    "category": "georgia_history",
    "difficulty": "intermediate",
    "badge": "საქ. ისტორია",
    "question": "რომელ ბრძოლაში დაამარცხეს ქართველებმა თურქ-სელჩუკები 1121 წელს?",
    "options": [
      "ბასიანის",
      "შამქორის",
      "დიდგორის",
      "მარაბდის"
    ],
    "correctIndex": 2,
    "explanation": "დიდგორის ბრძოლა „ძლევაი საკვირველის“ სახელით შევიდა ისტორიაში."
  },
  {
    "id": "fb-101",
    "category": "georgia_history",
    "difficulty": "intermediate",
    "badge": "საქ. ისტორია",
    "question": "ვინ იყო „სიტყვის კონას“ ავტორი?",
    "options": [
      "ვახუშტი ბატონიშვილი",
      "სულხან-საბა ორბელიანი",
      "იოანე ბატონიშვილი",
      "ბესიკი"
    ],
    "correctIndex": 1,
    "explanation": "სულხან-საბა ორბელიანმა შექმნა პირველი დიდი განმარტებითი ქართული ლექსიკონი."
  },
  {
    "id": "fb-102",
    "category": "georgia_history",
    "difficulty": "intermediate",
    "badge": "საქ. ისტორია",
    "question": "რომელ წელს მოაწერა საქართველომ ხელი „სამოკავშირეო შეთანხმებას“ ევროკავშირთან (ასოცირების შეთანხმება)?",
    "options": [
      "2008",
      "2011",
      "2014",
      "2017"
    ],
    "correctIndex": 2,
    "explanation": "ევროკავშირთან ასოცირების შეთანხმებას ხელი 2014 წლის 27 ივნისს მოეწერა."
  },
  {
    "id": "fb-103",
    "category": "georgia_history",
    "difficulty": "advanced",
    "badge": "საქ. ისტორია",
    "question": "რომელ წელს გაიმართა ბასიანის ბრძოლა თამარ მეფის ეპოქაში?",
    "options": [
      "1195",
      "1202",
      "1210",
      "1220"
    ],
    "correctIndex": 1,
    "explanation": "ბასიანის ბრძოლაში (1202 წ.) ქართველებმა დაამარცხეს რუმის სასულთნო."
  },
  {
    "id": "fb-104",
    "category": "georgia_history",
    "difficulty": "advanced",
    "badge": "საქ. ისტორია",
    "question": "ვინ იყო ქართლის სამეფოს პირველი მეფე ძვ. წ. III საუკუნეში?",
    "options": [
      "მირვან I",
      "ფარნავაზ I",
      "ფარსმან I",
      "არშაკ I"
    ],
    "correctIndex": 1,
    "explanation": "ფარნავაზ I-ს უკავშირდება ქართლის სამეფოს შექმნა და ეროვნული რეფორმები."
  },
  {
    "id": "fb-105",
    "category": "georgia_history",
    "difficulty": "advanced",
    "badge": "საქ. ისტორია",
    "question": "რომელ წელს გაიმართა შამქორის ბრძოლა?",
    "options": [
      "1121",
      "1195",
      "1205",
      "1226"
    ],
    "correctIndex": 1,
    "explanation": "შამქორის ბრძოლა 1195 წელს გაიმართა დავით სოსლანის მეთაურობით."
  },
  {
    "id": "fb-106",
    "category": "georgia_history",
    "difficulty": "advanced",
    "badge": "საქ. ისტორია",
    "question": "რომელმა ქართველმა მოღვაწემ დაწერა „სიბრძნე სიცრუისა“?",
    "options": [
      "დავით გურამიშვილი",
      "სულხან-საბა ორბელიანი",
      "ანტონ I",
      "ალექსანდრე ჭავჭავაძე"
    ],
    "correctIndex": 1,
    "explanation": "„სიბრძნე სიცრუისა“ XVII საუკუნის ქართული იგავ-არაკების კრებულია."
  },
  {
    "id": "fb-107",
    "category": "georgia_history",
    "difficulty": "advanced",
    "badge": "საქ. ისტორია",
    "question": "რომელ წელს შევიდა საქართველო გაერო-ში (UN)?",
    "options": [
      "1991",
      "1992",
      "1995",
      "1999"
    ],
    "correctIndex": 1,
    "explanation": "საქართველო გაერო-ს წევრი გახდა 1992 წლის 31 ივლისს."
  },
  {
    "id": "fb-108",
    "category": "geography",
    "difficulty": "beginner",
    "badge": "გეოგრაფია",
    "question": "რომელ ზღვაზე გადის საქართველოს დასავლეთი საზღვარი?",
    "options": [
      "კასპიის ზღვა",
      "შავი ზღვა",
      "ხმელთაშუა ზღვა",
      "ეგეოსის ზღვა"
    ],
    "correctIndex": 1,
    "explanation": "საქართველოს დასავლეთი სანაპირო შავ ზღვას ესაზღვრება."
  },
  {
    "id": "fb-109",
    "category": "geography",
    "difficulty": "beginner",
    "badge": "გეოგრაფია",
    "question": "რომელი მდინარე მიედინება თბილისში?",
    "options": [
      "რიონი",
      "მტკვარი",
      "ენგური",
      "ალაზანი"
    ],
    "correctIndex": 1,
    "explanation": "მტკვარი თბილისს ორ ნაწილად ყოფს და კასპიის ზღვაში ჩაედინება."
  },
  {
    "id": "fb-110",
    "category": "geography",
    "difficulty": "beginner",
    "badge": "გეოგრაფია",
    "question": "რომელია მსოფლიოს უმაღლესი მწვერვალი?",
    "options": [
      "K2",
      "ევერესტი (ჯომოლუნგმა)",
      "მონბლანი",
      "კილიმანჯარო"
    ],
    "correctIndex": 1,
    "explanation": "ევერესტი (8,849 მ) ჰიმალაის მთებში მდებარეობს."
  },
  {
    "id": "fb-111",
    "category": "geography",
    "difficulty": "beginner",
    "badge": "გეოგრაფია",
    "question": "რომელია მსოფლიოს უდიდესი ცხელი უდაბნო?",
    "options": [
      "გობი",
      "საჰარა",
      "კალაჰარი",
      "ატაკამა"
    ],
    "correctIndex": 1,
    "explanation": "საჰარა ჩრდილოეთ აფრიკის უდიდეს ნაწილს იკავებს."
  },
  {
    "id": "fb-112",
    "category": "geography",
    "difficulty": "beginner",
    "badge": "გეოგრაფია",
    "question": "რომელი ქვეყნის დედაქალაქია პარიზი?",
    "options": [
      "ბელგია",
      "საფრანგეთი",
      "ესპანეთი",
      "იტალია"
    ],
    "correctIndex": 1,
    "explanation": "პარიზი საფრანგეთის დედაქალაქია მდინარე სენაზე."
  },
  {
    "id": "fb-113",
    "category": "geography",
    "difficulty": "beginner",
    "badge": "გეოგრაფია",
    "question": "რომელი ქვეყნის დედაქალაქია ლონდონი?",
    "options": [
      "ირლანდია",
      "დიდი ბრიტანეთი",
      "შოტლანდია",
      "კანადა"
    ],
    "correctIndex": 1,
    "explanation": "ლონდონი დიდი ბრიტანეთის დედაქალაქია."
  },
  {
    "id": "fb-114",
    "category": "geography",
    "difficulty": "beginner",
    "badge": "გეოგრაფია",
    "question": "რომელია საქართველოს სიდიდით მეორე ქალაქი?",
    "options": [
      "ქუთაისი",
      "ბათუმი",
      "რუსთავი",
      "გორი"
    ],
    "correctIndex": 1,
    "explanation": "ბათუმი აჭარის დედაქალაქი და მოსახლეობით საქართველოს მეორე ქალაქია."
  },
  {
    "id": "fb-115",
    "category": "geography",
    "difficulty": "beginner",
    "badge": "გეოგრაფია",
    "question": "რომელია მსოფლიოს უდიდესი კუნძული?",
    "options": [
      "მადაგასკარი",
      "გრენლანდია",
      "ავსტრალია",
      "ბორნეო"
    ],
    "correctIndex": 1,
    "explanation": "გრენლანდია მსოფლიოს უდიდესი კუნძულია (ავსტრალია კონტინენტად ითვლება)."
  },
  {
    "id": "fb-116",
    "category": "geography",
    "difficulty": "beginner",
    "badge": "გეოგრაფია",
    "question": "რომელი ქვეყნის დედაქალაქია ბერლინი?",
    "options": [
      "ავსტრია",
      "გერმანია",
      "შვეიცარია",
      "პოლონეთი"
    ],
    "correctIndex": 1,
    "explanation": "ბერლინი გერმანიის დედაქალაქია."
  },
  {
    "id": "fb-117",
    "category": "geography",
    "difficulty": "beginner",
    "badge": "გეოგრაფია",
    "question": "რომელ კონტინენტზე მდებარეობს ბრაზილია?",
    "options": [
      "ჩრდილოეთ ამერიკა",
      "სამხრეთ ამერიკა",
      "აფრიკა",
      "ევროპა"
    ],
    "correctIndex": 1,
    "explanation": "ბრაზილია სამხრეთ ამერიკის უდიდესი ქვეყანაა."
  },
  {
    "id": "fb-118",
    "category": "geography",
    "difficulty": "intermediate",
    "badge": "გეოგრაფია",
    "question": "რომელ რეგიონში მდებარეობს ქალაქი მესტია?",
    "options": [
      "რაჭა",
      "სვანეთი",
      "ხევსურეთი",
      "სამეგრელო"
    ],
    "correctIndex": 1,
    "explanation": "მესტია ზემო სვანეთის ცენტრია."
  },
  {
    "id": "fb-119",
    "category": "geography",
    "difficulty": "intermediate",
    "badge": "გეოგრაფია",
    "question": "რომელია საქართველოს ყველაზე გრძელი მდინარე (ქვეყნის შიგნით)?",
    "options": [
      "ალაზანი",
      "რიონი",
      "მტკვარი",
      "იორი"
    ],
    "correctIndex": 0,
    "explanation": "ალაზანი საქართველოს ტერიტორიაზე დაახლოებით 351–360 კმ სიგრძით მოედინება."
  },
  {
    "id": "fb-120",
    "category": "geography",
    "difficulty": "intermediate",
    "badge": "გეოგრაფია",
    "question": "რომელი ქვეყნის დედაქალაქია კანბერა?",
    "options": [
      "ახალი ზელანდია",
      "ავსტრალია",
      "კანადა",
      "არგენტინა"
    ],
    "correctIndex": 1,
    "explanation": "ავსტრალიის დედაქალაქი კანბერაა და არა სიდნეი."
  },
  {
    "id": "fb-121",
    "category": "geography",
    "difficulty": "intermediate",
    "badge": "გეოგრაფია",
    "question": "რომელი ქვეყნის დედაქალაქია ოტავა?",
    "options": [
      "კანადა",
      "აშშ",
      "ავსტრალია",
      "ნორვეგია"
    ],
    "correctIndex": 0,
    "explanation": "ოტავა კანადის დედაქალაქია."
  },
  {
    "id": "fb-122",
    "category": "geography",
    "difficulty": "intermediate",
    "badge": "გეოგრაფია",
    "question": "რომელია მსოფლიოს ყველაზე ღრმა ტბა?",
    "options": [
      "ვიქტორია",
      "ბაიკალი",
      "ტანგანიკა",
      "ტიტიკაკა"
    ],
    "correctIndex": 1,
    "explanation": "ბაიკალი (დაახლ. 1,642 მ) მსოფლიოს ყველაზე ღრმა მტკნარი ტბაა."
  },
  {
    "id": "fb-123",
    "category": "geography",
    "difficulty": "intermediate",
    "badge": "გეოგრაფია",
    "question": "რომელ ქვეყნებთან ესაზღვრება საქართველო?",
    "options": [
      "რუსეთი, თურქეთი, სომხეთი, აზერბაიჯანი",
      "რუსეთი, ირანი, სომხეთი, თურქეთი",
      "თურქეთი, უკრაინა, სომხეთი, აზერბაიჯანი",
      "აზერბაიჯანი, რუსეთი, ირანი, თურქეთი"
    ],
    "correctIndex": 0,
    "explanation": "საქართველოს 4 სახმელეთო მეზობელი ჰყავს."
  },
  {
    "id": "fb-124",
    "category": "geography",
    "difficulty": "intermediate",
    "badge": "გეოგრაფია",
    "question": "რომელი მთათა სისტემაა მსოფლიოში ყველაზე გრძელი?",
    "options": [
      "ჰიმალაი",
      "ალპები",
      "ანდები",
      "კავკასიონი"
    ],
    "correctIndex": 2,
    "explanation": "ანდები სამხრეთ ამერიკაში დაახლოებით 7,000 კმ-ზეა გადაჭიმული."
  },
  {
    "id": "fb-125",
    "category": "geography",
    "difficulty": "intermediate",
    "badge": "გეოგრაფია",
    "question": "რომელი ქვეყნის დედაქალაქია მადრიდი?",
    "options": [
      "პორტუგალია",
      "ესპანეთი",
      "არგენტინა",
      "ჩილე"
    ],
    "correctIndex": 1,
    "explanation": "მადრიდი ესპანეთის დედაქალაქია."
  },
  {
    "id": "fb-126",
    "category": "geography",
    "difficulty": "intermediate",
    "badge": "გეოგრაფია",
    "question": "რომელი სრუტე აკავშირებს შავ ზღვას მარმარილოს ზღვასთან?",
    "options": [
      "გიბრალტარი",
      "ბოსფორი",
      "ჰორმუზი",
      "ბაბ-ელ-მანდები"
    ],
    "correctIndex": 1,
    "explanation": "ბოსფორის სრუტე სტამბოლს ორ კონტინენტად ყოფს."
  },
  {
    "id": "fb-127",
    "category": "geography",
    "difficulty": "intermediate",
    "badge": "გეოგრაფია",
    "question": "რომელია ევროპის უმაღლესი მწვერვალი (ალპებში)?",
    "options": [
      "მატერჰორნი",
      "მონბლანი",
      "იუნგფრაუ",
      "ოლიმპო"
    ],
    "correctIndex": 1,
    "explanation": "მონბლანი (4,807 მ) ალპების უმაღლესი მწვერვალია."
  },
  {
    "id": "fb-128",
    "category": "geography",
    "difficulty": "advanced",
    "badge": "გეოგრაფია",
    "question": "რომელი ქვეყნის დედაქალაქია რეიკიავიკი?",
    "options": [
      "გრენლანდია",
      "ისლანდია",
      "ნორვეგია",
      "ფინეთი"
    ],
    "correctIndex": 1,
    "explanation": "რეიკიავიკი მსოფლიოს ყველაზე ჩრდილოეთით მდებარე დედაქალაქია."
  },
  {
    "id": "fb-129",
    "category": "geography",
    "difficulty": "advanced",
    "badge": "გეოგრაფია",
    "question": "რომელი ზღვა არ არის დაკავშირებული მსოფლიო ოკეანესთან (უდიდესი ტბაა)?",
    "options": [
      "შავი ზღვა",
      "კასპიის ზღვა",
      "წითელი ზღვა",
      "ადრიატიკის ზღვა"
    ],
    "correctIndex": 1,
    "explanation": "კასპიის ზღვა რეალურად მსოფლიოს უდიდესი ჩაკეტილი ტბაა."
  },
  {
    "id": "fb-130",
    "category": "geography",
    "difficulty": "advanced",
    "badge": "გეოგრაფია",
    "question": "რომელი ქვეყნის დედაქალაქია ლისაბონი?",
    "options": [
      "ესპანეთი",
      "პორტუგალია",
      "ბრაზილია",
      "მაროკო"
    ],
    "correctIndex": 1,
    "explanation": "ლისაბონი პორტუგალიის დედაქალაქია."
  },
  {
    "id": "fb-131",
    "category": "geography",
    "difficulty": "advanced",
    "badge": "გეოგრაფია",
    "question": "რომელ ოკეანეში მდებარეობს მარიანის ღრმული?",
    "options": [
      "ატლანტის",
      "ინდოეთის",
      "წყნარი",
      "არქტიკული"
    ],
    "correctIndex": 2,
    "explanation": "მარიანის ღრმული (~11,000 მ) წყნარი ოკეანის უღრმესი წერტილია."
  },
  {
    "id": "fb-132",
    "category": "geography",
    "difficulty": "advanced",
    "badge": "გეოგრაფია",
    "question": "რომელი კონტინენტის ქვეყანაა ეთიოპია?",
    "options": [
      "აზია",
      "აფრიკა",
      "სამხრეთ ამერიკა",
      "ევროპა"
    ],
    "correctIndex": 1,
    "explanation": "ეთიოპია აღმოსავლეთ აფრიკაში მდებარეობს."
  },
  {
    "id": "fb-133",
    "category": "general",
    "difficulty": "beginner",
    "badge": "ზოგადი",
    "question": "ვინ დახატა „მონა ლიზა“?",
    "options": [
      "ვინსენტ ვან გოგი",
      "ლეონარდო და ვინჩი",
      "პაბლო პიკასო",
      "მიქელანჯელო"
    ],
    "correctIndex": 1,
    "explanation": "ლეონარდო და ვინჩიმ „მონა ლიზა“ XVI საუკუნეში დახატა."
  },
  {
    "id": "fb-134",
    "category": "general",
    "difficulty": "beginner",
    "badge": "ზოგადი",
    "question": "რამდენი მოთამაშეა საფეხბურთო გუნდში მოედანზე ერთდროულად?",
    "options": [
      "9",
      "10",
      "11",
      "12"
    ],
    "correctIndex": 2,
    "explanation": "თითოეულ გუნდში მოედანზე 11 მოთამაშეა (მეკარის ჩათვლით)."
  },
  {
    "id": "fb-135",
    "category": "general",
    "difficulty": "beginner",
    "badge": "ზოგადი",
    "question": "რამდენ წელიწადში ერთხელ იმართება ზაფხულის ოლიმპიური თამაშები?",
    "options": [
      "2 წელიწადში",
      "3 წელიწადში",
      "4 წელიწადში",
      "5 წელიწადში"
    ],
    "correctIndex": 2,
    "explanation": "ოლიმპიური თამაშები ტრადიციულად 4 წელიწადში ერთხელ იმართება."
  },
  {
    "id": "fb-136",
    "category": "general",
    "difficulty": "beginner",
    "badge": "ზოგადი",
    "question": "რამდენი უჯრაა ჭადრაკის დაფაზე?",
    "options": [
      "32",
      "48",
      "64",
      "81"
    ],
    "correctIndex": 2,
    "explanation": "ჭადრაკის დაფა 8×8 = 64 უჯრისგან შედგება."
  },
  {
    "id": "fb-137",
    "category": "general",
    "difficulty": "beginner",
    "badge": "ზოგადი",
    "question": "რომელია მსოფლიოში ყველაზე გავრცელებული ვალუტა საერთაშორისო რეზერვებში?",
    "options": [
      "ევრო",
      "აშშ დოლარი",
      "იენი",
      "ფუნტი"
    ],
    "correctIndex": 1,
    "explanation": "აშშ დოლარი (USD) მსოფლიოს მთავარი სარეზერვო ვალუტაა."
  },
  {
    "id": "fb-138",
    "category": "general",
    "difficulty": "intermediate",
    "badge": "ზოგადი",
    "question": "ვინ დაწერა „ჰამლეტი“ და „რომეო და ჯულიეტა“?",
    "options": [
      "ჩარლზ დიკენსი",
      "უილიამ შექსპირი",
      "ვიქტორ ჰიუგო",
      "ჯორჯ ორუელი"
    ],
    "correctIndex": 1,
    "explanation": "უილიამ შექსპირი ინგლისური ლიტერატურის უდიდესი დრამატურგია."
  },
  {
    "id": "fb-139",
    "category": "general",
    "difficulty": "intermediate",
    "badge": "ზოგადი",
    "question": "ვინ დახატა „ვარსკვლავებიანი ღამე“?",
    "options": [
      "კლოდ მონე",
      "ვინსენტ ვან გოგი",
      "სალვადორ დალი",
      "რემბრანდტი"
    ],
    "correctIndex": 1,
    "explanation": "ვან გოგმა ეს ცნობილი ტილო 1889 წელს დახატა."
  },
  {
    "id": "fb-140",
    "category": "general",
    "difficulty": "intermediate",
    "badge": "ზოგადი",
    "question": "რომელ ქვეყანაში გაჩნდა თანამედროვე ოლიმპიური თამაშები?",
    "options": [
      "იტალია",
      "საბერძნეთი",
      "საფრანგეთი",
      "ინგლისი"
    ],
    "correctIndex": 1,
    "explanation": "პირველი თანამედროვე ოლიმპიადა 1896 წელს ათენში გაიმართა."
  },
  {
    "id": "fb-141",
    "category": "general",
    "difficulty": "intermediate",
    "badge": "ზოგადი",
    "question": "ვინ არის ავტორი რომანისა „1984“?",
    "options": [
      "ჯორჯ ორუელი",
      "ოლდოს ჰაქსლი",
      "რეი ბრედბერი",
      "ფრანც კაფკა"
    ],
    "correctIndex": 0,
    "explanation": "ჯორჯ ორუელის დისტოპიური რომანი „1984“ 1949 წელს გამოიცა."
  },
  {
    "id": "fb-142",
    "category": "general",
    "difficulty": "intermediate",
    "badge": "ზოგადი",
    "question": "რომელი მუსიკალური ინსტრუმენტი აქვს 88 კლავიშა?",
    "options": [
      "გიტარა",
      "როიალი / ფორტეპიანო",
      "ვიოლინო",
      "საქსოფონი"
    ],
    "correctIndex": 1,
    "explanation": "სტანდარტულ ფორტეპიანოს 88 კლავიშა აქვს (52 თეთრი, 36 შავი)."
  },
  {
    "id": "fb-143",
    "category": "general",
    "difficulty": "intermediate",
    "badge": "ზოგადი",
    "question": "რომელი ფილმის ფრენჩაიზიდან არის ჯედაები და „ძალა“?",
    "options": [
      "Star Trek",
      "Star Wars",
      "Avatar",
      "Dune"
    ],
    "correctIndex": 1,
    "explanation": "Star Wars ჯორჯ ლუკასის მიერ შექმნილი კულტური ფრენჩაიზია."
  },
  {
    "id": "fb-144",
    "category": "general",
    "difficulty": "intermediate",
    "badge": "ზოგადი",
    "question": "რომელი ფერი მიიღება ლურჯისა და ყვითლის შერევით (საღებავებში)?",
    "options": [
      "იისფერი",
      "მწვანე",
      "ნარინჯისფერი",
      "ყავისფერი"
    ],
    "correctIndex": 1,
    "explanation": "ლურჯი + ყვითელი = მწვანე."
  },
  {
    "id": "fb-145",
    "category": "general",
    "difficulty": "advanced",
    "badge": "ზოგადი",
    "question": "რომელი ნობელის პრემია არ არსებობს ორიგინალურ 5 ნომინაციაში?",
    "options": [
      "ფიზიკა",
      "მედიცინა",
      "მათემატიკა",
      "მშვიდობა"
    ],
    "correctIndex": 2,
    "explanation": "მათემატიკაში ნობელის პრემია არ გაიცემა — მისი ანალოგია Fields Medal."
  },
  {
    "id": "fb-146",
    "category": "general",
    "difficulty": "advanced",
    "badge": "ზოგადი",
    "question": "რომელ ქვეყანას ეკუთვნის სტუდია Ghibli?",
    "options": [
      "ჩინეთი",
      "სამხრეთ კორეა",
      "იაპონია",
      "ტაივანი"
    ],
    "correctIndex": 2,
    "explanation": "Studio Ghibli ჰაიაო მიაძაკისა და იაპონური ანიმაციის სიმბოლოა."
  },
  {
    "id": "fb-147",
    "category": "general",
    "difficulty": "beginner",
    "badge": "ზოგადი",
    "question": "რამდენი თვეა წელიწადში, რომელსაც 31 დღე აქვს?",
    "options": [
      "5",
      "6",
      "7",
      "8"
    ],
    "correctIndex": 2,
    "explanation": "7 თვეს აქვს 31 დღე: იან, მარ, მაი, ივლ, აგვ, ოქტ, დეკ."
  }
];
