import { Garment, Shop } from '../types';

const REGIONAL_CANONICAL_MAP: Array<[RegExp, string]> = [
  [/चांदनी\s*चौक|चाँदनी\s*चौक|চাঁদনি\s*চকের?|চাঁদনী\s*চকের?|చాందినీ\s*చౌక్|చాంద్ని\s*చౌక్|சாந்தினி\s*சௌக்|चांदणी\s*चौक|ચાંદની\s*ચોક|ಚಾಂದಿನಿ\s*ಚೌಕ್|ചാന്ദ്നി\s*ചൗക്ക്/gi, 'chandni chowk'],
  [/लाजपत\s*नगर|লাজপত\s*নগর|లాజపత్\s*నగర్|லஜ்பத்\s*நகர்|લાજપત\s*નગર|ಲಾಜಪತ್\s*ನಗರ್|ലജ്പത്\s*നഗർ/gi, 'lajpat nagar'],
  [/करोल\s*बाग|করোল\s*বাগ|కరోల్\s*బాగ్|கரோல்\s*பாக்|કરોલ\s*બાગ|ಕರೋಲ್\s*ಬಾಗ್|കരോൾ\s*ബാഗ്/gi, 'karol bagh'],
  [/साउथ\s*एक्स(?:टेंशन)?|সাউথ\s*এক্স(?:টেনশন)?|సౌత్\s*ఎక్స్(?:టెన్షన్)?|சவுத்\s*எக்ஸ்|સાઉથ\s*એક્સ|ಸೌತ್\s*ಎಕ್ಸ್|സൗത്ത്\s*എക്സ്/gi, 'south extension'],
  [/बनारसी|বেনারসি|బనారసి|பனாரசி|બનારસી|ಬನಾರಸಿ|ബനാറസി/gi, 'banarasi'],
  [/कांजीवरम|কাঞ্জিভরম|కంజీవరం|காஞ்சிபுரம்|કંજીવરમ|ಕಾಂಚೀಪುರಂ|കാഞ്ചീപുരം/gi, 'kanchipuram'],
  [/सिल्क|रेशम|সিল্ক|রেশম|సిల్క్|పట్టు|பட்டு|சில்க்|સિલ્ક|ರೇಷ್ಮೆ|പട്ട്|സിൽക്ക്/gi, 'silk'],
  [/साड़ियाँ|साड़ी|साड्या|साडी|শাড়ি|সাড়ি|చీరలు|చీర|புடவை|சேலை|સાડીઓ|સાડી|ಸೀರೆಗಳು|ಸೀರೆ|സാരി/gi, 'saree'],
  [/कुर्तियाँ|कुर्ती|कुर्ता|कुर्ते|কুর্তি|কুর্তা|পাঞ্জাবি|కుర్తీ|కుర్తా|குர்தா|કુર્તી|કુર્તા|ಕುರ್ತಾ|കുർത്ത/gi, 'kurta'],
  [/अनारकली|আনারকলি|అనార్కలి|அனார்கலி|અનારકલી|ಅನಾರ್ಕಲಿ|അനാർക്കലി/gi, 'anarkali'],
  [/शेरवानी|শেরওয়ানি|షేర్వానీ|ஷெர்வானி|શેરવાની|ಶೇರ್ವಾನಿ|ഷെർവാണി/gi, 'sherwani'],
  [/लिनन|লিনেন|లినెన్|லினன்|લિનન|ಲಿನನ್|ലിനൻ/gi, 'linen'],
  [/शर्ट|শার্ট|షర్ట్|சட்டை|શર્ટ|ಶರ್ಟ್|ഷർട്ട്/gi, 'shirt'],
  [/ड्रेसेज़|ड्रेस|ড্রেস|ফ্রক|డ్రెస్సులు|డ్రెస్|டிரஸ்|ડ્રેસ|ಡ್ರೆಸ್|ഡ്രസ്സ്/gi, 'dress'],
  [/सस्ता|कम\s*कीमत|कम\s*दाम|কম\s*দাম|সস্তা|తక్కువ\s*ధర|குறைந்த\s*விலை|स्वस्त|ઓછી\s*કિંમત|કમ\s*દામ|ಕಡಿಮೆ\s*ಬೆಲೆ|വില\s*കുറഞ്ഞ/gi, 'sasta cheap'],
  [/महंगा|ज्यादा\s*कीमत|বেশি\s*দাম|ఎక్కువ\s*ధర|அதிக\s*விலை|महाग|વધુ\s*કિંમત|ಹೆಚ್ಚು\s*ಬೆಲೆ|കൂടിയ\s*വില/gi, 'mehenga expensive'],
  [/के\s*अंदर|के\s*नीचे|तक|নিচে|তলের|లోపు|க்குள்|குள்|आत|અંદર|નીચે|ಒಳಗೆ|താഴെ/gi, 'under'],
  [/रुपये|रुपए|টাকা|రూపాయలు|ரூபாய்|રૂપિયા|ರೂಪಾಯಿ|രൂപ/gi, 'rupees'],
  [/होम\s*ट्रायल\s*बुक|ट्रायल\s*बुक|হোম\s*ট্রায়াল\s*বুক|ট্রায়াল\s*বুক|హోమ్\s*ట్రయల్\s*బుక్|ట్రయల్\s*బుక్|ஹோம்\s*டிரையல்\s*புக்|டிரையல்\s*புக்|होम\s*ट्रायल\s*बुक|હોમ\s*ટ્રાયલ\s*બુક|ટ્રાયલ\s*બુક|ಹೋಮ್\s*ಟ್ರಯಲ್\s*ಬುಕ್|ಟ್ರಯಲ್\s*ಬುಕ್|ഹോം\s*ട്രയൽ\s*ബുക്ക്|ട്രയൽ\s*ബുക്ക്/gi, 'book home trial'],
  [/बुक\s*करो|বুক\s*করো|బుక్\s*చేయి|புக்\s*செய்|बुक\s*करा|બુક\s*કરો|ಬುಕ್\s*ಮಾಡಿ|ബുക്ക്\s*ചെയ്യൂ/gi, 'book home trial'],
  [/बैग\s*खाली(?:\s*करो)?|बॅग\s*रिकामी(?:\s*करा)?|ব্যাগ\s*খালি(?:\s*করো)?|బ్యాగ్\s*ఖాళీ(?:\s*చేయి)?|பேக்\s*காலி|பை\s*காலி(?:\s*செய்)?|બેગ\s*ખાલી(?:\s*કરો)?|ಬ್ಯಾಗ್\s*ಖಾಲಿ(?:\s*ಮಾಡಿ)?|ബാഗ്\s*കാലി(?:\s*ആക്കൂ)?/gi, 'clear bag'],
  [/सभी\s*रखो|सब\s*रखो|सब\s*रख|সব\s*রাখো|అన్నీ\s*ఉంచు|அனைத்தும்\s*வை|सर्व\s*ठेवा|બધું\s*રાખો|ಎಲ್ಲ\s*ಇರಿಸಿ|ಎಲ್ಲವನ್ನೂ\s*ಇರಿಸಿ|എല്ലാം\s*സൂക്ഷിക്കുക|എല്ലാം\s*സ്വീകരിക്കുക/gi, 'keep all'],
  [/सभी\s*वापस|सब\s*वापस|सब\s*रिटर्न|সব\s*ফেরত|అన్నీ\s*రిటర్న్|అన్నీ\s*వెనక్కి|அனைத்தும்\s*திரும்ப|सर्व\s*परत|બધું\s*પરત|ಎಲ್ಲ\s*ಹಿಂತಿರುಗಿಸಿ|എല്ലാം\s*തിരികെ/gi, 'return all'],
  [/स्टेप\s*[1१]|पहला\s*स्टेप|প্রথম\s*ধাপ|ধাপ\s*[1১]|స్టెప్\s*[1౧]|మొదటి\s*స్టెప్|படி\s*[1௧]|முதல்\s*படி|पायरी\s*[1१]|पहिली\s*पायरी|સ્ટેપ\s*[1૧]|પહેલું\s*સ્ટેપ|ಹಂತ\s*[1೧]|ಮೊದಲ\s*ಹಂತ|ഘട്ടം\s*[1൧]|ആദ്യ\s*ഘട്ടം/gi, 'step 1'],
  [/स्टेप\s*[2२]|दूसरा\s*स्टेप|দ্বিতীয়\s*ধাপ|ধাপ\s*[2২]|స్టెప్\s*[2౨]|రెండవ\s*స్టెప్|படி\s*[2௨]|இரண்டாவது\s*படி|पायरी\s*[2२]|दुसरी\s*पायरी|સ્ટેપ\s*[2૨]|બીજું\s*સ્ટેપ|ಹಂತ\s*[2೨]|ಎರಡನೇ\s*ಹಂತ|ഘട്ടം\s*[2൨]|രണ്ടാമത്തെ\s*ഘട്ടം/gi, 'step 2'],
  [/स्टेप\s*[3३]|तीसरा\s*स्टेप|তৃতীয়\s*ধাপ|ধাপ\s*[3৩]|స్టెప్\s*[3౩]|మూడవ\s*స్టెప్|படி\s*[3௩]|மூன்றாவது\s*படி|पायरी\s*[3३]|तिसरी\s*पायरी|સ્ટેપ\s*[3૩]|ત્રીજું\s*સ્ટેપ|ಹಂತ\s*[3೩]|ಮೂರನೇ\s*ಹಂತ|ഘട്ടം\s*[3൩]|മൂന്നാമത്തെ\s*ഘട്ടം/gi, 'step 3'],
  [/स्टेप\s*[4४]|चौथा\s*स्टेप|চতুর্থ\s*ধাপ|ধাপ\s*[4৪]|స్టెప్\s*[4౪]|నాలుగవ\s*స్టెప్|படி\s*[4௪]|நான்காவது\s*படி|पायरी\s*[4४]|चौथी\s*पायरी|સ્ટેપ\s*[4૪]|ચોથું\s*સ્ટેપ|ಹಂತ\s*[4೪]|ನಾಲ್ಕನೇ\s*ಹಂತ|ഘട്ടം\s*[4൪]|നാലാമത്തെ\s*ഘട്ടം/gi, 'step 4'],
  [/अगला\s*स्टेप|आगे\s*बढ़ो|পরবর্তী\s*ধাপ|পরের\s*ধাপ|తదుపరి\s*స్టెప్|அடுத்த\s*படி|पुढची\s*पायरी|આગળનું\s*સ્ટેપ|ಮುಂದಿನ\s*ಹಂತ|അടുത്ത\s*ഘട്ടം/gi, 'next step'],
  [/पेमेंट\s*डन|पेमेंट\s*पूरा|পেমেন্ট\s*সম্পন্ন|পেমেন্ট\s*হয়েছে|పేమెంట్\s*పూర్తయింది|கட்டணம்\s*முடிந்தது|पेमेंट\s*पूर्ण|પેમેન્ટ\s*પૂર્ણ|ಪಾವತಿ\s*ಪೂರ್ಣ|പേയ്‌മെന്റ്\s*പൂർത്തിയായി/gi, 'payment done'],
  [/नकद|कैश|নগদ|ক্যাশ|నగదు|క్యాష్|ரொக்கம்|கேஷ்|रोख|रोकड|રોકડ|ನಗದು|ക്യാഷ്/gi, 'cash'],
  [/यूपीआई|ইউপিআই|యూపీఐ|யுபிஐ|यूपीआय|યુપીઆઈ|ಯುಪಿಐ|യുപിഐ/gi, 'upi'],
  [/पीओएस|কার্ড\s*মেশিন|పిఓఎస్|பிஓஎஸ்|पीओएस|પીઓએસ|ಪಿಒಎಸ್|പിഒഎസ്/gi, 'pos'],
  [/प्रिंट|প্রিন্ট|ప్రింట్|பிரிண்ட்|પ્રિન્ટ|ಪ್ರಿಂಟ್|പ്രിന്റ്/gi, 'print'],
  [/रसीद|बिल|ইনভয়েস|রসিদ|বিল|బిల్|ఇన్వాయిస్|பில்|ரசீது|पावती|બિલ|બીલ|ಬಿಲ್|ബിൽ|ഇൻവോയ്സ്/gi, 'bill'],
  [/डार्क(?:\s*मोड)?|ডার্ক(?:\s*মোড)?|డార్క్(?:\s*మోడ్)?|டார்க்(?:\s*மோடு)?|डार्क|ડાર્ક|ಡಾರ್ಕ್|ഡാർക്ക്/gi, 'dark'],
  [/लाइट(?:\s*मोड)?|লাইট(?:\s*মোড)?|లైట్(?:\s*మోడ్)?|லைட்(?:\s*மோடு)?|लाइट|લાઇટ|ಲೈಟ್|ലൈറ്റ്/gi, 'light'],
  [/ट्रायल\s*रूम|ট্রায়াল\s*রুম|ట్రయల్\s*రూమ్|டிரையல்\s*ரூம்|ट्रायल\s*रूम|ટ્રાયલ\s*રૂમ|ಟ್ರಯಲ್\s*ರೂಮ್|ട്രയൽ\s*റൂം/gi, 'trial room'],
  [/बैग\s*में|कार्ट\s*में|बैग|कार्ट|बॅगमध्ये|बॅग|बस्ता|ঝুড়ি|ব্যাগে|ব্যাগ|কার্টে|কার্ট|బ్యాగ్‌లో|బ్యాగ్|కార్ట్‌లో|కార్ట్|பையில்|பேக்கில்|பை|கார்ட்|பேக்|બેગમાં|બેગ|કાર્ટ|બ್ಯಾಗ್‌ನಲ್ಲಿ|ಬ್ಯಾಗಲ್ಲಿ|ಬ್ಯಾಗ್|ಕಾರ್ಟ್|ബാഗിൽ|ബാഗ്|കാർട്ടിൽ|കാർട്ട്/gi, ' bag '],
  [/बिक्री|सेल्स|कमाई|বিক্রয়|বিক্রি|আয়|అమ్మకాలు|సేల్స్|సంపాదన|விற்பனை|வருமானம்|विक्री|कमाई|વેચાણ|કમાણી|ಮಾರಾಟ|ಗಳಿಕೆ|വിൽപ്പന|വരുമാനം/gi, 'sales'],
  [/कैटलॉग|स्टॉक|ক্যাটালগ|স্টক|కేటలాగ్|స్టాక్|பட்டியல்|கேட்டலாக்|कॅटलॉग|स्टॉक|કેટલોગ|કૅટલૉગ|ಕ್ಯಾಟಲಾಗ್|കാറ്റലോഗ്/gi, 'catalog'],
  [/ऑर्डर्स|ऑर्डर|অর্ডার|ఆర్డర్లు|ఆర్డర్|ஆர்டர்கள்|ஆர்டர்|ऑर्डर|ઓર્ડર|ಆರ್ಡರ್|ഓർഡർ/gi, 'orders'],
  [/अपलोड|নতুন\s*পোশাক|আপলোড|అప్‌లోడ్|కొత్త\s*దుస్తులు|அப்லோட்|புதிய\s*உடை|अपलोड|અપલોડ|ಅಪ್‌ಲೋಡ್|അപ്‌ലോഡ്/gi, 'upload'],
  [/विशलिस्ट|पसंद|सेव|সেভ|উইশলিস্ট|సేవ్|విష్‌లిస్ట్|சேமி|सेव्ह|સેવ|ಉಳಿಸು|സേവ്/gi, 'save wishlist'],
  [/हटाओ|निकालो|সরাও|తొలగించు|நீக்கு|काढा|દૂર\s*કરો|ತೆಗೆದುಹಾಕು|നീക്കം/gi, 'remove'],
  [/रखो|राख|রাখো|ఉంచు|வை|ठेवा|રાખો|ಇರಿಸಿ|സൂക്ഷിക്കുക/gi, 'keep'],
  [/वापस|रिटर्न|ফেরত|రిటర్న్|திரும்ப|परत|પરત|ಹಿಂತಿರುಗಿಸು|തിരികെ/gi, 'return'],
  [/साइज|साइज़|সাইজ|సైజు|அளவு|साइज|સાઇઝ|ಗಾತ್ರ|സൈസ്/gi, 'size'],
  [/पब्लिश|सबमिट|পাবলिश|పబ్లిష్|வெளியிடு|पब्लिश|પબ્લિશ|ಪ್ರಕಟಿಸಿ|പ്രസിദ്ധീകരിക്കുക/gi, 'publish'],
  [/बंद\s*करो|बंद|বন্ধ\s*করো|বন্ধ|మూసివేయి|మూయు|மூடு|बंद\s*करा|બંધ\s*કરો|ಮುಚ್ಚಿ|അടയ്ക്കുക|ക്ലോസ്/gi, 'close'],
  [/रीसेट|रिसेट|सब\s*दिखाओ|রিসেট|সব\s*দেখাও|రీసెట్|అన్నీ\s*చూపించు|மீட்டமை|அனைத்தும்\s*காட்டு|रीसेट|रिसेट|રીસેટ|બધું\s*બતાવો|ಮರುಹೊಂದಿಸಿ|ರೀಸೆಟ್|റീസெட்/gi, 'reset'],
  [/जोड़ो|डालो|যোগ\s*করো|যোগ|অ্যাড|చేర్చు|యాడ్|சேர்|ஆட்|टाका|जोडा|ઉમેરો|એડ|ಸೇರಿಸಿ|ಆಡ್|ചേർക്കുക|ആഡ്/gi, 'add'],
  [/खोलो|ओपन|খোলো|ওপেন|తెరువు|ఓపెన్|திற|ஓபன்|उघडा|ओपन|ખોલો|ઓપન|ತೆರೆಯಿರಿ|ಓಪನ್|തുറക്കുക|ഓപ്പൺ/gi, 'open'],
  [/दिखाओ|शो|দেখাও|শো|చూపించు|షో|காட்டு|ஷோ|दाखवा|બતાવો|તೋರಿಸು|ಕാണിക്കുക|കാണിക്കൂ/gi, 'show'],
  [/दुकानें|बुटीक|দোকানগুলো|দোকান|বুটিক|షాపులు|దుకాణాలు|బొటిక్|கடைகள்|கடை|பொட்டிக்|दुकाने|दुकान|દુકાનો|દુકાન|અંગડીઓ|ಅಂಗಡಿಗಳು|ಅಂಗಡಿ|കടകൾ|കട/gi, 'shops'],
  [/इंग्लिश|अंग्रेजी|ইংরেজি|ఇంగ్లీష్|ஆங்கிலம்|इंग्रजी|અંગ્રેજી|ಇಂಗ್ಲಿಷ್|ഇംഗ്ലീഷ്/gi, 'english'],
  [/हिंग्लिश|হিংলিশ|హింగ్లిష్|ஹிங்கிலிஷ்|હિંગ્લિશ|ಹಿಂಗ್ಲಿಷ್|ഹിംഗ്ലിഷ്/gi, 'hinglish'],
  [/हिंदी|हिन्दी|হিন্দি|హిందీ|இந்தி|हिंदी|હિન્દી|ಹಿಂದಿ|हिन्दी/gi, 'hindi'],
  [/बंगाली|बांग्ला|বাংলা|బెంగాలీ|வங்காளம்|बंगाली|બંગાળી|ಬಂಗಾಳಿ|ബംഗാളി/gi, 'bengali'],
  [/तेलुगु|তেলেগু|తెలుగు|தెலுங்கு|तेलगू|તેલુગુ|ತೆಲುಗು|തെലുങ്ക്/gi, 'telugu'],
  [/तमिल|তামিল|తమిళం|தமிழ்|तमिळ|તમિલ|ತಮಿಳು|തമിഴ്/gi, 'tamil'],
  [/मराठी|মারাঠি|మరాఠీ|மராத்தி|मराठी|મરાಠી|ಮರಾಠಿ|മറാഠി/gi, 'marathi'],
  [/गुजराती|গুজরাটি|గుజరాతీ|குஜராத்தி|गुजराती|ગુજરાતી|ಗುજરાತಿ|ഗുജറാത്തി/gi, 'gujarati'],
  [/कन्नड़|কন্নড়|కన్నడ|கன்னடம்|कन्नड|કન્નડ|ಕನ್ನಡ|കന്നഡ/gi, 'kannada'],
  [/मलयालम|মালায়ালাম|మలయాళం|மலையாளம்|मल्याळम|മലയാളം|ಮലಯಾಳಂ/gi, 'malayalam'],
];

const INDIC_BLOCKS: Array<[number, number]> = [
  [0x0900, 0x097f], // Devanagari (hi, mr)
  [0x0980, 0x09ff], // Bengali (bn)
  [0x0a80, 0x0aff], // Gujarati (gu)
  [0x0b80, 0x0bff], // Tamil (ta)
  [0x0c00, 0x0c7f], // Telugu (te)
  [0x0c80, 0x0cff], // Kannada (kn)
  [0x0d00, 0x0d7f], // Malayalam (ml)
];

const INDIC_VOWELS: Record<number, string> = {
  0x05: 'a',
  0x06: 'a',
  0x07: 'i',
  0x08: 'i',
  0x09: 'u',
  0x0a: 'u',
  0x0b: 'ri',
  0x0d: 'e',
  0x0e: 'e',
  0x0f: 'e',
  0x10: 'ai',
  0x11: 'o',
  0x12: 'o',
  0x13: 'o',
  0x14: 'au',
};

const INDIC_CONSONANTS: Record<number, string> = {
  0x15: 'k',
  0x16: 'kh',
  0x17: 'g',
  0x18: 'gh',
  0x19: 'n',
  0x1a: 'ch',
  0x1b: 'chh',
  0x1c: 'j',
  0x1d: 'jh',
  0x1e: 'n',
  0x1f: 't',
  0x20: 'th',
  0x21: 'd',
  0x22: 'dh',
  0x23: 'n',
  0x24: 't',
  0x25: 'th',
  0x26: 'd',
  0x27: 'dh',
  0x28: 'n',
  0x29: 'n',
  0x2a: 'p',
  0x2b: 'ph',
  0x2c: 'b',
  0x2d: 'bh',
  0x2e: 'm',
  0x2f: 'y',
  0x30: 'r',
  0x31: 'r',
  0x32: 'l',
  0x33: 'l',
  0x34: 'l',
  0x35: 'v',
  0x36: 'sh',
  0x37: 'sh',
  0x38: 's',
  0x39: 'h',
  0x58: 'k',
  0x59: 'kh',
  0x5a: 'g',
  0x5b: 'z',
  0x5c: 'r',
  0x5d: 'rh',
  0x5e: 'f',
  0x5f: 'y',
};

const INDIC_MATRAS: Record<number, string> = {
  0x3e: 'a',
  0x3f: 'i',
  0x40: 'i',
  0x41: 'u',
  0x42: 'u',
  0x43: 'ri',
  0x45: 'e',
  0x46: 'e',
  0x47: 'e',
  0x48: 'ai',
  0x49: 'o',
  0x4a: 'o',
  0x4b: 'o',
  0x4c: 'au',
};

const MALAYALAM_CHILLU: Record<number, string> = {
  0x7a: 'n',
  0x7b: 'n',
  0x7c: 'r',
  0x7d: 'l',
  0x7e: 'l',
  0x7f: 'k',
};

function findIndicBlockStart(cp: number): number | null {
  for (const [start, end] of INDIC_BLOCKS) {
    if (cp >= start && cp <= end) return start;
  }
  return null;
}

/**
 * Phonetic multi-script Indic (Devanagari, Bengali, Gujarati, Tamil, Telugu, Kannada, Malayalam)
 * to Roman ASCII transliterator so spoken English/Hinglish transcribed into any Indian script
 * parses identically to English/Hinglish voice commands.
 */
export function transliterateIndicToRoman(raw: string): string {
  let out = '';
  let lastConsonantLen = 0;
  let pendingSchwa = false;

  const flushSchwa = (keep: boolean) => {
    if (pendingSchwa && keep) {
      out += 'a';
    }
    pendingSchwa = false;
  };

  for (const ch of raw) {
    const cp = ch.codePointAt(0) ?? 0;
    const blockStart = findIndicBlockStart(cp);
    if (blockStart === null) {
      flushSchwa(false);
      lastConsonantLen = 0;
      out += ch;
      continue;
    }

    const offset = cp - blockStart;
    if (offset >= 0x66 && offset <= 0x6f) {
      flushSchwa(false);
      lastConsonantLen = 0;
      out += String(offset - 0x66);
      continue;
    }

    if (blockStart === 0x0d00 && MALAYALAM_CHILLU[offset]) {
      flushSchwa(true);
      lastConsonantLen = 0;
      out += MALAYALAM_CHILLU[offset];
      continue;
    }

    if (INDIC_VOWELS[offset]) {
      flushSchwa(true);
      lastConsonantLen = 0;
      out += INDIC_VOWELS[offset];
      continue;
    }

    if (INDIC_CONSONANTS[offset]) {
      flushSchwa(true);
      const cons = INDIC_CONSONANTS[offset];
      out += cons;
      lastConsonantLen = cons.length;
      pendingSchwa = true;
      continue;
    }

    if (offset === 0x3c && lastConsonantLen > 0) {
      const stem = out.slice(-lastConsonantLen);
      const nuktaMap: Record<string, string> = { ph: 'f', j: 'z', d: 'r', dh: 'rh' };
      if (nuktaMap[stem]) {
        out = out.slice(0, -lastConsonantLen) + nuktaMap[stem];
        lastConsonantLen = nuktaMap[stem].length;
      }
      continue;
    }

    if (INDIC_MATRAS[offset]) {
      pendingSchwa = false;
      lastConsonantLen = 0;
      out += INDIC_MATRAS[offset];
      continue;
    }

    if (offset === 0x4d) {
      pendingSchwa = false;
      lastConsonantLen = 0;
      continue;
    }

    if (offset === 0x01 || offset === 0x02) {
      flushSchwa(true);
      lastConsonantLen = 0;
      out += 'n';
      continue;
    }

    if (offset === 0x03) {
      flushSchwa(true);
      lastConsonantLen = 0;
      out += 'h';
    }
  }

  flushSchwa(false);
  return out;
}

const VOICE_LOANWORD_ALIASES: Record<string, string> = {
  opan: 'open',
  opana: 'open',
  oppan: 'open',
  opn: 'open',
  wopan: 'open',
  klos: 'close',
  kloz: 'close',
  kloj: 'close',
  klosa: 'close',
  sho: 'show',
  shau: 'show',
  shou: 'show',
  viyu: 'view',
  vyu: 'view',
  vew: 'view',
  mai: 'my',
  may: 'my',
  maay: 'my',
  maai: 'my',
  maia: 'my',
  kart: 'cart',
  kaart: 'cart',
  karta: 'cart',
  kartt: 'cart',
  karat: 'cart',
  baig: 'bag',
  beg: 'bag',
  beeg: 'bag',
  byag: 'bag',
  bagg: 'bag',
  baag: 'bag',
  pek: 'bag',
  aid: 'add',
  ed: 'add',
  aad: 'add',
  tu: 'to',
  stor: 'store',
  stora: 'store',
  staur: 'store',
  stors: 'stores',
  staurs: 'stores',
  shap: 'shop',
  shaps: 'shops',
  traiyal: 'trial',
  triyal: 'trial',
  trayal: 'trial',
  trayl: 'trial',
  rum: 'room',
  ruum: 'room',
  parint: 'print',
  prent: 'print',
  preent: 'print',
  bil: 'bill',
  beel: 'bill',
  pil: 'bill',
  invois: 'invoice',
  invoys: 'invoice',
  inavois: 'invoice',
  envois: 'invoice',
  daark: 'dark',
  lait: 'light',
  layt: 'light',
  mod: 'mode',
  modh: 'mode',
  thim: 'theme',
  theem: 'theme',
  logina: 'login',
  lagin: 'login',
  logaut: 'logout',
  lagaut: 'logout',
  vhatsap: 'whatsapp',
  vhatsep: 'whatsapp',
  vhotsaip: 'whatsapp',
  watsap: 'whatsapp',
  vaatsap: 'whatsapp',
  faamili: 'family',
  femili: 'family',
  feemili: 'family',
  pairents: 'parents',
  perents: 'parents',
  sher: 'share',
  sheyar: 'share',
  raset: 'reset',
  riset: 'reset',
  klayar: 'clear',
  kliyar: 'clear',
  filtar: 'filter',
  filtars: 'filters',
  sari: 'saree',
  saari: 'saree',
  sadi: 'saree',
  saadi: 'saree',
  sariya: 'saree',
  shari: 'saree',
  sarij: 'sarees',
  saarij: 'sarees',
  kurti: 'kurta',
  sart: 'shirt',
  shart: 'shirt',
  sharts: 'shirts',
  dres: 'dress',
  dreses: 'dresses',
  linan: 'linen',
  seelk: 'silk',
  silak: 'silk',
  banaarasi: 'banarasi',
  banarsi: 'banarasi',
  benarasi: 'banarasi',
  kanchivaram: 'kanchipuram',
  kanjivaram: 'kanchipuram',
  chandani: 'chandni',
  chaandni: 'chandni',
  chauk: 'chowk',
  chok: 'chowk',
  lajapat: 'lajpat',
  laajpat: 'lajpat',
  karol: 'karol',
  bagh: 'bagh',
  sauth: 'south',
  ekstenshan: 'extension',
  ekstensan: 'extension',
  dilivar: 'deliver',
  delivar: 'deliver',
  dilevar: 'deliver',
  dilivari: 'delivery',
  istep: 'step',
  istepa: 'step',
  yupiai: 'upi',
  yupiaayi: 'upi',
  kaish: 'cash',
  kesh: 'cash',
  kash: 'cash',
  kard: 'card',
  kaard: 'card',
  risit: 'receipt',
  risiid: 'receipt',
  riseept: 'receipt',
  rasid: 'receipt',
  katalag: 'catalog',
  kaitalog: 'catalog',
  kaitelog: 'catalog',
  kyatalog: 'catalog',
  kyatalag: 'catalog',
  aplod: 'upload',
  apalod: 'upload',
  uplod: 'upload',
  ordar: 'orders',
  ordars: 'orders',
  aardar: 'orders',
  sel: 'sales',
  sels: 'sales',
  sail: 'sales',
  dokan: 'dukaan',
  dukan: 'dukaan',
  dukaanen: 'dukaans',
  khol: 'kholo',
  dikhao: 'dikhao',
  dekhao: 'dikhao',
  mina: 'meena',
  vastr: 'vastra',
  royel: 'royal',
  roiyal: 'royal',
  heritej: 'heritage',
  plij: 'please',
  pliz: 'please',
  sasta: 'sasta',
  kimat: 'price',
  prais: 'price',
  praice: 'price',
  rupaye: 'rupees',
  rupaiye: 'rupees',
  rupees: 'rupees',
  andar: 'under',
  saiz: 'size',
  kalar: 'color',
  vishlist: 'wishlist',
  fevret: 'wishlist',
  rimuv: 'remove',
  pablish: 'publish',
  sabmit: 'publish',
  bangla: 'bengali',
  hinglish: 'hinglish',
  reting: 'rating',
  diskaunt: 'discount',
  benarsi: 'banarasi',
  shervani: 'sherwani',
  kanchipurm: 'kanchipuram',
  lajpath: 'lajpat',
  chndni: 'chandni',
  frock: 'dress',
  gown: 'dress',
  tote: 'bag',
  basket: 'bag',
  sack: 'bag',
  handbag: 'bag',
  bookmark: 'wishlist',
  favorite: 'wishlist',
  favorites: 'wishlist',
  favourite: 'wishlist',
  favourites: 'wishlist',
  halo: 'hello',
  hallo: 'hello',
  namste: 'namaste',
  dhanyavad: 'thanks',
  dhanyavaad: 'thanks',
  shukriya: 'thanks',
  paise: 'payment',
  rupay: 'rupees',
  kadam: 'step',
  hom: 'home',
  buk: 'book',
  traiyl: 'trial',
};

/**
 * Converts any multilingual transcript (including English spoken while in hi-IN/bn-IN/te-IN/etc.)
 * into clean ASCII command/search text by combining native canonical mapping, Indic phonetic
 * transliteration, and voice loanword normalization.
 */
export function transliterateToSearchableRoman(raw: string): string {
  const preMapped = canonicalizeMultilingualText(raw);
  const romanRaw = transliterateIndicToRoman(preMapped)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!romanRaw) return '';

  return romanRaw
    .split(' ')
    .map((word) => {
      if (VOICE_LOANWORD_ALIASES[word]) return VOICE_LOANWORD_ALIASES[word];
      const collapsed = word.replace(/([bcdfghjklmnpqrstvwxyz])\1+/g, '$1');
      return VOICE_LOANWORD_ALIASES[collapsed] || word;
    })
    .join(' ');
}

const QUERY_NOISE_WORDS = new Set([
  'show',
  'me',
  'find',
  'search',
  'get',
  'give',
  'for',
  'please',
  'in',
  'at',
  'from',
  'near',
  'nearby',
  'around',
  'on',
  'of',
  'the',
  'a',
  'an',
  'some',
  'all',
  'dikhao',
  'kholo',
  'batao',
  'dhundo',
  'chahiye',
  'dekhao',
  'chupinchu',
  'kaattu',
  'cheyi',
  'ke',
  'ki',
  'ka',
  'mein',
  'er',
  'se',
  'lo',
  'nu',
  'wale',
  'wali',
  'outfit',
  'outfits',
  'cloth',
  'clothes',
  'kapde',
  'store',
  'stores',
  'shop',
  'shops',
  'dukaan',
  'dukaans',
  'dukaanein',
  'boutique',
  'boutiques',
  'dokan',
  'দোকান',
  'দোকানগুলো',
  'চকের',
  'দেখাও',
  'খোলো',
  'షాపులు',
  'షాపు',
  'దుకాణాలు',
  'చూపించు',
  'दुकानें',
  'दिखाओ',
  'खोलो',
  'कपड़े',
  'கடைகள்',
  'காட்டு',
  'दुकाने',
  'दाखवा',
  'દુકાનો',
  'બતાવો',
  'ಅಂಗಡಿಗಳು',
  'ತೋರಿಸು',
  'കടകൾ',
  'കാണിക്കൂ',
  'under',
  'below',
  'within',
  'upto',
  'max',
  'budget',
  'tak',
  'kam',
  'rupees',
  'rupaye',
  'rs',
  'inr',
  'cheap',
  'cheapest',
  'sasta',
  'mehenga',
  'expensive',
  'lowest',
  'highest',
  'price',
  'sort',
  'rating',
  'discount',
  'would',
  'could',
  'should',
  'want',
  'looking',
  'need',
  'got',
  'have',
  'any',
  'nice',
  'good',
  'available',
  'there',
  'here',
  'kindly',
  'maybe',
  'actually',
  'something',
  'options',
  'pieces',
  'piece',
  'collection',
  'wear',
  'tell',
  'about',
  'koro',
  'korun',
  'cheyandi',
  'seiyunga',
  'seyyungal',
  'maadi',
  'maadu',
  'cheyyu',
  'cheyyuka',
  'kara',
  'dakhva',
  'batavo',
  'torisu',
  'kanikkuka',
  'khulo',
  'ughda',
  'tereyiri',
  'turakkuka',
  'add',
  'open',
  'bag',
  'buy',
  'purchase',
  'shopping',
  'help',
  'plz',
  'pls',
  'can',
  'czn',
  'you',
  'will',
  'try',
  'trial',
  'home',
  'order',
  'my',
]);

const INDIC_DIGIT_BASES = [0x0966, 0x09e6, 0x0ae6, 0x0be6, 0x0c66, 0x0ce6, 0x0d66];

/** Converts Indic script numerals (Devanagari, Bengali, Gujarati, Tamil, Telugu, Kannada, Malayalam) to ASCII digits. */
export function normalizeIndicDigits(raw: string): string {
  let out = '';
  for (const ch of raw) {
    const cp = ch.codePointAt(0) ?? 0;
    let mapped = ch;
    for (const base of INDIC_DIGIT_BASES) {
      if (cp >= base && cp <= base + 9) {
        mapped = String(cp - base);
        break;
      }
    }
    out += mapped;
  }
  return out;
}

/** Extracts an explicit maximum price budget like "under 3000", "around 4k", "₹4,500 ke andar", or "nothing over 2500". */
export function extractMaxBudget(rawText: string, romanNorm = ''): number | undefined {
  const expandThousands = (s: string) =>
    s
      .replace(/\b(\d+(?:\.\d+)?)\s*k\b/gi, (_, n) => String(Math.round(Number(n) * 1000)))
      .replace(/\b(\d+(?:\.\d+)?)\s*(?:grand|thousand|hazaar|hazar)\b/gi, (_, n) =>
        String(Math.round(Number(n) * 1000))
      );

  const candidates = [
    expandThousands(normalizeIndicDigits(canonicalizeMultilingualText(rawText)).replace(/,/g, '')),
    expandThousands(normalizeIndicDigits(romanNorm).replace(/,/g, '')),
  ];
  for (const src of candidates) {
    const underBefore = src.match(
      /(?:under|below|less than|cheaper than|nothing over|not more than|within|up\s*to|upto|max(?:imum)?|budget(?:\s+(?:is|of|around))?|around)\s*(?:rs\.?|inr|₹|rupees?)?\s*(\d{3,6})\b/i
    );
    if (underBefore?.[1]) return Number(underBefore[1]);
    const underAfter = src.match(
      /(?:rs\.?|inr|₹)?\s*(\d{3,6})\s*(?:rs\.?|inr|₹|rupees?)?\s*(?:under|ke andar|andar|tak|kam|below|or less|only|max|budget)\b/i
    );
    if (underAfter?.[1]) return Number(underAfter[1]);
  }
  return undefined;
}

export function canonicalizeMultilingualText(raw: string): string {
  let out = raw;
  for (const [pattern, replacement] of REGIONAL_CANONICAL_MAP) {
    out = out.replace(pattern, ` ${replacement} `);
  }
  return out;
}

export function normalizeSearchTokens(rawQuery: string): string[] {
  const canonical = canonicalizeMultilingualText(rawQuery);
  const words = canonical
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !QUERY_NOISE_WORDS.has(w));

  return Array.from(new Set(words));
}

function tokenMatchesHaystack(token: string, haystack: string): boolean {
  if (haystack.includes(token)) return true;
  if (token.endsWith('es') && token.length > 4 && haystack.includes(token.slice(0, -2))) {
    return true;
  }
  if (token.endsWith('s') && token.length > 3 && haystack.includes(token.slice(0, -1))) {
    return true;
  }
  return false;
}

export function garmentMatchesSearch(garment: Garment, rawQuery: string): boolean {
  const tokens = normalizeSearchTokens(rawQuery);
  if (tokens.length === 0) return true;

  const haystack = [
    garment.title,
    garment.fabric,
    garment.category,
    garment.shopName,
    garment.shopArea,
    garment.description,
    garment.fabricDetails?.weave || '',
    garment.fabricDetails?.feel || '',
  ]
    .join(' ')
    .toLowerCase();

  return tokens.every((tok) => tokenMatchesHaystack(tok, haystack));
}

export function shopMatchesSearch(shop: Shop, rawQuery: string): boolean {
  const tokens = normalizeSearchTokens(rawQuery);
  if (tokens.length === 0) return true;

  const haystack = [
    shop.name,
    shop.ownerName,
    shop.marketArea,
    shop.address,
    shop.category.join(' '),
    shop.description || '',
  ]
    .join(' ')
    .toLowerCase();

  return tokens.every((tok) => tokenMatchesHaystack(tok, haystack));
}
