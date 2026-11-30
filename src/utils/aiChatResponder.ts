import { AREA_PIN_MAP } from '../data/deliveryEstimate';
import { Garment, Shop, TrialItem, TrialOrder, UserRole } from '../types';
import { extractMaxBudget, garmentMatchesSearch, normalizeSearchTokens } from './catalogSearch';
import {
  findAreaSmart,
  findGarmentSmart,
  inferSemanticCategory,
  stripConversationalFiller,
} from './intentAnalyzer';
import { getLocalizedSpokenReply, VoiceLang } from './voiceTranslations';

export interface ChatContextData {
  currentDashboard: UserRole;
  garments: Garment[];
  shops: Shop[];
  areas: string[];
  selectedGarmentForDetails: Garment | null;
  trialItems?: TrialItem[];
  activeOrder?: TrialOrder | null;
  currentShop?: Shop;
  lang: VoiceLang;
}

export interface ChatMatchResult {
  summary: string;
  spokenText: string;
  voiceClip: string;
  preferDynamicTts?: boolean;
  filterCategory?: string;
  filterQuery?: string;
  filterArea?: string;
  filterMaxPrice?: number;
}

const IMPERATIVE_ACTION_RE =
  /\b(open|close|band|show|dikhao|kholo|print|add|daalo|remove|nikalo|hatao|book|place|upload|publish|sort|filter|reset|clear|step\s*[1-4]|upi|cash|pos|dark|light|login|logout|switch)\b|देख|दिखा|खोल|प्रिंट|जोड़|बुक|দেখা|খোল|প্রিন্ট|যোগ|বুক|చూప|తెర|ప్రింట్|బుక్|காட்|திற|பிரிண்ட்|புக்|दाखव|उघड|बटाव|બતાવ|ખોલ|બુક|ತೋರಿ|ತೆರೆ|ಬುಕ್|കാണ|തുറ|ബുക്ക്/i;

const QUESTION_STYLE_RE =
  /^(?:can|could|would|do|does|did|is|are|will|what|which|where|when|how|why|tell|explain|suggest|recommend)\b|\?$/i;

interface RegionalDynamicTemplates {
  deliveryArea: (area: string, pin: string, sameDay: boolean) => string;
  deliveryGeneral: (areasSample: string) => string;
  emptyBag: string;
  bagSummary: (count: number, names: string, total: string) => string;
  noOrder: string;
  orderStatus: (id: string, status: string, count: number, rider: string, slot: string) => string;
  shopSummary: (shopName: string, lines: number, units: number, gross: string, net: string) => string;
  shopsDirectory: (count: number, shopList: string) => string;
  productDetails: (
    title: string,
    price: string,
    discountText: string,
    shop: string,
    area: string,
    fabric: string,
    sizes: string,
    rating: number
  ) => string;
  noMatchBudget: (maxPrice: string, title: string, price: string, shop: string) => string;
  noMatchAny: string;
  topPicks: (budgetPrefix: string, picksText: string) => string;
}

const REGIONAL_TEMPLATES: Partial<Record<VoiceLang, RegionalDynamicTemplates>> = {
  'hi-IN': {
    deliveryArea: (area, pin, sameDay) =>
      `जी हाँ! ${area}${pin} में ₹0 एडवांस होम ट्रायल के साथ ${sameDay ? 'उसी दिन (Same-Day) डिलीवरी' : '2 दिनों में डिलीवरी'} उपलब्ध है।`,
    deliveryGeneral: (areasSample) =>
      `डिलीवरी शुल्क ₹0 एडवांस है और 10 किमी के भीतर उसी दिन (Same-Day) व उससे दूर 2 दिन में होती है। मुख्य क्षेत्र: ${areasSample}।`,
    emptyBag: 'आपका ₹0 ट्रायल बैग अभी खाली है (0/10 कपड़े)। कोई भी साड़ी या कुर्ता बैग में जोड़ने के लिए बोलें!',
    bagSummary: (count, names, total) =>
      `आपके बैग में अभी ${count}/10 आउटफिट हैं: ${names}। एडवांस: ₹0 (सब रखने पर कुल ₹${total})।`,
    noOrder: 'अभी आपका कोई सक्रिय होम ट्रायल ऑर्डर नहीं है। बैग में कपड़े जोड़कर मुफ़्त होम ट्रायल बुक करें!',
    orderStatus: (id, status, count, rider, slot) =>
      `ऑर्डर #${id} की स्थिति “${status}” है (${count} कपड़े, राइडर: ${rider}, ${slot})।`,
    shopSummary: (shopName, _lines, units, gross, net) =>
      `${shopName} में कुल ${units} यूनिट बिकीं, ₹${gross} कुल बिक्री और ₹${net} आपका नेट पेआउट (92%) है।`,
    shopsDirectory: (count, shopList) =>
      `हमारे ${count} प्रमुख स्थानीय बुटीक हैं: ${shopList}। “चांदनी चौक की दुकानें” बोलकर देखें।`,
    productDetails: (title, price, discountText, shop, area, fabric, sizes, rating) =>
      `${title} की कीमत ₹${price}${discountText} है, ${shop} (${area}) से। फैब्रिक: ${fabric}। साइज: ${sizes}। रेटिंग: ${rating}★ (₹0 होम ट्रायल)।`,
    noMatchBudget: (maxPrice, title, price, shop) =>
      `₹${maxPrice} के अंदर कोई कपड़ा नहीं मिला। सबसे करीब विकल्प ${title} (₹${price}, ${shop}) है।`,
    noMatchAny: 'सटीक मिलान नहीं मिला, इसलिए सभी कपड़े दिखाए जा रहे हैं।',
    topPicks: (budgetPrefix, picksText) =>
      `${budgetPrefix ? `₹${budgetPrefix} के अंदर ` : ''}शीर्ष सुझाव: ${picksText}।`,
  },
  'bn-IN': {
    deliveryArea: (area, pin, sameDay) =>
      `হ্যাঁ! ${area}${pin} এলাকায় ₹0 অ্যাডভান্স হোম ট্রায়াল সহ ${sameDay ? 'একই দিনে (Same-Day) ডেলিভারি' : '২ দিনে ডেলিভারি'} পাওয়া যায়।`,
    deliveryGeneral: (areasSample) =>
      `ডেলিভারি ₹0 অ্যাডভান্স এবং ১০ কিমির মধ্যে একই দিনে ডেলিভারি হয়। প্রধান এলাকা: ${areasSample}।`,
    emptyBag: 'আপনার ₹0 ট্রায়াল ব্যাগ এখন খালি (0/10)। যেকোনো শাড়ি বা কুর্তা ব্যাগে যোগ করতে বলুন!',
    bagSummary: (count, names, total) =>
      `আপনার ব্যাগে এখন ${count}/10টি পোশাক আছে: ${names}। অ্যাডভান্স: ₹0 (সব নিলে মোট ₹${total})।`,
    noOrder: 'আপনার কোনো সক্রিয় হোম ট্রায়াল অর্ডার নেই। ব্যাগে পোশাক যোগ করে ফ্রি হোম ট্রায়াল বুক করুন!',
    orderStatus: (id, status, count, rider, slot) =>
      `অর্ডার #${id} এর অবস্থা “${status}” (${count}টি পোশাক, রাইডার: ${rider}, ${slot})।`,
    shopSummary: (shopName, _lines, units, gross, net) =>
      `${shopName}-এ মোট ${units}টি পোশাক বিক্রি হয়েছে, মোট আয় ₹${gross} এবং আপনার নেট পেআউট (92%) ₹${net}।`,
    shopsDirectory: (count, shopList) =>
      `আমাদের ${count}টি স্থানীয় বুটিক হলো: ${shopList}। “চাঁদনি চকের দোকান দেখাও” বলে দেখুন।`,
    productDetails: (title, price, discountText, shop, area, fabric, sizes, rating) =>
      `${title}-এর দাম ₹${price}${discountText}, ${shop} (${area}) থেকে। কাপড়: ${fabric}। সাইজ: ${sizes}। রেটিং: ${rating}★ (₹0 হোম ট্রায়াল)।`,
    noMatchBudget: (maxPrice, title, price, shop) =>
      `₹${maxPrice}-এর মধ্যে কিছু পাওয়া যায়নি। নিকটতম বিকল্প হলো ${title} (₹${price}, ${shop})।`,
    noMatchAny: 'নির্দিষ্ট মিল পাওয়া যায়নি, তাই সব পোশাক দেখানো হচ্ছে।',
    topPicks: (budgetPrefix, picksText) =>
      `${budgetPrefix ? `₹${budgetPrefix}-এর মধ্যে ` : ''}সেরা পরামর্শ: ${picksText}।`,
  },
  'te-IN': {
    deliveryArea: (area, pin, sameDay) =>
      `అవును! ${area}${pin} లో ₹0 అడ్వాన్స్ హోమ్ ట్రయల్‌తో ${sameDay ? 'అదే రోజు (Same-Day) డెలివరీ' : '2 రోజుల్లో డెలివరీ'} అందుబాటులో ఉంది.`,
    deliveryGeneral: (areasSample) =>
      `డెలివరీ ₹0 అడ్వాన్స్ మరియు 10 కి.మీ లోపు అదే రోజు జరుగుతుంది. ముఖ్య ప్రాంతాలు: ${areasSample}.`,
    emptyBag: 'మీ ₹0 ట్రయల్ బ్యాగ్ ఖాళీగా ఉంది (0/10). ఏదైనా చీర లేదా కుర్తాను బ్యాగ్‌లో చేర్చమని చెప్పండి!',
    bagSummary: (count, names, total) =>
      `మీ బ్యాగ్‌లో ${count}/10 దుస్తులు ఉన్నాయి: ${names}. అడ్వాన్స్: ₹0 (అన్నీ ఉంచితే మొత్తం ₹${total}).`,
    noOrder: 'ప్రస్తుతం మీకు యాక్టివ్ హోమ్ ట్రయల్ ఆర్డర్ లేదు. బ్యాగ్‌లో దుస్తులు చేర్చి ఫ్రీ ట్రయల్ బుక్ చేయండి!',
    orderStatus: (id, status, count, rider, slot) =>
      `ఆర్డర్ #${id} స్థితి “${status}” (${count} దుస్తులు, రైడర్: ${rider}, ${slot}).`,
    shopSummary: (shopName, _lines, units, gross, net) =>
      `${shopName} లో మొత్తం ${units} యూనిట్లు అమ్ముడయ్యాయి, మొత్తం అమ్మకం ₹${gross}, మీ నికర చెల్లింపు (92%) ₹${net}.`,
    shopsDirectory: (count, shopList) =>
      `మా ${count} స్థానిక బొటిక్‌లు: ${shopList}. “చాందినీ చౌక్ షాపులు చూపించు” అని అడగండి.`,
    productDetails: (title, price, discountText, shop, area, fabric, sizes, rating) =>
      `${title} ధర ₹${price}${discountText}, ${shop} (${area}) నుండి. వస్త్రం: ${fabric}. సైజులు: ${sizes}. రేటింగ్: ${rating}★ (₹0 హోమ్ ట్రయల్).`,
    noMatchBudget: (maxPrice, title, price, shop) =>
      `₹${maxPrice} లోపు దుస్తులు కనబడలేదు. దగ్గరి ఎంపిక ${title} (₹${price}, ${shop}).`,
    noMatchAny: 'సరైన సరిపోలిక కనబడలేదు, కాబట్టి అన్ని దుస్తులు చూపిస్తున్నాము.',
    topPicks: (budgetPrefix, picksText) =>
      `${budgetPrefix ? `₹${budgetPrefix} లోపు ` : ''}ఉత్తమ సూచనలు: ${picksText}.`,
  },
  'ta-IN': {
    deliveryArea: (area, pin, sameDay) =>
      `ஆம்! ${area}${pin} பகுதியில் ₹0 முன்பணம் இன்றி ${sameDay ? 'அதே நாளில் (Same-Day) டெலிவரி' : '2 நாட்களில் டெலிவரி'} கிடைக்கும்.`,
    deliveryGeneral: (areasSample) =>
      `₹0 முன்பணத்தில் 10 கி.மீ சுற்றளவில் அதே நாளில் டெலிவரி கிடைக்கும். முக்கிய பகுதிகள்: ${areasSample}.`,
    emptyBag: 'உங்கள் ₹0 டிரையல் பை காலியாக உள்ளது (0/10). ஏதேனும் புடவை அல்லது குர்தாவை பையில் சேர்க்கச் சொல்லுங்கள்!',
    bagSummary: (count, names, total) =>
      `உங்கள் பையில் ${count}/10 உடைகள் உள்ளன: ${names}. முன்பணம்: ₹0 (அனைத்தையும் வைத்தால் மொத்தம் ₹${total}).`,
    noOrder: 'தற்போது செயலில் உள்ள ஹோம் டிரையல் ஆர்டர் இல்லை. பையில் உடைகளைச் சேர்த்து இலவச டிரையல் புக் செய்யவும்!',
    orderStatus: (id, status, count, rider, slot) =>
      `ஆர்டர் #${id} நிலை “${status}” (${count} உடைகள், ரைடர்: ${rider}, ${slot}).`,
    shopSummary: (shopName, _lines, units, gross, net) =>
      `${shopName} கடையில் ${units} உடைகள் விற்றுள்ளன, மொத்த விற்பனை ₹${gross}, உங்கள் நிகர வருமானம் (92%) ₹${net}.`,
    shopsDirectory: (count, shopList) =>
      `எங்கள் ${count} பாரம்பரிய கடைகள்: ${shopList}. “சாந்தினி சௌக் கடைகளைக் காட்டு” என்று சொல்லுங்கள்.`,
    productDetails: (title, price, discountText, shop, area, fabric, sizes, rating) =>
      `${title} விலை ₹${price}${discountText}, ${shop} (${area}) கடையிலிருந்து. துணி: ${fabric}. அளவுகள்: ${sizes}. மதிப்பீடு: ${rating}★ (₹0 ஹோம் டிரையல்).`,
    noMatchBudget: (maxPrice, title, price, shop) =>
      `₹${maxPrice}-க்குள் உடைகள் கிடைக்கவில்லை. அருகிலுள்ள விருப்பம் ${title} (₹${price}, ${shop}).`,
    noMatchAny: 'நேரடிப் பொருத்தம் இல்லை, எனவே அனைத்து உடைகளும் காட்டப்படுகின்றன.',
    topPicks: (budgetPrefix, picksText) =>
      `${budgetPrefix ? `₹${budgetPrefix}-க்குள் ` : ''}சிறந்த பரிந்துரைகள்: ${picksText}.`,
  },
  'mr-IN': {
    deliveryArea: (area, pin, sameDay) =>
      `होय! ${area}${pin} येथे ₹0 अॅडव्हान्स होम ट्रायलसह ${sameDay ? 'त्याच दिवशी (Same-Day) डिलिव्हरी' : '२ दिवसांत डिलिव्हरी'} उपलब्ध आहे.`,
    deliveryGeneral: (areasSample) =>
      `डिलिव्हरी ₹0 अॅडव्हान्स आहे आणि १० किमी परिसरात त्याच दिवशी होते. प्रमुख भाग: ${areasSample}.`,
    emptyBag: 'तुमची ₹0 ट्रायल बॅग सध्या रिकामी आहे (0/10). कोणतीही साडी किंवा कुर्ता बॅगमध्ये टाकायला सांगा!',
    bagSummary: (count, names, total) =>
      `तुमच्या बॅगमध्ये सध्या ${count}/10 कपडे आहेत: ${names}. अॅडव्हान्स: ₹0 (सर्व घेतल्यास एकूण ₹${total}).`,
    noOrder: 'तुमची कोणतीही सक्रिय होम ट्रायल ऑर्डर नाही. बॅगमध्ये कपडे जोडून मोफत होम ट्रायल बुक करा!',
    orderStatus: (id, status, count, rider, slot) =>
      `ऑर्डर #${id} ची स्थिती “${status}” आहे (${count} कपडे, रायडर: ${rider}, ${slot}).`,
    shopSummary: (shopName, _lines, units, gross, net) =>
      `${shopName} मध्ये एकूण ${units} युनिट विकले गेले, एकूण विक्री ₹${gross} आणि तुमचे नेट पेआउट (92%) ₹${net} आहे.`,
    shopsDirectory: (count, shopList) =>
      `आमची ${count} प्रमुख बुटीक आहेत: ${shopList}. “चांदणी चौकची दुकाने दाखवा” असे बोला.`,
    productDetails: (title, price, discountText, shop, area, fabric, sizes, rating) =>
      `${title} ची किंमत ₹${price}${discountText} आहे, ${shop} (${area}) मधून. कापड: ${fabric}. साइज: ${sizes}. रेटिंग: ${rating}★ (₹0 होम ट्रायल).`,
    noMatchBudget: (maxPrice, title, price, shop) =>
      `₹${maxPrice} च्या आत काही सापडले नाही. सर्वात जवळचा पर्याय ${title} (₹${price}, ${shop}) आहे.`,
    noMatchAny: 'थेट जुळणारे कपडे सापडले नाहीत, म्हणून सर्व कपडे दाखवत आहोत.',
    topPicks: (budgetPrefix, picksText) =>
      `${budgetPrefix ? `₹${budgetPrefix} च्या आत ` : ''}उत्तम शिफारसी: ${picksText}.`,
  },
  'gu-IN': {
    deliveryArea: (area, pin, sameDay) =>
      `હા! ${area}${pin} માં ₹0 એડવાન્સ હોમ ટ્રાયલ સાથે ${sameDay ? 'તે જ દિવસે (Same-Day) ડિલિવરી' : '૨ દિવસમાં ડિલિવરી'} ઉપલબ્ધ છે.`,
    deliveryGeneral: (areasSample) =>
      `ડિલિવરી ₹0 એડવાન્સ છે અને ૧૦ કિમીની અંદર તે જ દિવસે થાય છે. મુખ્ય વિસ્તારો: ${areasSample}.`,
    emptyBag: 'તમારી ₹0 ટ્રાયલ બેગ હાલમાં ખાલી છે (0/10). કોઈ સાડી કે કુર્તા બેગમાં ઉમેરવા કહો!',
    bagSummary: (count, names, total) =>
      `તમારી બેગમાં અત્યારે ${count}/10 કપડાં છે: ${names}. એડવાન્સ: ₹0 (બધું રાખો તો કુલ ₹${total}).`,
    noOrder: 'તમારો કોઈ સક્રિય હોમ ટ્રાયલ ઓર્ડર નથી. બેગમાં કપડાં ઉમેરીને ફ્રી હોમ ટ્રાયલ બુક કરો!',
    orderStatus: (id, status, count, rider, slot) =>
      `ઓર્ડર #${id} ની સ્થિતિ “${status}” છે (${count} કપડાં, રાઇડર: ${rider}, ${slot}).`,
    shopSummary: (shopName, _lines, units, gross, net) =>
      `${shopName} માં કુલ ${units} યુનિટ વેચાયા, કુલ વેચાણ ₹${gross} અને તમારું નેટ પેઆઉટ (92%) ₹${net} છે.`,
    shopsDirectory: (count, shopList) =>
      `અમારી ${count} સ્થાનિક બુટિક: ${shopList}. “ચાંદની ચોકની દુકાનો બતાવો” બોલીને જુઓ.`,
    productDetails: (title, price, discountText, shop, area, fabric, sizes, rating) =>
      `${title} ની કિંમત ₹${price}${discountText} છે, ${shop} (${area}) માંથી. કાપડ: ${fabric}. સાઇઝ: ${sizes}. રેટિંગ: ${rating}★ (₹0 હોમ ટ્રાયલ).`,
    noMatchBudget: (maxPrice, title, price, shop) =>
      `₹${maxPrice} ની અંદર કોઈ વિકલ્પ મળ્યો નથી. નજીકનો વિકલ્પ ${title} (₹${price}, ${shop}) છે.`,
    noMatchAny: 'ચોક્કસ મેચ ન મળતાં બધા કપડાં બતાવવામાં આવ્યા છે.',
    topPicks: (budgetPrefix, picksText) =>
      `${budgetPrefix ? `₹${budgetPrefix} ની અંદર ` : ''}શ્રેષ્ઠ સૂચનો: ${picksText}.`,
  },
  'kn-IN': {
    deliveryArea: (area, pin, sameDay) =>
      `ಹೌದು! ${area}${pin} ನಲ್ಲಿ ₹0 ಅಡ್ವಾನ್ಸ್ ಹೋಮ್ ಟ್ರಯಲ್‌ನೊಂದಿಗೆ ${sameDay ? 'ಅದೇ ದಿನ (Same-Day) ಡೆಲಿವರಿ' : '2 ದಿನಗಳಲ್ಲಿ ಡೆಲಿವರಿ'} ಲಭ್ಯವಿದೆ.`,
    deliveryGeneral: (areasSample) =>
      `ಡೆಲಿವರಿ ₹0 ಅಡ್ವಾನ್ಸ್ ಆಗಿದ್ದು 10 ಕಿ.ಮೀ ಒಳಗೆ ಅದೇ ದಿನ ತಲುಪುತ್ತದೆ. ಪ್ರಮುಖ ಪ್ರದೇಶಗಳು: ${areasSample}.`,
    emptyBag: 'ನಿಮ್ಮ ₹0 ಟ್ರಯಲ್ ಬ್ಯಾಗ್ ಈಗ ಖಾಲಿಯಾಗಿದೆ (0/10). ಯಾವುದೇ ಸೀರೆ ಅಥವಾ ಕುರ್ತಾವನ್ನು ಬ್ಯಾಗ್‌ಗೆ ಸೇರಿಸಲು ಹೇಳಿ!',
    bagSummary: (count, names, total) =>
      `ನಿಮ್ಮ ಬ್ಯಾಗ್‌ನಲ್ಲಿ ${count}/10 ಉಡುಪುಗಳಿವೆ: ${names}. ಅಡ್ವಾನ್ಸ್: ₹0 (ಎಲ್ಲ ಇರಿಸಿಕೊಂಡರೆ ಒಟ್ಟು ₹${total}).`,
    noOrder: 'ಪ್ರಸ್ತುತ ಯಾವುದೇ ಸಕ್ರಿಯ ಹೋಮ್ ಟ್ರಯಲ್ ಆರ್ಡರ್ ಇಲ್ಲ. ಬ್ಯಾಗ್‌ಗೆ ಉಡುಪುಗಳನ್ನು ಸೇರಿಸಿ ಉಚಿತ ಟ್ರಯಲ್ ಬುಕ್ ಮಾಡಿ!',
    orderStatus: (id, status, count, rider, slot) =>
      `ಆರ್ಡರ್ #${id} ಸ್ಥಿತಿ “${status}” (${count} ಉಡುಪುಗಳು, ರೈಡರ್: ${rider}, ${slot}).`,
    shopSummary: (shopName, _lines, units, gross, net) =>
      `${shopName} ನಲ್ಲಿ ಒಟ್ಟು ${units} ಯೂನಿಟ್ ಮಾರಾಟವಾಗಿದೆ, ಒಟ್ಟು ಮಾರಾಟ ₹${gross}, ನಿಮ್ಮ ನಿವ್ವಳ ಪಾವತಿ (92%) ₹${net}.`,
    shopsDirectory: (count, shopList) =>
      `ನಮ್ಮ ${count} ಸ್ಥಳೀಯ ಬುಟಿಕ್‌ಗಳು: ${shopList}. “ಚಾಂದಿನಿ ಚೌಕ್ ಅಂಗಡಿಗಳನ್ನು ತೋರಿಸು” ಎಂದು ಕೇಳಿ.`,
    productDetails: (title, price, discountText, shop, area, fabric, sizes, rating) =>
      `${title} ಬೆಲೆ ₹${price}${discountText}, ${shop} (${area}) ನಿಂದ. ಬಟ್ಟೆ: ${fabric}. ಗಾತ್ರಗಳು: ${sizes}. ರೇಟಿಂಗ್: ${rating}★ (₹0 ಹೋಮ್ ಟ್ರಯಲ್).`,
    noMatchBudget: (maxPrice, title, price, shop) =>
      `₹${maxPrice} ಒಳಗೆ ಯಾವುದೂ ಸಿಗಲಿಲ್ಲ. ಹತ್ತಿರದ ಆಯ್ಕೆ ${title} (₹${price}, ${shop}).`,
    noMatchAny: 'ನಿಖರ ಹೊಂದಾಣಿಕೆ ಸಿಗದ ಕಾರಣ ಎಲ್ಲ ಉಡುಪುಗಳನ್ನು ತೋರಿಸಲಾಗಿದೆ.',
    topPicks: (budgetPrefix, picksText) =>
      `${budgetPrefix ? `₹${budgetPrefix} ಒಳಗೆ ` : ''}ಅತ್ಯುತ್ತಮ ಸಲಹೆಗಳು: ${picksText}.`,
  },
  'ml-IN': {
    deliveryArea: (area, pin, sameDay) =>
      `അതെ! ${area}${pin} പ്രദേശത്ത് ₹0 അഡ്വാൻസ് ഹോം ട്രയലോടെ ${sameDay ? 'അതേ ദിവസം (Same-Day) ഡെലിവറി' : '2 ദിവസത്തിനകം ഡെലിവറി'} ലഭ്യമാണ്.`,
    deliveryGeneral: (areasSample) =>
      `ഡെലിവറി ₹0 അഡ്വാൻസിൽ 10 കി.മീ പരിധിയിൽ അതേ ദിവസം ലഭിക്കും. പ്രധാന സ്ഥലങ്ങൾ: ${areasSample}.`,
    emptyBag: 'നിങ്ങളുടെ ₹0 ട്രയൽ ബാഗ് ഇപ്പോൾ കാലിയാണ് (0/10). ഏതെങ്കിലും സാരിയോ കുർത്തയോ ബാഗിൽ ചേർക്കാൻ പറയൂ!',
    bagSummary: (count, names, total) =>
      `നിങ്ങളുടെ ബാഗിൽ ${count}/10 വസ്ത്രങ്ങൾ ഉണ്ട്: ${names}. അഡ്വാൻസ്: ₹0 (എല്ലാം എടുത്താൽ ആകെ ₹${total}).`,
    noOrder: 'നിലവിൽ സജീവമായ ഹോം ട്രയൽ ഓർഡർ ഇല്ല. ബാഗിൽ വസ്ത്രങ്ങൾ ചേർത്ത് സൗജന്യ ട്രയൽ ബുക്ക് ചെയ്യൂ!',
    orderStatus: (id, status, count, rider, slot) =>
      `ഓർഡർ #${id} നില “${status}” ആണ് (${count} വസ്ത്രങ്ങൾ, റൈഡർ: ${rider}, ${slot}).`,
    shopSummary: (shopName, _lines, units, gross, net) =>
      `${shopName} കടയിൽ ആകെ ${units} യൂണിറ്റ് വിറ്റു, ആകെ വിൽപ്പന ₹${gross}, നിങ്ങളുടെ തുക (92%) ₹${net}.`,
    shopsDirectory: (count, shopList) =>
      `ഞങ്ങളുടെ ${count} പ്രാദേശിക ബൂട്ടിക്കുകൾ: ${shopList}. “ചാന്ദ്നി ചൗക്ക് കടകൾ കാണിക്കുക” എന്ന് പറയൂ.`,
    productDetails: (title, price, discountText, shop, area, fabric, sizes, rating) =>
      `${title} വില ₹${price}${discountText}, ${shop} (${area}) എന്നിവിടങ്ങളിൽ നിന്ന്. തുണി: ${fabric}. സൈസുകൾ: ${sizes}. റേറ്റിംഗ്: ${rating}★ (₹0 ഹോം ട്രയൽ).`,
    noMatchBudget: (maxPrice, title, price, shop) =>
      `₹${maxPrice}-ൽ താഴെ വസ്ത്രങ്ങൾ ഒന്നും കണ്ടെത്തിയില്ല. അടുത്ത ഓപ്ഷൻ ${title} (₹${price}, ${shop}) ആണ്.`,
    noMatchAny: 'കൃത്യമായ പൊരുത്തം ഇല്ലാത്തതിനാൽ എല്ലാ വസ്ത്രങ്ങളും കാണിക്കുന്നു.',
    topPicks: (budgetPrefix, picksText) =>
      `${budgetPrefix ? `₹${budgetPrefix}-ൽ താഴെ ` : ''}മികച്ച നിർദ്ദേശങ്ങൾ: ${picksText}.`,
  },
};

const STOP_SKIP = new Set([
  'tell', 'about', 'what', 'price', 'cost', 'much', 'does', 'fabric', 'material', 'size', 'sizes', 'color', 'colors',
  'give', 'details', 'info', 'from', 'which', 'shop', 'this', 'that', 'is', 'the', 'for', 'any', 'outfits',
  'recommend', 'suggest', 'best', 'good', 'have', 'here', 'made', 'come', 'worth',
]);

function pickBestGarmentMention(norm: string, romanNorm: string, garments: Garment[]): Garment | undefined {
  return findGarmentSmart(norm, romanNorm, garments, STOP_SKIP);
}

function localizedGreeting(lang: VoiceLang, role: UserRole, rawInput: string, shopName?: string): string {
  const lower = rawInput.trim().toLowerCase();
  if (lang === 'hinglish') {
    if (role === 'shopkeeper') {
      return `Hi! Main ${shopName || 'aapki dukaan'} ki sales aur catalog mein kaise madad kar sakti hoon?`;
    }
    if (role === 'delivery') {
      return 'Hi Saathi! Aaj ki delivery ya bill mein main aapki kaise madad karoon?';
    }
    return 'Hi! Main aapki kaise madad kar sakti hoon aaj?';
  }
  if (lang === 'hi-IN') {
    if (role === 'shopkeeper') {
      return `नमस्ते! ${shopName || 'आपकी दुकान'} के कैटलॉग या बिक्री में मैं आपकी क्या मदद कर सकती हूँ?`;
    }
    if (role === 'delivery') {
      return 'नमस्ते साथी! डिलीवरी या बिलिंग में मैं आपकी क्या मदद कर सकती हूँ?';
    }
    return 'नमस्ते! बताइए, आज मैं आपकी क्या मदद कर सकती हूँ?';
  }
  if (lang !== 'en-IN') {
    return getLocalizedSpokenReply(
      lang,
      'welcome',
      'Hello! How may I help you today?'
    );
  }

  let opener = 'Hello!';
  if (/\bhey+\b/.test(lower)) opener = 'Hey!';
  else if (/\bhi+\b/.test(lower)) opener = 'Hi!';
  else if (/\bgood morning\b/.test(lower)) opener = 'Good morning!';
  else if (/\bgood afternoon\b/.test(lower)) opener = 'Good afternoon!';
  else if (/\bgood evening\b/.test(lower)) opener = 'Good evening!';
  else if (/\bnamaste\b/.test(lower)) opener = 'Namaste!';
  else if (/\b(how are you|how r u|what'?s up)\b/.test(lower)) {
    opener = 'I’m doing well, thanks for asking!';
  }

  if (role === 'shopkeeper') {
    return `${opener} How may I help you with ${shopName || 'your boutique'} today?`;
  }
  if (role === 'delivery') {
    return `${opener} How may I help you on your delivery route today?`;
  }
  return `${opener} How may I help you today?`;
}

/**
 * Answers greetings, FAQs, outfit recommendations, pricing queries, bag/order status,
 * and shop metrics using live application state (100% public, offline-ready, zero hallucination).
 */
export function matchAiChatbotQuery(
  rawTranscript: string,
  norm: string,
  romanNorm: string,
  ctx: ChatContextData
): ChatMatchResult | null {
  const stripped = stripConversationalFiller(rawTranscript);
  const has = (re: RegExp) =>
    re.test(norm) || re.test(romanNorm) || re.test(stripped) || re.test(rawTranscript.toLowerCase());
  const effective = `${romanNorm} ${norm}`.trim();
  const isQuestionPhrasing = QUESTION_STYLE_RE.test(rawTranscript.trim());

  const regTpl = REGIONAL_TEMPLATES[ctx.lang];

  // 1. Conversational greetings (allow pure greetings cleanly, leave imperative mixes like "hello show sarees" to commands)
  const isPureGreeting =
    has(
      /\b(hello|helo|halo+|hallo+|hi+|hey+|yo|howdy|hola|good morning|good afternoon|good evening|namaste|namaskar|nomoshkar|vanakkam|sat sri akal|adaab|salaam|how are you|how r u|how'?s it going|what'?s up|kaise ho|kya haal)\b/i
    ) ||
    has(
      /(?:^|[\s,!.?।])(?:नमस्ते|नमस्कार|हेलो|हलो|हाय|হ্যালো|হাই|নমস্কার|నమస్కారం|హలో|హాయ్|వணக்கம்|ஹலோ|ஹாய்|हॅलो|નમસ્તે|નમસ્કાર|હેલો|હાય|ನಮಸ್ಕಾರ|ಹಲೋ|ಹಾಯ್|നമസ്കാരം|ഹലോ|ഹായ്)(?:$|[\s,!.?।])/i
    );

  if (isPureGreeting && !IMPERATIVE_ACTION_RE.test(stripped)) {
    const reply = localizedGreeting(ctx.lang, ctx.currentDashboard, rawTranscript, ctx.currentShop?.name);
    return {
      summary: reply,
      spokenText: reply,
      voiceClip: 'welcome',
      preferDynamicTts: ctx.lang === 'en-IN' || ctx.lang === 'hinglish',
    };
  }

  // 2. Thanks / Polite acknowledgements
  if (
    (has(/\b(thank you|thanks|thx|shukriya|dhanyawad|dhanyavaad|appreciate|awesome|great|nice|cool|ok got it|okay thanks|bye|goodbye)\b/i) ||
      has(/धन्यवाद|आभार|शुक्रिया|ধন্যবাদ|থ্যাংকস|ధన్యవాదాలు|థాంక్స్|நன்றி|आभारी|આભાર|થેંક્સ|ಧನ್ಯವಾದಗಳು|നന്ദി/)) &&
    !IMPERATIVE_ACTION_RE.test(stripped)
  ) {
    const reply =
      ctx.lang === 'en-IN'
        ? 'You’re welcome! Ask anytime for outfit recommendations, boutique details, or to manage your ₹0 home trial.'
        : getLocalizedSpokenReply(
            ctx.lang,
            'chat_thanks',
            'You’re welcome! Ask anytime for outfit recommendations, boutique details, or to manage your ₹0 home trial.'
          );
    return {
      summary: reply,
      spokenText: reply,
      voiceClip: 'welcome',
      preferDynamicTts: ctx.lang === 'en-IN' || ctx.lang === 'hinglish',
    };
  }

  // 3. Identity & Capabilities Q&A
  if (
    has(
      /\b(who are you|what are you|what is rivaat|about rivaat|tell me about yourself|what can you do|how can you help|tum kaun|aap kaun|rivaat kya hai)\b/i
    ) ||
    has(
      /तुम कौन|आप कौन|रिवात क्या है|তুমি কে|আপনি কে|রিভাত কী|রিভাত কি|మీరు ఎవరు|రివాట్ ఏమిటి|நீங்கள் யார்|ரிவாட் என்றால்|तुम्ही कोण|रिवात काय|તમે કોણ|રિવાત શું|ನೀವು ಯಾರು|ರಿವಾಟ್ ಏನು|നിങ്ങൾ ആരാണ്|റിവാട്ട് എന്താണ്/
    )
  ) {
    const reply =
      ctx.lang === 'hi-IN'
        ? `मैं रिवात की एआई असिस्टेंट हूँ। रिवात दिल्ली के ${ctx.shops.length} बुटीक से ₹0 एडवांस होम ट्रायल (10 तक आउटफिट घर मंगवाएँ, केवल पसंद आए कपड़ों का भुगतान करें) की सुविधा देता है।`
        : ctx.lang === 'hinglish'
        ? `Main Rivaat ki AI Assistant hoon. Rivaat ${ctx.shops.length} Delhi boutiques se ₹0 advance doorstep home trial (10 tak outfits mangwayein, pasand aane par hi pay karein) deta hai.`
        : ctx.lang !== 'en-IN'
        ? getLocalizedSpokenReply(
            ctx.lang,
            'chat_identity',
            `I’m Rivaat’s AI Assistant across ${ctx.shops.length} heritage boutiques.`
          )
        : `I’m Rivaat’s AI Assistant. Rivaat connects ${ctx.shops.length} heritage Delhi boutiques directly to homes for ₹0 advance doorstep trials (up to 10 outfits, pay at your door only for what you keep). Speak naturally or rephrase questions in English, Hinglish, Hindi, and 7 regional languages.`;
    return {
      summary: reply,
      spokenText: reply,
      voiceClip: 'welcome',
      preferDynamicTts: true,
    };
  }

  // 4. Platform Policy / Payment / Returns / FAQ Q&A (supports broad paraphrases)
  if (
    has(
      /\b(how does (?:this|it|rivaat|trial|home trial|try on|try-on|payment|billing|checkout) work|explain (?:how )?(?:this|rivaat|home trial|it) works?|how do i (?:try|order|book|return|pay)|is (?:home )?trial (?:free|paid)|can i (?:pay after|pay later|pay on delivery|pay with cash|use cash|use upi|return)|cash on delivery|cod available|what happens if (?:it |nothing )?(?:doesn'?t|does not) fit|if i don'?t like|how many (?:clothes|outfits|items|pieces) can i (?:try|pick|order)|return fee|advance|upfront|deposit|security deposit|pay at door|spot payment|kaise kaam|kitne kapde|paise kab|payment kaise)\b/i
    ) ||
    has(
      /कैसे काम|कितने कपड़े|पैसे कब|কিভাবে কাজ|হোম ট্রায়াল|কয়টি পোশাক|টাকা কখন|ఎలా పని|హోమ్ ట్రయల్|ఎన్ని బట్టలు|డబ్బు ఎప్పుడు|எப்படி வேலை|ஹோம் டிரையல்|எத்தனை உடைகள்|பணம் எப்போது|कसे काम|किती कपडे|पैसे कधी|કેવી રીતે કામ|હોમ ટ્રાયલ|કેટલા કપડાં|પૈસા ક્યારે|ಹೇಗೆ ಕೆಲಸ|ಹೋಮ್ ಟ್ರಯಲ್|ಎಷ್ಟು ಬಟ್ಟೆ|ಹಣ ಯಾವಾಗ|എങ്ങനെ പ്രവർത്തി|ഹോം ട്രയൽ|എത്ര വസ്ത്രങ്ങൾ|പണം എപ്പോൾ/
    )
  ) {
    const reply =
      ctx.lang === 'en-IN'
        ? 'How Rivaat works: 1) Pick up to 10 outfits across nearby heritage boutiques for ₹0 upfront (no advance or security deposit). 2) A Rivaat Saathi rider delivers your trial rack (Same-Day within 10 km, 2 Days beyond 10 km). 3) Try everything at home — pay at your door via UPI, card, or cash only for what you keep, with ₹0 return fees if you return anything.'
        : getLocalizedSpokenReply(
            ctx.lang,
            'chat_faq_trial',
            'How Rivaat works: pick up to 10 outfits with ₹0 upfront trial fee.'
          );
    return {
      summary: reply,
      spokenText: reply,
      voiceClip: 'explore_tab',
      preferDynamicTts: true,
    };
  }

  if (
    has(/\b(commission|platform fee|what cut|percentage|kitna percent|merchant payout|shopkeeper earn|seller get|store keep|kitna kamishan)\b/i) ||
    has(/कमीशन|कितना प्रतिशत|কমিশন|কত শতাংশ|కమిషన్|ఎంత శాతం|கமிஷன்|எத்தனை சதவீதம்|कमिशन|किती टक्के|કમિશન|કેટલા ટકા|ಕಮಿಷನ್|ಎಷ್ಟು ಶೇಕಡಾ|കമ്മീഷൻ|എത്ര ശതമാനം/)
  ) {
    const reply =
      ctx.lang === 'en-IN'
        ? 'Rivaat takes a flat 8% platform commission — partner local boutiques keep 92% direct payout on every outfit purchased during a doorstep trial.'
        : getLocalizedSpokenReply(
            ctx.lang,
            'chat_faq_commission',
            'Rivaat takes a flat 8% commission and boutiques keep 92% payout.'
          );
    return {
      summary: reply,
      spokenText: reply,
      voiceClip: 'shop_benefits',
      preferDynamicTts: true,
    };
  }

  const queriedArea = findAreaSmart(rawTranscript, norm, romanNorm, ctx.areas);
  const asksDeliveryPolicy =
    has(/\b(delivery time|how fast|when will|how long|same day|delivery charge|shipping fee|which areas|where do you deliver|do you deliver|can you deliver|service areas?|kitna time|kahan deliver|kab aayega)\b/i) ||
    has(/डिलीवरी कब|कहाँ डिलीवरी|কবে ডেলিভারি|কোথায় ডেলিভারি|ডেলিভারি চার্জ|డెలివరీ ఎప్పుడు|ఎక్కడ డెలివరీ|டெலிவரி எப்போது|எங்கே டெலிவரி|डिलिव्हरी कधी|कुठे डिलिव्हरी|ડિલિવરી ક્યારે|ક્યાં ડિલિવરી|ಡೆಲಿವರಿ ಯಾವಾಗ|ಎಲ್ಲಿ ಡೆಲಿವರಿ|ഡെലിവറി എപ്പോൾ|എവിടെ ഡെലിവറി/) ||
    (isQuestionPhrasing && has(/\b(deliver|delivery|pincode)\b/i));
  const isAreaSetImperative =
    !isQuestionPhrasing &&
    has(/\b(set area|change area|switch area|switch zone|i live|my pincode|my location|deliver to|deliver near)\b/i);
  if (asksDeliveryPolicy && !isAreaSetImperative) {
    if (queriedArea) {
      const pinInfo = AREA_PIN_MAP[queriedArea];
      const maxKm = pinInfo ? Math.max(...Object.values(pinInfo.distanceToShops)) : 8;
      const sameDay = maxKm <= 10;
      const pinText = pinInfo ? ` (${pinInfo.pin})` : '';
      const slaText = sameDay ? 'Same-Day delivery (all boutiques within 10 km)' : '2 Days delivery';
      const reply = regTpl
        ? regTpl.deliveryArea(queriedArea, pinText, sameDay)
        : ctx.lang !== 'en-IN'
        ? `${queriedArea}${pinText}: ${getLocalizedSpokenReply(ctx.lang, 'chat_faq_delivery', slaText)}`
        : `Yes! Rivaat delivers to ${queriedArea}${pinText} with ₹0 upfront trial fee — ${slaText}.`;
      return {
        summary: reply,
        spokenText: reply,
        voiceClip: 'area_updated',
        preferDynamicTts: true,
      };
    }
    const areasSample = ctx.areas.slice(0, 6).join(', ');
    const reply = regTpl
      ? regTpl.deliveryGeneral(areasSample)
      : ctx.lang !== 'en-IN'
      ? `${getLocalizedSpokenReply(ctx.lang, 'chat_faq_delivery', '')} (${areasSample})`
      : `Delivery is ₹0 upfront and Same-Day within 10 km (2 Days beyond 10 km). Active zones include ${areasSample}${ctx.areas.length > 6 ? `, and ${ctx.areas.length - 6} more Delhi-NCR hubs` : ''}.`;
    return {
      summary: reply,
      spokenText: reply,
      voiceClip: 'area_updated',
      preferDynamicTts: true,
    };
  }

  // 5. Live Bag / Cart / Order / Shopkeeper Status Q&A
  if (
    ctx.currentDashboard === 'customer' &&
    (has(/\b(what(?:'s| is| did i| have i)? (?:put |added |selected |kept )?(?:in )?(?:my )?(?:bag|cart|basket|tote)|how many (?:items|outfits|pieces) in (?:my )?(?:bag|cart|basket)|bag total|cart summary|total cost of my bag|what have i picked|bag mein kya|cart mein kya)\b/i) ||
      has(/बैग में क्या|ব্যাগে কী|কার্টে কী|బ్యాగ్‌లో ఏముంది|பையில் என்ன|बॅगमध्ये काय|બેગમાં શું|ಬ್ಯಾಗ್‌ನಲ್ಲಿ ಏನು|ബാഗിൽ എന്താണ്/))
  ) {
    const items = ctx.trialItems || [];
    if (items.length === 0) {
      const reply =
        regTpl?.emptyBag ??
        (ctx.lang !== 'en-IN'
          ? getLocalizedSpokenReply(ctx.lang, 'bag_empty', 'Your ₹0 trial bag is empty.')
          : 'Your ₹0 trial bag is currently empty (0/10 outfits). Say “Add Banarasi Katan Silk Saree to bag” or ask me to recommend something!');
      return { summary: reply, spokenText: reply, voiceClip: 'open_bag', preferDynamicTts: true };
    }
    const total = items.reduce((s, x) => s + x.price, 0);
    const totalFmt = total.toLocaleString('en-IN');
    const names = items.slice(0, 3).map((x) => `${x.title} (₹${x.price.toLocaleString('en-IN')})`).join(', ');
    const reply = regTpl
      ? regTpl.bagSummary(items.length, names, totalFmt)
      : ctx.lang !== 'en-IN'
      ? `${getLocalizedSpokenReply(ctx.lang, 'open_bag', '')} (${items.length}/10 · ₹${totalFmt}: ${names})`
      : `You have ${items.length}/10 outfit${items.length > 1 ? 's' : ''} in your trial bag: ${names}${items.length > 3 ? `, plus ${items.length - 3} more` : ''}. Advance required: ₹0 (₹${totalFmt} only if all are kept).`;
    return { summary: reply, spokenText: reply, voiceClip: 'open_bag', preferDynamicTts: true };
  }

  if (
    ctx.currentDashboard === 'customer' &&
    (has(/\b(order status|track(?:ing)?|where is my (?:order|rider|delivery|clothes)|did (?:the )?rider leave|when (?:is|will) my (?:order|trial) (?:arrive|come)|active order|mera order kahan|order kahan hai)\b/i) ||
      has(/ऑर्डर कहाँ|অর্ডার কোথায়|রাইডার কোথায়|ఆర్డర్ ఎక్కడ|రైడర్ ఎక్కడ|ஆர்டர் எங்கே|ரைடர் எங்கே|ऑर्डर कुठे|ઓર્ડર ક્યાં|ಆರ್ಡರ್ ಎಲ್ಲಿದೆ|ഓർഡർ എവിടെ/))
  ) {
    const ord = ctx.activeOrder;
    if (!ord) {
      const reply =
        regTpl?.noOrder ??
        (ctx.lang !== 'en-IN'
          ? getLocalizedSpokenReply(ctx.lang, 'open_trial_room', 'No active doorstep trial order right now.')
          : 'You do not have an active doorstep trial order right now. Add outfits to your bag and book a free home trial anytime!');
      return { summary: reply, spokenText: reply, voiceClip: 'open_trial_room', preferDynamicTts: true };
    }
    const statusLabel = ord.status.replace(/_/g, ' ');
    const reply = regTpl
      ? regTpl.orderStatus(ord.id, statusLabel, ord.items.length, ord.riderName || 'Rivaat Saathi', ord.slot)
      : ctx.lang !== 'en-IN'
      ? `${getLocalizedSpokenReply(ctx.lang, 'open_trial_room', '')} (#${ord.id}: ${statusLabel})`
      : `Order #${ord.id} currently has status “${statusLabel}” with ${ord.items.length} trial outfit${ord.items.length > 1 ? 's' : ''} assigned to ${ord.riderName || 'Rivaat Saathi'} (${ord.slot}).`;
    return { summary: reply, spokenText: reply, voiceClip: 'open_trial_room', preferDynamicTts: true };
  }

  if (
    ctx.currentDashboard === 'shopkeeper' &&
    (has(/\b(how much (?:earned|did i earn|did my shop earn|money did i make|profit|sales|revenue|payout)|my payout|shop summary|how many sold|units sold|kitni kamai|kitna bika)\b/i) ||
      has(/कितनी कमाई|कितना बिका|কত আয়|কত বিক্রি|ఎంత సంపాదన|ఎంత అమ్మకం|எவ்வளவு வருமானம்|எவ்வளவு விற்பனை|किती कमाई|किती विक्री|કેટલી કમાણી|કેટલું વેચાણ|ಎಷ್ಟು ಗಳಿಕೆ|ಎಷ್ಟು ಮಾರಾಟ|എത്ര വരുമാനം|എത്ര വിൽപ്പന/))
  ) {
    const shopGarments = ctx.garments;
    const totalUnits = shopGarments.reduce((s, g) => s + (g.unitsSold || 0), 0);
    const gross = shopGarments.reduce((s, g) => s + (g.totalSalesGenerated || 0), 0);
    const net92 = Math.round(gross * 0.92);
    const grossFmt = gross.toLocaleString('en-IN');
    const netFmt = net92.toLocaleString('en-IN');
    const reply = regTpl
      ? regTpl.shopSummary(ctx.currentShop?.name || 'Rivaat Boutique', shopGarments.length, totalUnits, grossFmt, netFmt)
      : ctx.lang !== 'en-IN'
      ? `${getLocalizedSpokenReply(ctx.lang, 'shop_sales', '')} (${totalUnits} · ₹${grossFmt})`
      : `${ctx.currentShop?.name || 'Your boutique'} has ${shopGarments.length} catalog lines, ${totalUnits} total units sold, ₹${grossFmt} gross revenue, and ₹${netFmt} net payout (92%).`;
    return { summary: reply, spokenText: reply, voiceClip: 'shop_sales', preferDynamicTts: true };
  }

  // 6. Boutique / Store Directory Q&A
  if (
    has(
      /\b(which (?:shops|stores|boutiques)|what (?:shops|stores|boutiques)|how many (?:shops|stores|boutiques)|who are (?:your |the )?(?:shops|stores|boutiques|designers|partners)|list (?:all )?(?:shops|stores|boutiques)|tell me about (?:the )?(?:shops|boutiques)|kaun si dukaan)\b/i
    ) ||
    has(/कौन सी दुकान|কয়টি দোকান|কোন দোকান|ఏ షాపులు|ఎన్ని షాపులు|எந்த கடைகள்|எத்தனை கடைகள்|कोणती दुकाने|કઈ દુકાનો|ಯಾವ ಅಂಗಡಿಗಳು|ഏത് കടകൾ/)
  ) {
    const shopList = ctx.shops.map((s) => `${s.name} (${s.marketArea.split(',')[0]})`).join(' · ');
    const reply = regTpl
      ? regTpl.shopsDirectory(ctx.shops.length, shopList)
      : ctx.lang !== 'en-IN'
      ? `${getLocalizedSpokenReply(ctx.lang, 'dukaans_tab', '')} (${ctx.shops.length}: ${shopList})`
      : `We partner with ${ctx.shops.length} heritage ateliers: ${shopList}. Say “Show stores in Chandni Chowk” or open any boutique tab to browse their pieces.`;
    return { summary: reply, spokenText: reply, voiceClip: 'dukaans_tab', preferDynamicTts: true };
  }

  // 7. Specific Garment Details Q&A ("how much will Banarasi cost?", "what material is ...", "sizes for ...")
  const isProductQuestion =
    has(
      /\b(tell me about|what(?:'s| is) the (?:price|rate|cost|material|fabric)|how much (?:is|does|will|for)|what (?:fabric|material|weave|cloth)|what sizes?|does it come in|which color|details (?:of|for|about)|info (?:on|about))\b/i
    ) ||
    has(/दाम क्या|कीमत कितनी|কত দাম|দাম কত|ধర ఎంత|விலை என்ன|किंमत किती|કિંમત કેટલી|ಬೆಲೆ ಎಷ್ಟು|വില എത്ര/);
  const specificGarment =
    ctx.selectedGarmentForDetails && has(/\b(this|it|selected|current|price|size|fabric|material|detail)\b/i) && isProductQuestion
      ? ctx.selectedGarmentForDetails
      : isProductQuestion
      ? pickBestGarmentMention(norm, romanNorm, ctx.garments)
      : undefined;

  if (specificGarment && isProductQuestion) {
    const discountPct =
      specificGarment.originalPrice > specificGarment.price
        ? Math.round(((specificGarment.originalPrice - specificGarment.price) / specificGarment.originalPrice) * 100)
        : 0;
    const priceFmt = specificGarment.price.toLocaleString('en-IN');
    const mrpFmt = specificGarment.originalPrice.toLocaleString('en-IN');
    const discountText = discountPct > 0 ? ` (${discountPct}% off MRP ₹${mrpFmt})` : '';
    const fabricFull = `${specificGarment.fabric}${
      specificGarment.fabricDetails?.weave &&
      !specificGarment.fabricDetails.weave.toLowerCase().includes(specificGarment.fabric.toLowerCase())
        ? ` (${specificGarment.fabricDetails.weave})`
        : ''
    }`;
    const sizesStr = specificGarment.sizes.join(', ');
    const reply = regTpl
      ? regTpl.productDetails(
          specificGarment.title,
          priceFmt,
          discountText,
          specificGarment.shopName,
          specificGarment.shopArea,
          fabricFull,
          sizesStr,
          specificGarment.rating
        )
      : `${specificGarment.title} is ₹${priceFmt}${discountText}, from ${specificGarment.shopName} (${specificGarment.shopArea}). Fabric: ${fabricFull}. Sizes: ${sizesStr}. Rating: ${specificGarment.rating}★ (₹0 home trial).`;
    return {
      summary: reply,
      spokenText: reply,
      voiceClip: 'inspect_garment',
      preferDynamicTts: true,
    };
  }

  // 8. Intelligent Outfit Advice & Recommendations (Customer mode — filters UI + replies with real options)
  const isRecommendationAsk =
    has(
      /\b(recommend|suggest|what should i wear|what to wear|anything (?:good|nice|for)|got any|wedding outfit|bridal|haldi|mehendi|sangeet|reception|diwali|festive wear|party wear|office wear|gift idea|best outfit|best saree|best kurta|cheap outfit|budget outfit|cheapest|most affordable|do you (?:have|carry|sell)|what .* do you have|which .* do you have|what can i buy|kya lena|konsa|kaun sa|kaunsi|suggest karo|batao kya)\b/i
    ) ||
    has(/सजेस्ट|सुझाव|अच्छी साड़ी|সুপারিশ|সাজেস্ট|ভালো শাড়ি|సూచించు|మంచి చీర|பரிந்துரை|நல்ல புடவை|सुचवा|चांगली साडी|સૂચવો|સારી સાડી|ಶಿಫಾರಸು|ಒಳ್ಳೆಯ ಸೀರೆ|നിർദ്ദേശിക്കുക|നല്ല സാരി/) ||
    (isQuestionPhrasing && Boolean(inferSemanticCategory(effective)) && !has(/\b(bag|cart|open|add|remove)\b/i));

  if (ctx.currentDashboard === 'customer' && isRecommendationAsk) {
    const maxPrice = extractMaxBudget(rawTranscript, romanNorm);
    const category = inferSemanticCategory(effective);

    const filterTokens = normalizeSearchTokens(effective).filter(
      (t) =>
        ![
          'recommend', 'suggest', 'best', 'what', 'should', 'wear', 'outfit', 'outfits', 'wedding', 'bridal',
          'festive', 'festival', 'party', 'office', 'gift', 'idea', 'cheap', 'cheapest', 'affordable', 'budget',
          'have', 'carry', 'sell', 'buy', 'can', 'under', 'below', 'less', 'than', 'within', 'rupees', 'rs',
          'for', 'me', 'good', 'nice', 'some', 'any', 'find', 'please', 'diwali', 'haldi', 'mehendi', 'sangeet',
          'reception',
        ].includes(t) && !/^\d+$/.test(t)
    );

    let candidates = [...ctx.garments];
    if (category) {
      candidates = candidates.filter((g) => g.category === category);
    }
    if (maxPrice) {
      candidates = candidates.filter((g) => g.price <= maxPrice);
    }
    if (filterTokens.length > 0) {
      const textMatched = candidates.filter((g) => garmentMatchesSearch(g, filterTokens.join(' ')));
      if (textMatched.length > 0) candidates = textMatched;
    }

    if (has(/\b(cheapest|most affordable|lowest price|budget|cheap|sasta)\b/i)) {
      candidates.sort((a, b) => a.price - b.price || (b.rating || 0) - (a.rating || 0));
    } else {
      candidates.sort((a, b) => (b.rating || 0) - (a.rating || 0) || a.price - b.price);
    }
    const top = candidates.slice(0, 3);

    if (top.length === 0) {
      const lowest = [...ctx.garments].sort((a, b) => a.price - b.price)[0];
      const maxFmt = maxPrice ? maxPrice.toLocaleString('en-IN') : '';
      const lowFmt = lowest.price.toLocaleString('en-IN');
      const reply = regTpl
        ? maxPrice
          ? regTpl.noMatchBudget(maxFmt, lowest.title, lowFmt, lowest.shopName)
          : regTpl.noMatchAny
        : maxPrice
        ? `No pieces match under ₹${maxFmt}. Our closest option is ${lowest.title} at ₹${lowFmt} from ${lowest.shopName}.`
        : 'Could not find an exact match, so I kept all outfits visible for browsing.';
      return { summary: reply, spokenText: reply, voiceClip: 'search_results', preferDynamicTts: true };
    }

    const picksText = top
      .map((g, i) => `${i + 1}) ${g.title} — ₹${g.price.toLocaleString('en-IN')} (${g.shopName}, ${g.rating}★)`)
      .join(' · ');
    const maxFmt = maxPrice ? maxPrice.toLocaleString('en-IN') : '';
    const budgetSuffix = maxPrice ? ` under ₹${maxFmt}` : '';
    const reply = regTpl
      ? regTpl.topPicks(maxFmt, picksText)
      : `Top recommendations${budgetSuffix}: ${picksText}. Say “Inspect ${top[0].title.split(' ').slice(0, 2).join(' ')}” or “Add ${top[0].title.split(' ').slice(0, 2).join(' ')} to bag”.`;

    return {
      summary: reply,
      spokenText: reply,
      voiceClip: maxPrice ? 'budget_filtered' : 'search_results',
      preferDynamicTts: true,
      filterCategory: category,
      filterMaxPrice: maxPrice,
    };
  }

  return null;
}
