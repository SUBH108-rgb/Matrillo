(() => {
  const path = location.pathname.toLowerCase();
  let languageStatus = null;
  let languageChoiceMade = false;
  const pages = [
    {key:"home",label:"Dashboard",hi:"डैशबोर्ड",icon:"⌂",url:"../Dashboard/index.html"},
    {key:"meds",label:"Medicine schedule",hi:"दवा शेड्यूल",icon:"◷",url:"../Medicine_schedule/index.html"},
    {key:"symptoms",label:"Symptom journal",hi:"लक्षण डायरी",icon:"♡",url:"../syptoms/index.html"},
    {key:"tests",label:"Pregnancy tests",hi:"गर्भावस्था जाँच",icon:"▣",url:"../pregnancy_tests/index.html"},
    {key:"exercise",label:"Exercise schedule",hi:"व्यायाम शेड्यूल",icon:"◉",url:"../exercise_dashboard/index.html"},
    {key:"food",label:"Food guide",hi:"आहार मार्गदर्शिका",icon:"♧",url:"../food_guide/index.html"},
    {key:"contacts",label:"Contacts",hi:"संपर्क",icon:"✚",url:"../contacts/index.html"},
    {key:"family",label:"Family sharing",hi:"परिवार के साथ साझा करें",icon:"♧",url:"../family/index.html"},
    {key:"doctor",label:"Doctor view",hi:"डॉक्टर दृश्य",icon:"⚕",url:"../doctor/index.html"},
    {key:"prescriptions",label:"Prescriptions",hi:"पर्चे",icon:"▤",url:"../prescriptions/index.html"},
    {key:"familyMessages",label:"Family messages",hi:"परिवार के संदेश",icon:"✉",url:"../family_messages/index.html"},
    {key:"doctorMessages",label:"Doctor messages",hi:"डॉक्टर के संदेश",icon:"✉",url:"../doctor_messages/index.html"},
    {key:"settings",label:"Profile & settings",hi:"प्रोफ़ाइल और सेटिंग्स",icon:"⚙",url:"../profile_setting/index.html"}
  ];
  const current = path.includes("medicine_schedule") ? "meds" : path.includes("syptoms") ? "symptoms" : path.includes("pregnancy_tests") ? "tests" : path.includes("exercise_dashboard") ? "exercise" : path.includes("food_guide") ? "food" : path.includes("contacts") ? "contacts" : path.includes("/family/") ? "family" : path.includes("/doctor/") ? "doctor" : path.includes("/prescriptions/") ? "prescriptions" : path.includes("/family_messages/") ? "familyMessages" : path.includes("/doctor_messages/") ? "doctorMessages" : path.includes("profile_setting") ? "settings" : "home";
  const dictionary = {
    "More":"और विकल्प","Add up to three simple AM/PM reminders for each medicine.":"हर दवा के लिए अधिकतम तीन AM/PM रिमाइंडर जोड़ें।","Today’s doses":"आज की खुराक","Today's doses":"आज की खुराक","Doses recorded":"दर्ज खुराक","Next reminder":"अगला रिमाइंडर","Your default reminder sound":"आपकी डिफ़ॉल्ट रिमाइंडर आवाज़","Choose the default audio file":"डिफ़ॉल्ट ऑडियो फ़ाइल चुनें","Dashboard":"डैशबोर्ड","Medicine schedule":"दवा शेड्यूल","Symptom journal":"लक्षण डायरी","Pregnancy tests":"गर्भावस्था जाँच","Pregnancy tests & reports":"गर्भावस्था जाँच और रिपोर्ट","Your test records":"आपकी जाँच का रिकॉर्ड","Common tests to track":"ट्रैक करने के लिए आम जाँच","Food guide":"आहार मार्गदर्शिका","Pregnancy food guide":"गर्भावस्था आहार मार्गदर्शिका","Doctor view":"डॉक्टर दृश्य","Prescriptions":"पर्चे","Family messages":"परिवार के संदेश","Doctor messages":"डॉक्टर के संदेश","Family view":"परिवार दृश्य","People here for you":"आपके अपने लोग","Profile & settings":"प्रोफ़ाइल और सेटिंग्स",
    "Back to dashboard":"डैशबोर्ड पर वापस जाएँ","YOUR CARE · MEDICINES":"आपकी देखभाल · दवाएँ","YOUR CARE · SYMPTOMS":"आपकी देखभाल · लक्षण","YOUR CARE · FOOD GUIDE":"आपकी देखभाल · आहार मार्गदर्शिका","YOUR CARE · CONTACTS":"आपकी देखभाल · संपर्क","YOUR CARE · SETTINGS":"आपकी देखभाल · सेटिंग्स",
    "Today's medicine doses":"आज की दवाओं की खुराक","Add medicine":"दवा जोड़ें","＋ Add medicine":"＋ दवा जोड़ें","Symptom history":"लक्षणों का इतिहास","＋ Add an entry":"＋ प्रविष्टि जोड़ें","＋ Add food guidance":"＋ आहार जानकारी जोड़ें","Add a symptom entry":"लक्षण प्रविष्टि जोड़ें","Save entry":"प्रविष्टि सहेजें","Save symptom entry":"लक्षण प्रविष्टि सहेजें","Save profile":"प्रोफ़ाइल सहेजें","Save preferences":"सेटिंग्स सहेजें","Save contact":"संपर्क सहेजें","Connect to a patient":"मरीज़ से जुड़ें","Connect with an invite code":"आमंत्रण कोड से जुड़ें","Sign out":"साइन आउट","Your profile":"आपकी प्रोफ़ाइल","Reminder preferences":"रिमाइंडर प्राथमिकताएँ","Pregnancy week":"गर्भावस्था का सप्ताह","Estimated due date":"अनुमानित प्रसव तिथि","What did you notice?":"आपने क्या महसूस किया?","When did it start?":"यह कब शुरू हुआ?","How intense was it?":"यह कितना गंभीर था?","Notes (optional)":"नोट्स (वैकल्पिक)","Save to guide":"मार्गदर्शिका में सहेजें","Add guidance":"जानकारी जोड़ें","People here for you":"आपके अपने लोग","Your support contacts":"आपके सहायता संपर्क","Family view":"परिवार दृश्य","Doctor view":"डॉक्टर दृश्य"
  };
  Object.assign(dictionary, {
    "Days to take this medicine":"दवा लेने के दिन",
    "Choose one or more days from your prescription. Daily is selected by default.":"पर्चे के अनुसार एक या अधिक दिन चुनें। रोज़ाना के लिए सभी दिन पहले से चुने हैं।",
    "Sun":"रवि","Mon":"सोम","Tue":"मंगल","Wed":"बुध","Thu":"गुरु","Fri":"शुक्र","Sat":"शनि",
    "No doses scheduled today":"आज दवा लेने का दिन नहीं है।"
  });
  Object.assign(dictionary, {
    "YOUR CARE · TESTS & REPORTS":"आपकी देखभाल · जाँच और रिपोर्ट",
    "Keep your test dates, report photos and personal notes together.":"जाँच की तारीखें, रिपोर्ट की तस्वीरें और निजी नोट एक जगह रखें।",
    "SAVED RECORDS":"सहेजे गए रिकॉर्ड","COMPLETED":"पूरी हुई","Add another report":"एक और रिपोर्ट जोड़ें",
    "PRIVATE PATIENT RECORD":"मरीज़ का निजी रिकॉर्ड","Your test records":"आपकी जाँच के रिकॉर्ड","STARTER LIST":"शुरुआती सूची",
    "Common tests to track":"ट्रैक करने के लिए आम जाँच",
    "This is a tracking list, not a required test schedule. Which tests you need and when to do them depends on your clinician and local care guidance.":"यह रिकॉर्ड रखने की सूची है, अनिवार्य जाँच-सूची नहीं। कौन-सी जाँच और कब करनी है, यह आपके डॉक्टर और स्थानीय सलाह पर निर्भर है।",
    "Add a test":"जाँच जोड़ें","Edit test record":"जाँच रिकॉर्ड बदलें","Test or report name":"जाँच या रिपोर्ट का नाम",
    "When / stage":"कब / चरण","First antenatal visit":"पहली गर्भावस्था जाँच","First trimester":"पहली तिमाही",
    "Second trimester":"दूसरी तिमाही","Third trimester":"तीसरी तिमाही","As advised":"डॉक्टर की सलाह के अनुसार",
    "Planned or completed date (optional)":"नियोजित या पूरी होने की तारीख (वैकल्पिक)","Status":"स्थिति",
    "Planned":"नियोजित","Completed":"पूरी हुई","Your note (optional)":"आपका नोट (वैकल्पिक)",
    "Report photo (optional)":"रिपोर्ट की तस्वीर (वैकल्पिक)","JPG, PNG or WebP · up to 5 MB":"JPG, PNG या WebP · अधिकतम 5 MB",
    "Save test record":"जाँच रिकॉर्ड सहेजें","Save changes":"बदलाव सहेजें","Remove photo":"तस्वीर हटाएँ",
    "No test records saved yet. Add one from the common list or enter another report.":"अभी कोई जाँच रिकॉर्ड सहेजा नहीं है। आम सूची से जोड़ें या दूसरी रिपोर्ट दर्ज करें।",
    "Date not added":"तारीख नहीं जोड़ी गई","Test record saved.":"जाँच रिकॉर्ड सहेजा गया।","Add":"जोड़ें","Edit":"बदलें","Delete":"हटाएँ",
    "At first antenatal visit":"पहली गर्भावस्था जाँच","First trimester":"पहली तिमाही","Second trimester":"दूसरी तिमाही",
    "Third trimester or as advised":"तीसरी तिमाही या डॉक्टर की सलाह के अनुसार",
    "CBC / hemoglobin":"CBC / हीमोग्लोबिन","Blood group and Rh typing":"ब्लड ग्रुप और Rh टाइपिंग",
    "Red-cell antibody screen":"लाल रक्त कोशिका एंटीबॉडी जाँच","Urine examination":"पेशाब की जाँच","Urine culture":"पेशाब कल्चर",
    "HIV screening":"HIV जाँच","Syphilis screening (VDRL / RPR)":"सिफलिस जाँच (VDRL / RPR)",
    "Hepatitis B screening (HBsAg)":"हेपेटाइटिस B जाँच (HBsAg)","Hepatitis C screening":"हेपेटाइटिस C जाँच",
    "Blood sugar test":"ब्लड शुगर जाँच","Malaria test":"मलेरिया जाँच","Thyroid test (TSH)":"थायरॉइड जाँच (TSH)",
    "Dating ultrasound":"गर्भावस्था की तारीख जानने का अल्ट्रासाउंड","First trimester screening / NT scan":"पहली तिमाही स्क्रीनिंग / NT स्कैन",
    "NIPT / cell-free DNA screening":"NIPT / सेल-फ्री DNA स्क्रीनिंग","Pregnancy viability ultrasound":"गर्भावस्था की स्थिति का अल्ट्रासाउंड",
    "Quadruple marker screening":"क्वाड्रपल मार्कर स्क्रीनिंग","Anomaly / anatomy ultrasound":"एनोमली / एनाटॉमी अल्ट्रासाउंड",
    "Gestational diabetes test / OGTT":"गर्भावधि डायबिटीज जाँच / OGTT","Repeat CBC / hemoglobin":"दोबारा CBC / हीमोग्लोबिन जाँच",
    "Group B streptococcus swab":"ग्रुप B स्ट्रेप्टोकोकस स्वैब","Growth ultrasound":"विकास का अल्ट्रासाउंड",
    "Other follow-up blood or urine test":"अन्य फॉलो-अप ब्लड या पेशाब जाँच",
    "Blood count or anemia screening.":"खून की जाँच या एनीमिया स्क्रीनिंग।",
    "ABO group and Rh status.":"ABO ग्रुप और Rh स्थिति।",
    "Your clinician may request this with blood group testing.":"डॉक्टर ब्लड ग्रुप जाँच के साथ यह जाँच भी कह सकते हैं।",
    "May include protein, sugar and other checks.":"इसमें प्रोटीन, शुगर और दूसरी जाँच शामिल हो सकती हैं।",
    "Your care team may request this to check for bacteria.":"बैक्टीरिया जाँचने के लिए डॉक्टर यह जाँच कह सकते हैं।",
    "Discuss screening and consent with your care team.":"स्क्रीनिंग और सहमति के बारे में डॉक्टर से बात करें।",
    "Screening test used in antenatal care.":"गर्भावस्था की देखभाल में इस्तेमाल होने वाली स्क्रीनिंग जाँच।",
    "Often included in early antenatal blood tests.":"अक्सर शुरुआती गर्भावस्था की ब्लड जाँच में शामिल होती है।",
    "Availability and recommendations depend on local guidance.":"उपलब्धता और सलाह स्थानीय दिशा-निर्देशों पर निर्भर करती है।",
    "The type and timing depend on local guidance and your care team.":"जाँच का प्रकार और समय स्थानीय सलाह और आपकी देखभाल टीम पर निर्भर है।",
    "If symptoms, exposure or local guidance indicate it.":"लक्षण, संपर्क या स्थानीय सलाह होने पर।",
    "If your clinician recommends it.":"डॉक्टर की सलाह पर।",
    "Optional screening; discuss the available choices and dates.":"वैकल्पिक स्क्रीनिंग; उपलब्ध विकल्प और तारीख डॉक्टर से पूछें।",
    "Optional screening where offered; ask your clinician whether it is suitable.":"जहाँ उपलब्ध हो वहाँ वैकल्पिक स्क्रीनिंग; उपयुक्तता डॉक्टर से पूछें।",
    "If your clinician recommends a scan to check the pregnancy.":"गर्भावस्था की जाँच के लिए डॉक्टर अल्ट्रासाउंड कहें तो।",
    "May be offered in some settings; your clinician can explain the options.":"कुछ जगहों पर उपलब्ध हो सकती है; विकल्प डॉक्टर समझा सकते हैं।",
    "Often scheduled around 18–22 weeks; timing varies by clinic.":"अक्सर 18–22 सप्ताह के आसपास; समय क्लिनिक के अनुसार बदल सकता है।",
    "Often offered around 24–28 weeks; follow your local care plan.":"अक्सर 24–28 सप्ताह के आसपास; अपनी देखभाल योजना का पालन करें।",
    "Repeat testing if advised by your clinician.":"डॉक्टर की सलाह पर यह जाँच दोहराएँ।",
    "Timing and use vary by country and care team.":"समय और उपयोग देश व देखभाल टीम के अनुसार बदलते हैं।",
    "Only when recommended for your pregnancy.":"केवल गर्भावस्था के लिए डॉक्टर की सलाह पर।",
    "Use this entry for a repeat or clinic-specific test.":"दोहराई गई या क्लिनिक द्वारा बताई गई जाँच यहाँ दर्ज करें।"
  });
  Object.assign(dictionary, {
    "Exercise schedule":"व्यायाम शेड्यूल","YOUR CARE · EXERCISE PLAN":"आपकी देखभाल · व्यायाम योजना",
    "Set a separate daily reminder and alarm for each activity.":"हर गतिविधि के लिए अलग दैनिक रिमाइंडर और अलार्म तय करें।",
    "YOUR ACTIVITIES":"आपकी गतिविधियाँ","REMINDERS ON":"चालू रिमाइंडर","＋ Add exercise":"＋ व्यायाम जोड़ें",
    "Allow notifications":"सूचनाएँ चालू करें","Enable alarm sound":"अलार्म की आवाज़ चालू करें",
    "YOUR PERSONAL PLAN":"आपकी निजी योजना","My exercise reminders":"मेरे व्यायाम रिमाइंडर",
    "STARTER ACTIVITIES":"शुरुआती गतिविधियाँ","Examples to add":"जोड़ने के उदाहरण",
    "These are editable examples, not a prescribed routine. Check with your doctor or midwife about which activities and duration are right for you.":"ये बदलने योग्य उदाहरण हैं, डॉक्टर की तय की हुई योजना नहीं। आपके लिए कौन-सी गतिविधि और कितनी अवधि ठीक है, डॉक्टर या मिडवाइफ से पूछें।",
    "Keep your plan comfortable":"अपनी योजना सहज रखें",
    "Only add activities that your care team says are suitable for you. Listen to your body and stop if you feel unwell or uncomfortable.":"केवल वही गतिविधियाँ जोड़ें जिन्हें आपकी देखभाल टीम आपके लिए उचित बताए। अपने शरीर का ध्यान रखें और असहज या अस्वस्थ महसूस होने पर रुकें।",
    "Add exercise":"व्यायाम जोड़ें","Edit exercise":"व्यायाम बदलें","Exercise name":"व्यायाम का नाम",
    "For example, Gentle Walking":"उदाहरण: हल्की सैर","Duration":"अवधि","For example, 10–15 minutes":"उदाहरण: 10–15 मिनट",
    "Daily reminder time":"रोज़ाना रिमाइंडर का समय","A reminder repeats daily at this time. Turn it off if you do not want an alarm.":"इस समय रोज़ रिमाइंडर आएगा। अलार्म नहीं चाहिए तो इसे बंद करें।",
    "Reminder on":"रिमाइंडर चालू","Alarm sound for this exercise (optional)":"इस व्यायाम की अलार्म आवाज़ (वैकल्पिक)",
    "Default alarm tone will play. Custom audio must be under 2 MB.":"डिफ़ॉल्ट अलार्म बजेगा। अपनी ऑडियो फ़ाइल 2 MB से छोटी रखें।",
    "Preview sound":"आवाज़ सुनें","Use default tone":"डिफ़ॉल्ट आवाज़ रखें","Test this alarm":"अलार्म जाँचें",
    "Save exercise":"व्यायाम सहेजें","Save changes":"बदलाव सहेजें","No activities added yet. Add one from the starter list or make your own.":"अभी कोई गतिविधि नहीं जोड़ी। शुरुआती सूची से जोड़ें या अपनी गतिविधि बनाएँ।",
    "Add to plan":"योजना में जोड़ें","No time set":"समय तय नहीं","Reminder off":"रिमाइंडर बंद",
    "Alarm: default tone":"अलार्म: डिफ़ॉल्ट आवाज़","Edit":"बदलें","Delete":"हटाएँ","Test alarm":"अलार्म जाँचें",
    "Gentle Walking":"हल्की सैर","Pregnancy Yoga":"गर्भावस्था योग","Deep Breathing":"गहरी साँस","Gentle Stretching":"हल्की स्ट्रेचिंग",
    "10–15 minutes":"10–15 मिनट","10 minutes":"10 मिनट","5 minutes":"5 मिनट"
  });
  Object.assign(dictionary, {
    "Date of birth (optional)":"जन्मतिथि (वैकल्पिक)",
    "Add your date of birth to calculate age.":"उम्र जानने के लिए जन्मतिथि जोड़ें।"
  });
  Object.assign(dictionary, {
    "Delete this account":"यह खाता हटाएँ",
    "Current password":"मौजूदा पासवर्ड",
    "Type DELETE to confirm":"पुष्टि के लिए DELETE लिखें",
    "Delete account and data":"खाता और डेटा हटाएँ",
    "This permanently removes your profile, medicines and history, symptoms, food entries, test reports, exercises, contacts, preferences, prescriptions, messages and all family/doctor links from the app database. Signing out does not delete data.":"इससे आपकी प्रोफ़ाइल, दवाएँ और उनका इतिहास, लक्षण, भोजन प्रविष्टियाँ, जाँच रिपोर्ट, व्यायाम, संपर्क, प्राथमिकताएँ, पर्चे, संदेश और परिवार/डॉक्टर के सभी लिंक डेटाबेस से स्थायी रूप से हट जाएँगे। साइन आउट करने से डेटा नहीं हटता।",
    "This permanently deletes your account, messages and files you sent, preferences, saved reminder sound and all patient connections from the app database. Signing out does not delete data.":"इससे आपका खाता, भेजे गए संदेश और फ़ाइलें, प्राथमिकताएँ, सहेजी गई रिमाइंडर आवाज़ और रोगियों से सभी कनेक्शन डेटाबेस से स्थायी रूप से हट जाएँगे। साइन आउट करने से डेटा नहीं हटता।",
    "This permanently deletes your account, private notes, messages and files you sent, preferences, saved reminder sound and all patient connections from the app database. Signing out does not delete data.":"इससे आपका खाता, निजी नोट, भेजे गए संदेश और फ़ाइलें, प्राथमिकताएँ, सहेजी गई रिमाइंडर आवाज़ और रोगियों से सभी कनेक्शन डेटाबेस से स्थायी रूप से हट जाएँगे। साइन आउट करने से डेटा नहीं हटता।"
  });
  const originalText = new WeakMap();
  function translateNode(node, language) {
    if (!originalText.has(node)) originalText.set(node, node.nodeValue);
    const original = originalText.get(node);
    const key = original.trim();
    const translated = language === "hi" ? dictionary[key] : key;
    if (translated !== undefined) node.nodeValue = original.replace(key, translated);
  }
  function applyLanguage(language) {
    document.documentElement.lang = language === "hi" ? "hi" : "en";
    document.querySelectorAll("[data-bloom-nav-label]").forEach(el => {
      const item = pages.find(p => p.key === el.dataset.bloomNavLabel);
      if (item) el.textContent = language === "hi" ? item.hi : item.label;
    });
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node; while ((node = walker.nextNode())) translateNode(node, language);
    document.querySelectorAll("input[placeholder],textarea[placeholder]").forEach(el => {
      if (!el.dataset.bloomOriginalPlaceholder) el.dataset.bloomOriginalPlaceholder = el.placeholder;
      const value = el.dataset.bloomOriginalPlaceholder;
      el.placeholder = language === "hi" ? (dictionary[value] || value) : value;
    });
    document.querySelectorAll(".bloom-language button").forEach(btn => btn.setAttribute("aria-pressed", String(btn.dataset.lang === language)));
    try { localStorage.setItem("bloom-language", language); } catch (_) {}
    if (typeof window.updateProfileAgePreview === "function") window.updateProfileAgePreview();
  }
  window.applyBloomLanguage = applyLanguage;
  async function saveLanguage(language) {
    languageChoiceMade = true;
    applyLanguage(language);
    if (languageStatus) languageStatus.textContent = "Saving…";
    try {
      const response = await fetch("/api/preferences", {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: language })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Language preference save failed.");
      if (languageStatus) languageStatus.textContent = language === "hi" ? "सहेजा गया" : "Saved";
    } catch (error) {
      if (languageStatus) languageStatus.textContent = "Save failed";
      console.warn("Language preference sync failed:", error.message);
    }
  }
  function makeLink(item, mobile = false) {
    const a = document.createElement("a"); a.href = item.url; a.dataset.bloomNavLabel = item.key;
    if (item.key === current) a.setAttribute("aria-current", "page");
    const icon = document.createElement("span"); icon.className = mobile ? "" : "nav-icon"; icon.textContent = item.icon;
    const label = document.createElement("span"); label.dataset.bloomNavLabel = item.key; label.textContent = item.label;
    a.append(icon, label); return a;
  }
  function init() {
    const main = document.querySelector("main.page"); if (!main || document.querySelector(".bloom-sidebar")) return;
    const side = document.createElement("aside"); side.className = "bloom-sidebar"; side.setAttribute("aria-label", "Main navigation");
    const brand = document.createElement("a"); brand.className = "bloom-side-brand"; brand.href = "../Dashboard/index.html"; brand.innerHTML = "<span aria-hidden='true'>✿</span><b>Matrillo</b>";
    const label = document.createElement("div"); label.className = "bloom-nav-label"; label.textContent = "Your care";
    const links = document.createElement("nav"); links.className = "bloom-side-links"; pages.forEach(p => links.append(makeLink(p)));
    const foot = document.createElement("div"); foot.className = "bloom-sidebar-foot"; foot.innerHTML = "<strong>A gentle reminder</strong>Keep your care team informed. Your entries are personal tracking notes, not a diagnosis.";
    side.append(brand,label,links,foot); document.body.append(side);
    const topbar = main.querySelector(".topbar");
    const existingLanguageToggle = topbar && topbar.querySelector(".language-toggle");
    if (existingLanguageToggle) {
      existingLanguageToggle.querySelectorAll("[data-language]").forEach(button => {
        button.addEventListener("click", () => applyLanguage(button.dataset.language));
      });
    }
    if (topbar && !existingLanguageToggle) {
      const toggle = document.createElement("div"); toggle.className = "bloom-language"; toggle.setAttribute("aria-label","Choose language");
      ["en","hi"].forEach(lang => { const b=document.createElement("button"); b.type="button"; b.dataset.lang=lang; b.textContent=lang==="en"?"EN":"हिं"; b.addEventListener("click",()=>saveLanguage(lang)); toggle.append(b); });
      languageStatus = document.createElement("span"); languageStatus.className = "bloom-language-status"; languageStatus.setAttribute("role", "status"); languageStatus.setAttribute("aria-live", "polite");
      toggle.append(languageStatus);
      topbar.append(toggle);
    }
    const mobile = document.createElement("nav"); mobile.className = "bloom-mobile-nav"; mobile.setAttribute("aria-label","Mobile navigation");
    [pages[0], pages[1], pages[2]].forEach(p => mobile.append(makeLink(p, true)));
    const more = document.createElement("details"); more.className = "bloom-mobile-more";
    const summary = document.createElement("summary"); summary.innerHTML = "<span aria-hidden='true'>☰</span><span>More</span>";
    const extra = document.createElement("div"); extra.className = "bloom-mobile-more-links";
    [pages[3], pages[4], pages[5], pages[6], pages[7], pages[8], pages[9], pages[10], pages[11], pages[12]].forEach(p => extra.append(makeLink(p, true)));
    more.append(summary, extra); mobile.append(more); document.body.append(mobile);
    let language = "en"; try { language = localStorage.getItem("bloom-language") || "en"; } catch (_) {}
    applyLanguage(language);
    fetch("/api/auth/me", { credentials: "same-origin" }).then(response => response.ok ? response.json() : null).then(account => {
      const role = account && account.user && account.user.role;
      if (role !== "doctor") document.querySelectorAll('a[data-bloom-nav-label="doctor"]').forEach(link => link.hidden = true);
      if (role === "doctor") document.querySelectorAll('a[data-bloom-nav-label="family"]').forEach(link => link.hidden = true);
      if (role !== "patient") ["prescriptions", "familyMessages", "doctorMessages"].forEach(key => document.querySelectorAll('a[data-bloom-nav-label="' + key + '"]').forEach(link => link.hidden = true));
      if (role !== "patient") document.querySelectorAll('a[data-bloom-nav-label="tests"]').forEach(link => link.hidden = true);
      if (role !== "patient") document.querySelectorAll('a[data-bloom-nav-label="exercise"]').forEach(link => link.hidden = true);
    }).catch(() => {});
    // Dashboard already saves and loads its language preference.
    if (existingLanguageToggle) return;
    fetch("/api/preferences", { credentials: "same-origin" }).then(response => response.ok ? response.json() : null).then(result => {
      if (!result) return;
      if (languageChoiceMade) return;
      if (result.configured?.language) applyLanguage(result.language);
      else if (["en", "hi"].includes(language)) {
        languageChoiceMade = false;
        saveLanguage(language);
      }
    }).catch(() => {});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",init,{once:true}); else init();
})();
