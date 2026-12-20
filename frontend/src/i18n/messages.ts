/**
 * Interface text in English, Tamil and Hindi for the main passenger screens.
 * The Tamil and Hindi wording is a first draft: it must be reviewed by fluent speakers, and railway terms
 * checked against official usage, before it is relied on. Screens not listed here are still English.
 */
export type Lang = 'en' | 'ta' | 'hi'

const en = {
  'nav.home': 'Home', 'nav.book': 'Book tickets', 'nav.track': 'Track a train', 'nav.fastpass': 'FastPass', 'nav.journeys': 'My journeys',
  'nav.help': 'Passenger assistance', 'nav.admin': 'Admin', 'nav.accessibility': 'Accessibility', 'nav.voice': 'Voice assistant',
  'nav.signin': 'Sign in', 'nav.createAccount': 'Create account', 'nav.signout': 'Sign out', 'nav.skip': 'Skip to main content',
  'dock.home': 'Home', 'dock.trains': 'Trains', 'dock.track': 'Track', 'dock.signin': 'Sign in', 'dock.journeys': 'My journeys',
  'footer.tagline': 'One Journey. Infinite Possibilities.',
  'home.title1': 'Your Journey.', 'home.title2': 'Infinite Possibilities.',
  'home.lead': 'Discover, book and manage your railway journeys with a smarter, safer and more accessible travel experience.',
  'home.popular': 'Popular journeys', 'home.find': 'Find your train', 'home.waysTitle': 'Three simple ways to travel',
  'ticket.reserved': 'Reserved tickets', 'ticket.unreserved': 'Unreserved tickets', 'ticket.platform': 'Platform tickets',
  'ticket.reservedText': 'Compare classes, choose berth preferences and review a clear fare breakdown before you pay.',
  'ticket.unreservedText': 'Pick your stations and number of passengers to receive a digital pass with a QR code and plain-text details.',
  'ticket.platformText': 'Choose your station and number of visitors for a quick digital entry pass.',
  'ticket.reservedAction': 'Search trains', 'ticket.unreservedAction': 'Buy unreserved ticket', 'ticket.platformAction': 'Buy platform ticket',
  'search.from': 'From', 'search.to': 'To', 'search.date': 'Journey date', 'search.other': 'Or pick another date',
  'search.swap': 'Swap from and to stations', 'search.button': 'Search trains', 'search.hint': 'Type a station name or code',
  'results.journeyTime': 'Journey time', 'results.classes': 'Classes and estimated fares', 'results.book': 'Book', 'results.estimated': 'estimated',
  'results.view': 'View route and timetable',
  'status.DRAFT': 'Draft', 'status.PENDING': 'Pending', 'status.PAYMENT_PENDING': 'Awaiting payment', 'status.CONFIRMED': 'Confirmed',
  'status.WAITLISTED': 'Waitlisted', 'status.FAILED': 'Failed', 'status.CANCELLED': 'Cancelled', 'status.REFUND_PENDING': 'Refund pending', 'status.REFUNDED': 'Refunded',
  'a11y.title': 'Accessibility settings', 'a11y.lead': 'Changes apply straight away and are saved for next time.', 'a11y.display': 'Display settings',
  'a11y.largeText': 'Larger text', 'a11y.largeTextHelp': 'Makes all text on every page bigger.',
  'a11y.highContrast': 'High contrast', 'a11y.highContrastHelp': 'Stronger text and borders for easier reading.',
  'a11y.reducedMotion': 'Reduce motion', 'a11y.reducedMotionHelp': 'Turns off movement and animated transitions.',
  'a11y.lightTheme': 'Light appearance', 'a11y.lightThemeHelp': 'Switches from the dark look to a light one.',
  'a11y.language': 'Language', 'a11y.speech': 'Speech', 'a11y.readAloud': 'Read announcements aloud',
  'a11y.readAloudHelp': 'Spoken by your device. Changes in your booking and payment are read out.', 'a11y.speechRate': 'Speaking speed', 'a11y.close': 'Close',
  'ticket.title': 'Your ticket', 'ticket.number': 'Ticket number', 'ticket.reference': 'Booking reference', 'ticket.validUntil': 'Valid until',
  'ticket.showAtStation': 'Show this at the station', 'ticket.readAloud': 'Read ticket aloud', 'ticket.stopReading': 'Stop reading',
  'offline.banner': "You're offline. Your saved journey details are still available.",
  'offline.needs': 'Booking, payment and live tracking need a connection.',
  'offline.cached': 'Some information shown was saved on {time}. It may be out of date.',
  'offline.back': "You're back online. Updating your information.",
  'voice.title': 'Voice assistant', 'voice.lead': 'Say or type what you would like to do. I will show you what I understood and wait for you to confirm.',
} as const

export type MessageKey = keyof typeof en
type Dict = Record<MessageKey, string>

const ta: Dict = {
  'nav.home': 'முகப்பு', 'nav.book': 'பயணச்சீட்டு முன்பதிவு', 'nav.track': 'ரயிலைக் கண்காணிக்க', 'nav.fastpass': 'ஃபாஸ்ட்பாஸ்', 'nav.journeys': 'என் பயணங்கள்',
  'nav.help': 'பயணிகள் உதவி', 'nav.admin': 'நிர்வாகம்', 'nav.accessibility': 'அணுகல் வசதிகள்', 'nav.voice': 'குரல் உதவி',
  'nav.signin': 'உள்நுழை', 'nav.createAccount': 'கணக்கை உருவாக்கு', 'nav.signout': 'வெளியேறு', 'nav.skip': 'முதன்மை உள்ளடக்கத்திற்குச் செல்',
  'dock.home': 'முகப்பு', 'dock.trains': 'ரயில்கள்', 'dock.track': 'கண்காணி', 'dock.signin': 'உள்நுழை', 'dock.journeys': 'என் பயணங்கள்',
  'footer.tagline': 'ஒரே பயணம். எல்லையற்ற வாய்ப்புகள்.',
  'home.title1': 'உங்கள் பயணம்.', 'home.title2': 'எல்லையற்ற வாய்ப்புகள்.',
  'home.lead': 'ரயில் பயணங்களை எளிதாகவும் பாதுகாப்பாகவும், அனைவரும் பயன்படுத்தும் வகையிலும் தேடுங்கள், முன்பதிவு செய்யுங்கள், நிர்வகியுங்கள்.',
  'home.popular': 'பிரபலமான பயணங்கள்', 'home.find': 'உங்கள் ரயிலைக் கண்டறியுங்கள்', 'home.waysTitle': 'பயணம் செய்ய மூன்று எளிய வழிகள்',
  'ticket.reserved': 'முன்பதிவு பயணச்சீட்டுகள்', 'ticket.unreserved': 'முன்பதிவு இல்லாத பயணச்சீட்டுகள்', 'ticket.platform': 'நடைமேடை பயணச்சீட்டுகள்',
  'ticket.reservedText': 'வகுப்புகளை ஒப்பிடுங்கள், படுக்கை விருப்பத்தைத் தேர்ந்தெடுங்கள், கட்டணம் செலுத்தும் முன் தெளிவான கட்டண விவரத்தைப் பாருங்கள்.',
  'ticket.unreservedText': 'நிலையங்களையும் பயணிகளின் எண்ணிக்கையையும் தேர்ந்தெடுத்து, கியூஆர் குறியீடும் எளிய எழுத்து விவரங்களும் கொண்ட மின்னணுச் சீட்டைப் பெறுங்கள்.',
  'ticket.platformText': 'நிலையத்தையும் பார்வையாளர்களின் எண்ணிக்கையையும் தேர்ந்தெடுத்து, விரைவான மின்னணு நுழைவுச் சீட்டைப் பெறுங்கள்.',
  'ticket.reservedAction': 'ரயில்களைத் தேடு', 'ticket.unreservedAction': 'முன்பதிவு இல்லாத பயணச்சீட்டு வாங்கு', 'ticket.platformAction': 'நடைமேடை பயணச்சீட்டு வாங்கு',
  'search.from': 'புறப்படும் நிலையம்', 'search.to': 'சேருமிடம்', 'search.date': 'பயண தேதி', 'search.other': 'அல்லது வேறு தேதியைத் தேர்ந்தெடுக்கவும்',
  'search.swap': 'புறப்படும் நிலையத்தையும் சேருமிடத்தையும் மாற்று', 'search.button': 'ரயில்களைத் தேடு', 'search.hint': 'நிலையத்தின் பெயர் அல்லது குறியீட்டை உள்ளிடவும்',
  'results.journeyTime': 'பயண நேரம்', 'results.classes': 'வகுப்புகளும் உத்தேசக் கட்டணமும்', 'results.book': 'முன்பதிவு', 'results.estimated': 'உத்தேசம்',
  'results.view': 'வழித்தடமும் நேரப்பட்டியலும் பார்க்க',
  'status.DRAFT': 'வரைவு', 'status.PENDING': 'நிலுவையில்', 'status.PAYMENT_PENDING': 'கட்டணத்திற்காகக் காத்திருக்கிறது', 'status.CONFIRMED': 'உறுதியானது',
  'status.WAITLISTED': 'காத்திருப்புப் பட்டியல்', 'status.FAILED': 'தோல்வி', 'status.CANCELLED': 'ரத்து செய்யப்பட்டது', 'status.REFUND_PENDING': 'பணத் திருப்பம் நிலுவையில்', 'status.REFUNDED': 'பணம் திருப்பி வழங்கப்பட்டது',
  'a11y.title': 'அணுகல் அமைப்புகள்', 'a11y.lead': 'மாற்றங்கள் உடனே செயல்படும்; அடுத்த முறைக்காகச் சேமிக்கப்படும்.', 'a11y.display': 'காட்சி அமைப்புகள்',
  'a11y.largeText': 'பெரிய எழுத்து', 'a11y.largeTextHelp': 'எல்லாப் பக்கங்களிலும் எழுத்துகளைப் பெரிதாக்கும்.',
  'a11y.highContrast': 'அதிக வேறுபாடு', 'a11y.highContrastHelp': 'எளிதாக வாசிக்க எழுத்தையும் கோடுகளையும் தெளிவாக்கும்.',
  'a11y.reducedMotion': 'அசைவைக் குறை', 'a11y.reducedMotionHelp': 'அசைவையும் அனிமேஷன்களையும் நிறுத்தும்.',
  'a11y.lightTheme': 'வெளிர் தோற்றம்', 'a11y.lightThemeHelp': 'இருண்ட தோற்றத்திலிருந்து வெளிர் தோற்றத்திற்கு மாற்றும்.',
  'a11y.language': 'மொழி', 'a11y.speech': 'பேச்சு', 'a11y.readAloud': 'அறிவிப்புகளை உரக்கப் படி',
  'a11y.readAloudHelp': 'உங்கள் சாதனம் பேசும். முன்பதிவு, கட்டண மாற்றங்கள் படிக்கப்படும்.', 'a11y.speechRate': 'பேசும் வேகம்', 'a11y.close': 'மூடு',
  'ticket.title': 'உங்கள் பயணச்சீட்டு', 'ticket.number': 'பயணச்சீட்டு எண்', 'ticket.reference': 'முன்பதிவு குறிப்பு எண்', 'ticket.validUntil': 'செல்லுபடியாகும் நேரம்',
  'ticket.showAtStation': 'நிலையத்தில் இதைக் காட்டுங்கள்', 'ticket.readAloud': 'பயணச்சீட்டை உரக்கப் படி', 'ticket.stopReading': 'படிப்பதை நிறுத்து',
  'offline.banner': 'நீங்கள் இணையம் இல்லாமல் இருக்கிறீர்கள். சேமிக்கப்பட்ட பயண விவரங்கள் இன்னும் கிடைக்கும்.',
  'offline.needs': 'முன்பதிவு, கட்டணம், நேரடிக் கண்காணிப்புக்கு இணைப்பு தேவை.',
  'offline.cached': 'காட்டப்படும் சில தகவல்கள் {time} அன்று சேமிக்கப்பட்டவை; அவை பழையதாக இருக்கலாம்.',
  'offline.back': 'மீண்டும் இணைப்பு கிடைத்தது. தகவல்கள் புதுப்பிக்கப்படுகின்றன.',
  'voice.title': 'குரல் உதவி', 'voice.lead': 'நீங்கள் செய்ய விரும்புவதைச் சொல்லுங்கள் அல்லது தட்டச்சு செய்யுங்கள். நான் புரிந்துகொண்டதைக் காட்டி, உங்கள் உறுதிக்காகக் காத்திருப்பேன்.',
}

const hi: Dict = {
  'nav.home': 'होम', 'nav.book': 'टिकट बुक करें', 'nav.track': 'ट्रेन ट्रैक करें', 'nav.fastpass': 'फ़ास्टपास', 'nav.journeys': 'मेरी यात्राएँ',
  'nav.help': 'यात्री सहायता', 'nav.admin': 'प्रशासन', 'nav.accessibility': 'सुलभता', 'nav.voice': 'आवाज़ सहायक',
  'nav.signin': 'साइन इन', 'nav.createAccount': 'खाता बनाएँ', 'nav.signout': 'साइन आउट', 'nav.skip': 'मुख्य सामग्री पर जाएँ',
  'dock.home': 'होम', 'dock.trains': 'ट्रेनें', 'dock.track': 'ट्रैक', 'dock.signin': 'साइन इन', 'dock.journeys': 'मेरी यात्राएँ',
  'footer.tagline': 'एक यात्रा। अनंत संभावनाएँ।',
  'home.title1': 'आपकी यात्रा।', 'home.title2': 'अनंत संभावनाएँ।',
  'home.lead': 'रेल यात्राओं को खोजें, बुक करें और प्रबंधित करें, एक आसान, सुरक्षित और सबके लिए सुलभ अनुभव के साथ।',
  'home.popular': 'लोकप्रिय यात्राएँ', 'home.find': 'अपनी ट्रेन खोजें', 'home.waysTitle': 'यात्रा के तीन आसान तरीके',
  'ticket.reserved': 'आरक्षित टिकट', 'ticket.unreserved': 'अनारक्षित टिकट', 'ticket.platform': 'प्लेटफ़ॉर्म टिकट',
  'ticket.reservedText': 'श्रेणियों की तुलना करें, बर्थ की पसंद चुनें और भुगतान से पहले किराए का साफ़ ब्योरा देखें।',
  'ticket.unreservedText': 'स्टेशन और यात्रियों की संख्या चुनें और क्यूआर कोड व सादे शब्दों में जानकारी वाला डिजिटल टिकट पाएँ।',
  'ticket.platformText': 'स्टेशन और आगंतुकों की संख्या चुनें और जल्दी से डिजिटल प्रवेश टिकट पाएँ।',
  'ticket.reservedAction': 'ट्रेनें खोजें', 'ticket.unreservedAction': 'अनारक्षित टिकट खरीदें', 'ticket.platformAction': 'प्लेटफ़ॉर्म टिकट खरीदें',
  'search.from': 'प्रस्थान स्टेशन', 'search.to': 'गंतव्य स्टेशन', 'search.date': 'यात्रा की तारीख़', 'search.other': 'या कोई और तारीख़ चुनें',
  'search.swap': 'प्रस्थान और गंतव्य स्टेशन बदलें', 'search.button': 'ट्रेनें खोजें', 'search.hint': 'स्टेशन का नाम या कोड लिखें',
  'results.journeyTime': 'यात्रा का समय', 'results.classes': 'श्रेणियाँ और अनुमानित किराया', 'results.book': 'बुक करें', 'results.estimated': 'अनुमानित',
  'results.view': 'मार्ग और समय-सारणी देखें',
  'status.DRAFT': 'ड्राफ़्ट', 'status.PENDING': 'लंबित', 'status.PAYMENT_PENDING': 'भुगतान की प्रतीक्षा', 'status.CONFIRMED': 'कन्फ़र्म',
  'status.WAITLISTED': 'प्रतीक्षा सूची', 'status.FAILED': 'असफल', 'status.CANCELLED': 'रद्द', 'status.REFUND_PENDING': 'रिफ़ंड लंबित', 'status.REFUNDED': 'रिफ़ंड हो गया',
  'a11y.title': 'सुलभता सेटिंग', 'a11y.lead': 'बदलाव तुरंत लागू होते हैं और अगली बार के लिए सहेजे जाते हैं।', 'a11y.display': 'प्रदर्शन सेटिंग',
  'a11y.largeText': 'बड़े अक्षर', 'a11y.largeTextHelp': 'हर पेज पर पाठ बड़ा करता है।',
  'a11y.highContrast': 'उच्च कंट्रास्ट', 'a11y.highContrastHelp': 'पढ़ने में आसानी के लिए पाठ और किनारे गहरे करता है।',
  'a11y.reducedMotion': 'गति कम करें', 'a11y.reducedMotionHelp': 'गति और एनिमेशन बंद करता है।',
  'a11y.lightTheme': 'हल्का रूप', 'a11y.lightThemeHelp': 'गहरे रूप से हल्के रूप में बदलता है।',
  'a11y.language': 'भाषा', 'a11y.speech': 'आवाज़', 'a11y.readAloud': 'सूचनाएँ बोलकर सुनाएँ',
  'a11y.readAloudHelp': 'आपका डिवाइस बोलेगा। बुकिंग और भुगतान के बदलाव पढ़े जाएँगे।', 'a11y.speechRate': 'बोलने की गति', 'a11y.close': 'बंद करें',
  'ticket.title': 'आपका टिकट', 'ticket.number': 'टिकट संख्या', 'ticket.reference': 'बुकिंग संदर्भ', 'ticket.validUntil': 'तक मान्य',
  'ticket.showAtStation': 'स्टेशन पर यह दिखाएँ', 'ticket.readAloud': 'टिकट पढ़कर सुनाएँ', 'ticket.stopReading': 'पढ़ना रोकें',
  'offline.banner': 'आप ऑफ़लाइन हैं। आपकी सहेजी हुई यात्रा जानकारी अब भी उपलब्ध है।',
  'offline.needs': 'बुकिंग, भुगतान और लाइव ट्रैकिंग के लिए इंटरनेट चाहिए।',
  'offline.cached': 'दिखाई गई कुछ जानकारी {time} पर सहेजी गई थी और पुरानी हो सकती है।',
  'offline.back': 'इंटरनेट वापस आ गया है। जानकारी अपडेट हो रही है।',
  'voice.title': 'आवाज़ सहायक', 'voice.lead': 'बोलें या लिखें कि आप क्या करना चाहते हैं। मैं बताऊँगा कि मैंने क्या समझा और आपकी पुष्टि का इंतज़ार करूँगा।',
}

const ALL: Record<Lang, Dict> = { en, ta, hi }

export function translate(lang: Lang, key: MessageKey, vars?: Record<string, string>): string {
  let text = ALL[lang]?.[key] ?? en[key]
  if (vars) for (const [k, v] of Object.entries(vars)) text = text.replace(`{${k}}`, v)
  return text
}

export const LANGUAGES: { value: Lang; label: string }[] = [
  { value: 'en', label: 'English' }, { value: 'ta', label: 'தமிழ் (Tamil)' }, { value: 'hi', label: 'हिन्दी (Hindi)' },
]
