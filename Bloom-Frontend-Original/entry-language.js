const labels = {"Choose your view":"अपना विकल्प चुनें","A LITTLE SUPPORT, THROUGH EVERY TRIMESTER":"हर तिमाही में थोड़ा सहारा","Your pregnancy journey,":"आपकी गर्भावस्था का सफर,","all in one place.":"सब एक ही जगह।","Keep your medicine schedule, symptom notes, food guidance and care contacts together in one simple companion.":"दवाओं का समय, लक्षणों के नोट, आहार की जानकारी और संपर्क एक जगह रखें।","One small step":"एक छोटा कदम","at a time":"एक बार में","CHOOSE YOUR VIEW":"अपना विकल्प चुनें","Who is signing in?":"कौन साइन इन कर रहा है?","Each person needs their own account. Patients create a one-time code to connect a family member or doctor.":"हर व्यक्ति का अपना खाता होना चाहिए। मरीज परिवार या डॉक्टर को जोड़ने के लिए एक बार इस्तेमाल होने वाला कोड बनाते हैं।","Patient":"मरीज","Family member":"परिवार का सदस्य","Doctor / care team":"डॉक्टर / देखभाल टीम","View your pregnancy dashboard, medicines and symptom journal.":"अपना डैशबोर्ड, दवाएँ और लक्षण डायरी देखें।","Open patient view":"मरीज का पेज खोलें","Sign in with your own account, then enter the patient’s invite code.":"अपने खाते से साइन इन करें, फिर मरीज का आमंत्रण कोड डालें।","Continue to family view":"परिवार के पेज पर जाएँ","Sign in with a separate account, then enter a patient-issued doctor code.":"अपने अलग खाते से साइन इन करें, फिर मरीज का दिया डॉक्टर कोड डालें।","Continue to doctor view":"डॉक्टर के पेज पर जाएँ","For tracking and organization only. It does not replace care from your doctor or midwife.":"यह रिकॉर्ड रखने के लिए है। डॉक्टर या मिडवाइफ की देखभाल का विकल्प नहीं है।","Sign in":"साइन इन","MATRILLO ACCOUNT":"MATRILLO खाता","Sign in to open your pregnancy-care dashboard.":"अपना देखभाल डैशबोर्ड खोलने के लिए साइन इन करें।","Your name":"आपका नाम","Choose your account type":"खाते का प्रकार चुनें","Mobile number":"मोबाइल नंबर","Email or mobile number":"ईमेल या मोबाइल नंबर","Email":"ईमेल","Password":"पासवर्ड","Create an account":"खाता बनाएँ","Create your account":"अपना खाता बनाएँ","Create account":"खाता बनाएँ","Create a separate account for your role.":"अपनी भूमिका के लिए अलग खाता बनाएँ।","Already have an account? Sign in":"पहले से खाता है? साइन इन करें","Forgot password?":"पासवर्ड भूल गए?","Reset your password":"पासवर्ड बदलें","OTP tumhare account ke verified mobile number par jayega.":"OTP आपके सत्यापित मोबाइल नंबर पर जाएगा।","Account email ya mobile":"खाते का ईमेल या मोबाइल","Send OTP":"OTP भेजें","SMS OTP":"SMS OTP","New password":"नया पासवर्ड","Confirm new password":"नया पासवर्ड दोबारा डालें","Update password":"पासवर्ड बदलें","Back to sign in":"साइन इन पर वापस जाएँ","Back to welcome page":"स्वागत पेज पर वापस जाएँ","Send OTP again":"OTP फिर भेजें","Verify OTP and create account":"OTP जाँचें और खाता बनाएँ"};
const reverse = Object.fromEntries(Object.entries(labels).map(([en, hi]) => [hi, en]));
let language = "en";
try { language = localStorage.getItem("bloom-language") === "hi" ? "hi" : "en"; } catch {}
const root = document.querySelector(".entry-language");
const buttons = ["en", "hi"].map(lang => {
  const button = document.createElement("button");
  button.type = "button"; button.textContent = lang === "en" ? "English" : "हिंदी";
  button.addEventListener("click", () => {
    language = lang;
    try { localStorage.setItem("bloom-language", lang); } catch {}
    translate();
  });
  root.append(button); return button;
});
function translate() {
  observer.disconnect();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (node.parentElement.closest("script,style,.entry-language")) continue;
    const value = node.nodeValue.trim();
    const arrow = value.endsWith(" →") ? " →" : "";
    const base = arrow ? value.slice(0, -arrow.length) : value;
    const english = reverse[base] || base;
    const translated = language === "hi" ? labels[english] : english;
    const target = translated ? translated + arrow : value;
    if (target !== value) node.nodeValue = node.nodeValue.replace(value, target);
  }
  document.documentElement.lang = language;
  buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(language === ["en","hi"][i])));
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
}
const observer = new MutationObserver(translate);
translate();
