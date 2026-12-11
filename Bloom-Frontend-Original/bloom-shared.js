(() => {
  const path = location.pathname.toLowerCase();
  let languageStatus = null;
  let languageChoiceMade = false;
  const pages = [
    {key:"home",label:"Dashboard",hi:"डैशबोर्ड",icon:"⌂",url:"../Dashboard/index.html"},
    {key:"meds",label:"Medicine schedule",hi:"दवा शेड्यूल",icon:"◷",url:"../Medicine_schedule/index.html"},
    {key:"symptoms",label:"Symptom journal",hi:"लक्षण डायरी",icon:"♡",url:"../syptoms/index.html"},
    {key:"food",label:"Food guide",hi:"आहार मार्गदर्शिका",icon:"♧",url:"../food_guide/index.html"},
    {key:"contacts",label:"Contacts",hi:"संपर्क",icon:"✚",url:"../contacts/index.html"},
    {key:"family",label:"Family sharing",hi:"परिवार के साथ साझा करें",icon:"♧",url:"../family/index.html"},
    {key:"doctor",label:"Doctor view",hi:"डॉक्टर दृश्य",icon:"⚕",url:"../doctor/index.html"},
    {key:"prescriptions",label:"Prescriptions",hi:"पर्चे",icon:"▤",url:"../prescriptions/index.html"},
    {key:"familyMessages",label:"Family messages",hi:"परिवार के संदेश",icon:"✉",url:"../family_messages/index.html"},
    {key:"doctorMessages",label:"Doctor messages",hi:"डॉक्टर के संदेश",icon:"✉",url:"../doctor_messages/index.html"},
    {key:"settings",label:"Profile & settings",hi:"प्रोफ़ाइल और सेटिंग्स",icon:"⚙",url:"../profile_setting/index.html"}
  ];
  const current = path.includes("medicine_schedule") ? "meds" : path.includes("syptoms") ? "symptoms" : path.includes("food_guide") ? "food" : path.includes("contacts") ? "contacts" : path.includes("/family/") ? "family" : path.includes("/doctor/") ? "doctor" : path.includes("/prescriptions/") ? "prescriptions" : path.includes("/family_messages/") ? "familyMessages" : path.includes("/doctor_messages/") ? "doctorMessages" : path.includes("profile_setting") ? "settings" : "home";
  const dictionary = {
    "Dashboard":"डैशबोर्ड","Medicine schedule":"दवा शेड्यूल","Symptom journal":"लक्षण डायरी","Pregnancy food guide":"गर्भावस्था आहार मार्गदर्शिका","Doctor view":"डॉक्टर दृश्य","Prescriptions":"पर्चे","Family messages":"परिवार के संदेश","Doctor messages":"डॉक्टर के संदेश","Family view":"परिवार दृश्य","People here for you":"आपके अपने लोग","Profile & settings":"प्रोफ़ाइल और सेटिंग्स",
    "Back to dashboard":"डैशबोर्ड पर वापस जाएँ","YOUR CARE · MEDICINES":"आपकी देखभाल · दवाएँ","YOUR CARE · SYMPTOMS":"आपकी देखभाल · लक्षण","YOUR CARE · FOOD GUIDE":"आपकी देखभाल · आहार मार्गदर्शिका","YOUR CARE · CONTACTS":"आपकी देखभाल · संपर्क","YOUR CARE · SETTINGS":"आपकी देखभाल · सेटिंग्स",
    "Today's medicine doses":"आज की दवाओं की खुराक","Add medicine":"दवा जोड़ें","＋ Add medicine":"＋ दवा जोड़ें","Symptom history":"लक्षणों का इतिहास","＋ Add an entry":"＋ प्रविष्टि जोड़ें","＋ Add food guidance":"＋ आहार जानकारी जोड़ें","Add a symptom entry":"लक्षण प्रविष्टि जोड़ें","Save entry":"प्रविष्टि सहेजें","Save symptom entry":"लक्षण प्रविष्टि सहेजें","Save profile":"प्रोफ़ाइल सहेजें","Save preferences":"सेटिंग्स सहेजें","Save contact":"संपर्क सहेजें","Connect to a patient":"मरीज़ से जुड़ें","Connect with an invite code":"आमंत्रण कोड से जुड़ें","Sign out":"साइन आउट","Your profile":"आपकी प्रोफ़ाइल","Reminder preferences":"रिमाइंडर प्राथमिकताएँ","Pregnancy week":"गर्भावस्था का सप्ताह","Estimated due date":"अनुमानित प्रसव तिथि","What did you notice?":"आपने क्या महसूस किया?","When did it start?":"यह कब शुरू हुआ?","How intense was it?":"यह कितना गंभीर था?","Notes (optional)":"नोट्स (वैकल्पिक)","Save to guide":"मार्गदर्शिका में सहेजें","Add guidance":"जानकारी जोड़ें","People here for you":"आपके अपने लोग","Your support contacts":"आपके सहायता संपर्क","Family view":"परिवार दृश्य","Doctor view":"डॉक्टर दृश्य"
  };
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
  }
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
    if (topbar) {
      const toggle = document.createElement("div"); toggle.className = "bloom-language"; toggle.setAttribute("aria-label","Choose language");
      ["en","hi"].forEach(lang => { const b=document.createElement("button"); b.type="button"; b.dataset.lang=lang; b.textContent=lang==="en"?"EN":"हिं"; b.addEventListener("click",()=>saveLanguage(lang)); toggle.append(b); });
      languageStatus = document.createElement("span"); languageStatus.className = "bloom-language-status"; languageStatus.setAttribute("role", "status"); languageStatus.setAttribute("aria-live", "polite");
      toggle.append(languageStatus);
      topbar.append(toggle);
    }
    const mobile = document.createElement("nav"); mobile.className = "bloom-mobile-nav"; mobile.setAttribute("aria-label","Mobile navigation");
    [pages[0],pages[1],pages[2],pages[3],pages[4]].forEach(p=>mobile.append(makeLink(p,true))); document.body.append(mobile);
    let language = "en"; try { language = localStorage.getItem("bloom-language") || "en"; } catch (_) {}
    applyLanguage(language);
    fetch("/api/auth/me", { credentials: "same-origin" }).then(response => response.ok ? response.json() : null).then(account => {
      const role = account && account.user && account.user.role;
      if (role !== "doctor") document.querySelectorAll('a[data-bloom-nav-label="doctor"]').forEach(link => link.hidden = true);
      if (role === "doctor") document.querySelectorAll('a[data-bloom-nav-label="family"]').forEach(link => link.hidden = true);
      if (role !== "patient") ["prescriptions", "familyMessages", "doctorMessages"].forEach(key => document.querySelectorAll('a[data-bloom-nav-label="' + key + '"]').forEach(link => link.hidden = true));
    }).catch(() => {});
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
