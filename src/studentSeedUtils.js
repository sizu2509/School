// Utility helpers for generating complete Online Admission–aligned student records
// (10 full-info students per section across every class for 2026, and vacant-seat filling).

export const SEED_2026_FULL10_STORAGE_KEY = "school_seed_2026_full10_v2";
export const SEED_2026_FULL10_SERVER_KEY = "school_seed_2026_full10_server_v2";

const CLS_ID_CODE_MAP = {
  "প্লে": "PL",
  "নার্সারি": "NR",
  "কেজি": "KG",
  "প্রথম": "01",
  "দ্বিতীয়": "02",
  "তৃতীয়": "03",
  "চতুর্থ": "04",
  "পঞ্চম": "05",
  "ষষ্ঠ": "06",
  "সপ্তম": "07",
  "অষ্টম": "08",
  "নবম": "09",
  "দশম": "10",
  "একাদশ": "11",
  "দ্বাদশ": "12",
};

const SEC_ID_CODE_MAP = {
  "ক": "A",
  "খ": "B",
  "গ": "C",
  "ঘ": "D",
  "ঙ": "E",
  "সাইন্স": "SCI",
  "বিজ্ঞান": "SCI",
  "ইকমার্স": "COM",
  "ব্যবসায় শিক্ষা": "BUS",
  "মানবিক": "HUM",
};

export function buildStudentUserId(year, cls, section, suffix4) {
  const yrAscii = String(year || "2026")
    .replace(/[০-৯]/g, d => "0123456789"["০১২৩৪৫৬৭৮৯".indexOf(d)])
    .replace(/\D/g, "");
  const yrShort = (yrAscii || "2026").slice(-2).padStart(2, "0");
  const clsCode = CLS_ID_CODE_MAP[String(cls || "").trim()] || "ST";
  const secCode = SEC_ID_CODE_MAP[String(section || "").trim()] || "A";
  const tail = String(suffix4 || "1001").replace(/\D/g, "").slice(0, 4).padStart(4, "0");
  return `${yrShort}-${clsCode}${secCode}-${tail}`;
}

const MALE_FIRST_NAMES = [
  { bn: "আরিয়ান", en: "ARIYAN" },
  { bn: "জায়ান", en: "ZAYAN" },
  { bn: "আহনাফ", en: "AHNAF" },
  { bn: "রাইয়ান", en: "RAIYAN" },
  { bn: "ইহসান", en: "IHSAN" },
  { bn: "আফরান", en: "AFRAN" },
  { bn: "তাওহীদ", en: "TAWHID" },
  { bn: "সাফওয়ান", en: "SAFWAN" },
  { bn: "ফাহিম", en: "FAHIM" },
  { bn: "নাফিস", en: "NAFIS" },
  { bn: "তানভীর", en: "TANVIR" },
  { bn: "তাহমিদ", en: "TAHMID" },
  { bn: "সাকিব", en: "SAKIB" },
  { bn: "আরিফুল", en: "ARIFUL" },
  { bn: "নাঈমুর", en: "NAIMUR" },
  { bn: "রাফিউজ্জামান", en: "RAFIUZZAMAN" },
  { bn: "মেহেদী", en: "MEHEDI" },
  { bn: "আবীর", en: "ABIR" },
  { bn: "সাব্বির", en: "SABBIR" },
  { bn: "ফারহান", en: "FARHAN" },
  { bn: "রাকিবুল", en: "RAKIBUL" },
  { bn: "মুশফিকুর", en: "MUSHFIQUR" },
  { bn: "তৌহিদুল", en: "TOWHIDUL" },
  { bn: "আশরাফুল", en: "ASHRAFUL" },
  { bn: "হাসিবুল", en: "HASIBUL" },
  { bn: "আরাফাত", en: "ARAFAT" },
  { bn: "জুবায়ের", en: "JUBAYER" },
  { bn: "আদনান", en: "ADNAN" },
  { bn: "শাদমান", en: "SHADMAN" },
  { bn: "মাশরাফি", en: "MASHRAFI" },
];

const FEMALE_FIRST_NAMES = [
  { bn: "মুনতাহা", en: "MUNTAHA" },
  { bn: "তানিশা", en: "TANISHA" },
  { bn: "নুসাইবা", en: "NUSAIBA" },
  { bn: "সাবিহা", en: "SABIHA" },
  { bn: "মেহজাবিন", en: "MEHZABIN" },
  { bn: "নাবিহা", en: "NABIHA" },
  { bn: "তাসফিয়া", en: "TASFIYA" },
  { bn: "আরিবা", en: "ARIBA" },
  { bn: "সাদিয়া", en: "SADIA" },
  { bn: "মালিহা", en: "MALIHA" },
  { bn: "রাইসা", en: "RAISA" },
  { bn: "মারিয়া", en: "MARIA" },
  { bn: "জান্নাতুল", en: "JANNATUL" },
  { bn: "তাসনিম", en: "TASNIM" },
  { bn: "সুমাইয়া", en: "SUMAIYA" },
  { bn: "নুসরাত", en: "NUSRAT" },
  { bn: "তানহা", en: "TANHA" },
  { bn: "লামিয়া", en: "LAMIA" },
  { bn: "ফারিহা", en: "FARIHA" },
  { bn: "জারা", en: "ZARA" },
  { bn: "সিদরাতুল", en: "SIDRATUL" },
  { bn: "সামিকা", en: "SAMIKA" },
  { bn: "আফিয়া", en: "AFIYA" },
  { bn: "তাবাসসুম", en: "TABASSUM" },
  { bn: "হুমায়রা", en: "HUMAIRA" },
  { bn: "নাজিফা", en: "NAZIFA" },
  { bn: "সোহানা", en: "SOHANA" },
  { bn: "অনন্যা", en: "ANANYA" },
  { bn: "তানজিলা", en: "TANJILA" },
  { bn: "মাইশা", en: "MAISHA" },
];

const LAST_NAMES = [
  { bn: "আহমেদ", en: "AHMED" },
  { bn: "ইসলাম", en: "ISLAM" },
  { bn: "হোসেন", en: "HOSSAIN" },
  { bn: "রহমান", en: "RAHMAN" },
  { bn: "হাসান", en: "HASAN" },
  { bn: "চৌধুরী", en: "CHOWDHURY" },
  { bn: "খান", en: "KHAN" },
  { bn: "করিম", en: "KARIM" },
  { bn: "মাহমুদ", en: "MAHMUD" },
  { bn: "হক", en: "HAQUE" },
  { bn: "আলম", en: "ALAM" },
  { bn: "সিদ্দিক", en: "SIDDIQUE" },
  { bn: "সরকার", en: "SARKER" },
  { bn: "উদ্দিন", en: "UDDIN" },
  { bn: "তালুকদার", en: "TALUKDER" },
  { bn: "কবির", en: "KABIR" },
  { bn: "আলী", en: "ALI" },
  { bn: "মন্ডল", en: "MONDAL" },
];

const FEMALE_SURNAME_EXTRAS = [
  { bn: "আক্তার", en: "AKTER" },
  { bn: "সুলতানা", en: "SULTANA" },
  { bn: "জাহান", en: "JAHAN" },
  { bn: "তাবাসসুম", en: "TABASSUM" },
  { bn: "নূর", en: "NOOR" },
  { bn: "আফরিন", en: "AFRIN" },
  { bn: "ফেরদৌস", en: "FERDOUS" },
  { bn: "ইয়াসমিন", en: "YASMIN" },
];

const FATHER_FIRST_NAMES = [
  { bn: "মোঃ রাশেদ", en: "MD RASHED" },
  { bn: "মোঃ শফিকুল", en: "MD SHAFIQUL" },
  { bn: "মোঃ নাজমুল", en: "MD NAZMUL" },
  { bn: "মোঃ মাহমুদুল", en: "MD MAHMUDUL" },
  { bn: "মোঃ তারেক", en: "MD TAREK" },
  { bn: "মোঃ জাহাঙ্গীর", en: "MD JAHANGIR" },
  { bn: "মোঃ মশিউর", en: "MD MOSHIUR" },
  { bn: "মোঃ হাবিবুর", en: "MD HABIBUR" },
  { bn: "মোঃ রেজাউল", en: "MD REZAUL" },
  { bn: "মোঃ আজিজুল", en: "MD AZIZUL" },
  { bn: "মোঃ ইকবাল", en: "MD IQBAL" },
  { bn: "মোঃ নজরুল", en: "MD NAZRUL" },
  { bn: "মোঃ সাদিকুর", en: "MD SADIKUR" },
  { bn: "মোঃ ইমরান", en: "MD IMRAN" },
  { bn: "মোঃ কামরুল", en: "MD KAMRUL" },
  { bn: "মোঃ রফিকুল", en: "MD RAFIQUL" },
  { bn: "মোঃ মিজানুর", en: "MD MIZANUR" },
  { bn: "মোঃ আনোয়ার", en: "MD ANOWAR" },
  { bn: "মোঃ দেলোয়ার", en: "MD DELOWAR" },
  { bn: "মোঃ মনিরুল", en: "MD MONIRUL" },
  { bn: "মোঃ মাহবুবুর", en: "MD MAHBUBUR" },
  { bn: "মোঃ শহীদুল", en: "MD SHAHIDUL" },
  { bn: "মোঃ শামসুল", en: "MD SHAMSUL" },
  { bn: "মোঃ ফিরোজ", en: "MD FIROZ" },
];

const MOTHER_NAMES = [
  { bn: "সাদিয়া আফরিন", en: "SADIA AFRIN" },
  { bn: "ফারজানা ইয়াসমিন", en: "FARZANA YASMIN" },
  { bn: "তাহমিনা আক্তার", en: "TAHMINA AKTER" },
  { bn: "নূরজাহান বেগম", en: "NURJAHAN BEGUM" },
  { bn: "শাহানা পারভীন", en: "SHAHANA PARVIN" },
  { bn: "রোকসানা আক্তার", en: "ROKSANA AKTER" },
  { bn: "ফরিদা ইয়াসমিন", en: "FARIDA YASMIN" },
  { bn: "নাসরিন সুলতানা", en: "NASRIN SULTANA" },
  { bn: "সেলিনা বেগম", en: "SELINA BEGUM" },
  { bn: "মাহফুজা খাতুন", en: "MAHFUZA KHATUN" },
  { bn: "রেহানা আক্তার", en: "REHANA AKTER" },
  { bn: "শারমিন সুলতানা", en: "SHARMIN SULTANA" },
  { bn: "নিলুফার ইয়াসমিন", en: "NILUFAR YASMIN" },
  { bn: "রুবিনা বেগম", en: "RUBINA BEGUM" },
  { bn: "আফরোজা খাতুন", en: "AFROZA KHATUN" },
  { bn: "সালমা আক্তার", en: "SALMA AKTER" },
  { bn: "তানিয়া রহমান", en: "TANIA RAHMAN" },
  { bn: "হাসিনা বেগম", en: "HASINA BEGUM" },
  { bn: "মেহেরুন নেসা", en: "MEHERUN NESA" },
  { bn: "শিরিন আক্তার", en: "SHIRIN AKTER" },
];

const BIRTH_PLACES = [
  { bn: "ঢাকা, বাংলাদেশ", en: "Dhaka, Bangladesh", upazila: "Mirpur", dist: "Dhaka" },
  { bn: "রাজশাহী, বাংলাদেশ", en: "Rajshahi, Bangladesh", upazila: "Boalia", dist: "Rajshahi" },
  { bn: "চট্টগ্রাম, বাংলাদেশ", en: "Chattogram, Bangladesh", upazila: "Panchlaish", dist: "Chattogram" },
  { bn: "নওগাঁ, বাংলাদেশ", en: "Naogaon, Bangladesh", upazila: "Naogaon Sadar", dist: "Naogaon" },
  { bn: "বগুড়া, বাংলাদেশ", en: "Bogura, Bangladesh", upazila: "Bogura Sadar", dist: "Bogura" },
  { bn: "সিলেট, বাংলাদেশ", en: "Sylhet, Bangladesh", upazila: "Sylhet Sadar", dist: "Sylhet" },
  { bn: "খুলনা, বাংলাদেশ", en: "Khulna, Bangladesh", upazila: "Sonadanga", dist: "Khulna" },
  { bn: "কুমিল্লা, বাংলাদেশ", en: "Cumilla, Bangladesh", upazila: "Cumilla Sadar", dist: "Cumilla" },
  { bn: "ময়মনসিংহ, বাংলাদেশ", en: "Mymensingh, Bangladesh", upazila: "Mymensingh Sadar", dist: "Mymensingh" },
  { bn: "রংপুর, বাংলাদেশ", en: "Rangpur, Bangladesh", upazila: "Rangpur Sadar", dist: "Rangpur" },
  { bn: "যশোর, বাংলাদেশ", en: "Jashore, Bangladesh", upazila: "Jashore Sadar", dist: "Jashore" },
  { bn: "পাবনা, বাংলাদেশ", en: "Pabna, Bangladesh", upazila: "Pabna Sadar", dist: "Pabna" },
];

const STREET_AREAS = [
  "Station Road, Ward-04",
  "College Para, Ward-02",
  "Kazi Nazrul Sarani, Ward-05",
  "Shapla Chattar, Ward-03",
  "Main Road, Sadar",
  "Hospital Road, Ward-07",
  "Bazar Road, Ward-01",
  "School Lane, Ward-06",
  "Green Road, Ward-08",
  "Uposhohor Sector-2",
];

const VILLAGES = [
  "Shibgach",
  "Kaligram",
  "Modhupur",
  "Charghat",
  "Shantahar",
  "Gobindapur",
  "Kazipur",
  "Chakla",
  "Rampur",
  "Sonapur",
];

const PHONE_PREFIXES = ["017", "018", "019", "016", "015", "013"];
const PAYMENT_METHODS = ["বিকাশ", "নগদ", "ব্যাংক অ্যাকাউন্ট"];
const SEED_PAID_AMOUNTS = [33500, 28500, 25000, 22000, 18500, 15000, 12000, 8500, 5000, 3500];

const CLASS_BIRTH_YEAR_BY_NAME = {
  "প্লে": 2021,
  "নার্সারি": 2020,
  "কেজি": 2019,
  "প্রথম": 2018,
  "দ্বিতীয়": 2017,
  "তৃতীয়": 2016,
  "চতুর্থ": 2015,
  "পঞ্চম": 2014,
  "ষষ্ঠ": 2013,
  "সপ্তম": 2012,
  "অষ্টম": 2011,
  "নবম": 2010,
  "দশম": 2009,
  "একাদশ": 2008,
  "দ্বাদশ": 2007,
};

function makeSeedCostItems(sid, costTypes, paidTotal) {
  let rem = +paidTotal || 0;
  return (costTypes || []).map(t => {
    const amt = +t.amount || 0;
    const pay = Math.min(amt, rem);
    rem -= pay;
    return {
      id: `${sid}-${t.id}`,
      studentId: sid,
      costTypeId: t.id,
      name: t.name,
      amount: amt,
      paid: pay,
    };
  });
}

function sumCostItems(items) {
  const total = (items || []).reduce((a, c) => a + (+c.amount || 0), 0);
  const paid = (items || []).reduce((a, c) => a + (+c.paid || 0), 0);
  return { total, paid, due: Math.max(0, total - paid) };
}

function buildAdmissionSeedEntry({
  year,
  clsName,
  secName,
  cIdx,
  sIdx,
  slotIdx,
  roll,
  seq,
  costTypes,
  existingIds,
  existingAdmIds,
  existingUserIds,
}) {
  const isFemale = (cIdx + sIdx + slotIdx) % 2 === 1;
  const fPool = isFemale ? FEMALE_FIRST_NAMES : MALE_FIRST_NAMES;
  const first = fPool[(cIdx * 7 + sIdx * 11 + slotIdx * 3 + seq) % fPool.length];
  const last = LAST_NAMES[(cIdx * 5 + sIdx * 9 + slotIdx * 7) % LAST_NAMES.length];
  const extraLast = isFemale && (slotIdx % 3 === 1)
    ? FEMALE_SURNAME_EXTRAS[(cIdx + sIdx + slotIdx) % FEMALE_SURNAME_EXTRAS.length]
    : null;

  const stuNameBn = `${first.bn} ${extraLast ? extraLast.bn : last.bn}`;
  const stuNameEn = `${first.en} ${extraLast ? extraLast.en : last.en}`;

  const fatherFirst = FATHER_FIRST_NAMES[(cIdx * 13 + sIdx * 5 + slotIdx * 3) % FATHER_FIRST_NAMES.length];
  const fatherNameBn = `${fatherFirst.bn} ${last.bn}`;
  const fatherNameEn = `${fatherFirst.en} ${last.en}`;

  const mother = MOTHER_NAMES[(cIdx * 9 + sIdx * 7 + slotIdx * 5) % MOTHER_NAMES.length];
  const motherNameBn = mother.bn;
  const motherNameEn = mother.en;

  const birthYear = CLASS_BIRTH_YEAR_BY_NAME[clsName] || Math.max(2007, 2021 - cIdx);
  const birthMonth = String(((cIdx + sIdx * 3 + slotIdx * 5) % 12) + 1).padStart(2, "0");
  const birthDay = String(((cIdx * 2 + sIdx * 7 + slotIdx * 3) % 27) + 1).padStart(2, "0");
  const dob = `${birthYear}-${birthMonth}-${birthDay}`;

  const place = BIRTH_PLACES[(cIdx * 3 + sIdx + slotIdx) % BIRTH_PLACES.length];
  const area = STREET_AREAS[(cIdx + sIdx * 2 + slotIdx) % STREET_AREAS.length];
  const vill = VILLAGES[(cIdx * 2 + sIdx + slotIdx * 3) % VILLAGES.length];
  const houseNo = 10 + ((seq * 3 + slotIdx * 5) % 85);
  const presentAddress = `House ${houseNo}, ${area}, ${place.dist}`;
  const permanentAddressEn = `Vill: ${vill}, Post: ${place.upazila}, Upazila: ${place.upazila}, ${place.dist}`;

  const phPrefix = PHONE_PREFIXES[(seq + slotIdx) % PHONE_PREFIXES.length];
  const phMid = String(11 + ((cIdx * 7 + sIdx * 13 + slotIdx * 3) % 88)).padStart(2, "0");
  const phTail = String(100000 + ((seq * 7919 + slotIdx * 131 + cIdx * 97) % 899999)).padStart(6, "0");
  const phone = `${phPrefix}${phMid}-${phTail}`;

  const paymentMethod = PAYMENT_METHODS[(cIdx + sIdx + slotIdx) % PAYMENT_METHODS.length];
  const paymentAccount = paymentMethod === "ব্যাংক অ্যাকাউন্ট"
    ? `Sonali Bank · 44010${String(100000 + ((seq * 439) % 899999)).padStart(6, "0")}`
    : phone;
  const paymentTxId = `TXN${year.slice(-2)}${String(cIdx + 1).padStart(2, "0")}${String(sIdx + 1)}${String(slotIdx + 1).padStart(2, "0")}`;
  const paidRaw = SEED_PAID_AMOUNTS[(cIdx + sIdx + slotIdx) % SEED_PAID_AMOUNTS.length];

  const admDay = String(5 + ((cIdx + sIdx + slotIdx * 2) % 21)).padStart(2, "0");
  const admDate = `${year}-01-${admDay}`;

  let sid = `stu-${year}-${cIdx + 1}-${sIdx + 1}-${roll}`;
  while (existingIds.has(sid)) sid += `-${seq}`;
  existingIds.add(sid);

  let admId = `adm-${year}-${cIdx + 1}-${sIdx + 1}-${roll}`;
  while (existingAdmIds.has(admId)) admId += `-${seq}`;
  existingAdmIds.add(admId);

  let suffixNum = (cIdx * 300 + sIdx * 100 + roll * 7 + 1000) % 9000 + 1000;
  let studentUserId = buildStudentUserId(year, clsName, secName, String(suffixNum));
  while (existingUserIds.has(studentUserId)) {
    suffixNum = ((suffixNum - 1000 + 1) % 9000) + 1000;
    studentUserId = buildStudentUserId(year, clsName, secName, String(suffixNum));
  }
  existingUserIds.add(studentUserId);

  const costItems = makeSeedCostItems(sid, costTypes, paidRaw);
  const tot = sumCostItems(costItems);

  const paymentLogs = costItems
    .filter(c => (+c.paid || 0) > 0)
    .map((c, idx) => ({
      id: `ph-${sid}-${idx + 1}`,
      studentId: sid,
      date: admDate,
      time: "১০:৩০",
      head: c.name,
      amount: +c.paid,
      note: `${paymentMethod} · TxID: ${paymentTxId}`,
    }));

  const admission = {
    id: admId,
    year,
    status: "approved",
    date: admDate,
    approvedAt: admDate,
    cls: clsName,
    section: secName,
    assignedRoll: roll,
    linkedStudentId: sid,
    studentUserId,
    name: stuNameBn,
    nameEn: stuNameEn,
    dob,
    gender: isFemale ? "Female" : "Male",
    nationality: "বাংলাদেশী (Bangladeshi)",
    fatherNationality: "বাংলাদেশী (Bangladeshi)",
    fatherName: fatherNameBn,
    fatherNameEn,
    motherName: motherNameBn,
    motherNameEn,
    birthPlace: place.bn,
    birthPlaceEn: place.en,
    presentAddress,
    permanentAddressEn,
    permanentAddress: permanentAddressEn,
    address: presentAddress,
    guardian: fatherNameBn,
    phone,
    paymentMethod,
    paymentAccount,
    paymentTxId,
    paymentAmount: tot.paid,
    photo: "",
    studentPhotoUrl: "",
    birthCertificateUrl: "",
    paymentReceiptUrl: "",
  };

  const student = {
    id: sid,
    name: stuNameBn,
    nameEn: stuNameEn,
    cls: clsName,
    section: secName,
    roll,
    dob,
    gender: isFemale ? "Female" : "Male",
    nationality: "বাংলাদেশী (Bangladeshi)",
    birthPlace: place.bn,
    birthPlaceEn: place.en,
    fatherName: fatherNameBn,
    fatherNameEn,
    motherName: motherNameBn,
    motherNameEn,
    presentAddress,
    permanentAddressEn,
    address: presentAddress,
    guardian: fatherNameBn,
    phone,
    photo: "",
    payable: tot.total,
    paid: tot.paid,
    admissionDate: admDate,
    admissionId: admId,
    studentUserId,
  };

  return { student, admission, costItems, paymentLogs };
}

function defaultSectionsForClassRecord(c) {
  if (c && Array.isArray(c.sectionDetails) && c.sectionDetails.length > 0) {
    return c.sectionDetails.map((s, idx) => ({
      name: String((s && s.name) || (idx + 1)).trim(),
      capacity: +((s && s.capacity) || 0),
    }));
  }
  const clsName = String((c && c.name) || "").trim();
  const isGroup = ["নবম", "দশম", "একাদশ", "দ্বাদশ"].includes(clsName);
  const defs = isGroup ? ["সাইন্স", "ইকমার্স", "মানবিক"] : ["ক", "খ", "গ"];
  const names = String((c && c.sections) || defs.join(", "))
    .split(",")
    .map(x => x.trim())
    .filter(Boolean);
  const totalCap = +(c && c.capacity) || 0;
  const perCap = names.length ? Math.round(totalCap / names.length) : totalCap;
  return (names.length ? names : defs).map(nm => ({ name: nm, capacity: perCap || 30 }));
}

export function studentHasCompleteFullInfo(stu, adm) {
  const src = adm || stu || {};
  return Boolean(
    src &&
    String(src.name || "").trim() &&
    String(src.dob || "").trim() &&
    String(src.fatherName || "").trim() &&
    String(src.motherName || "").trim() &&
    String(src.presentAddress || src.address || "").trim()
  );
}

/**
 * Generates or tops up students (and matching approved admissions, studentCosts, paymentHistory)
 * across every section of every class.
 */
export function buildTenFullInfoStudentsData({
  classes,
  costTypes,
  existingStudents = [],
  existingAdmissions = [],
  existingStudentCosts = [],
  existingPaymentHistory = [],
  targetYear = "2026",
  perSectionTarget = 10,
  useCapacity = false,
  preserveOnlyComplete = false,
}) {
  const yr = String(targetYear || "2026").trim() || "2026";
  const types = costTypes && costTypes.length ? costTypes : [];

  const rawAdms = Array.isArray(existingAdmissions) ? existingAdmissions : [];
  const rawStus = Array.isArray(existingStudents) ? existingStudents : [];

  let keptStudents = [...rawStus];
  let keptAdmissions = [...rawAdms];
  let keptCosts = Array.isArray(existingStudentCosts) ? [...existingStudentCosts] : [];
  let keptHistory = Array.isArray(existingPaymentHistory) ? [...existingPaymentHistory] : [];

  if (preserveOnlyComplete) {
    const admById = new Map();
    const admByLinked = new Map();
    rawAdms.forEach(a => {
      if (!a) return;
      if (a.id) admById.set(String(a.id), a);
      if (a.linkedStudentId) admByLinked.set(String(a.linkedStudentId), a);
    });
    const isCompleteStu = s => {
      if (!s) return false;
      const linkedAdm = (s.admissionId && admById.get(String(s.admissionId))) || admByLinked.get(String(s.id)) || null;
      return Boolean(linkedAdm && linkedAdm.status === "approved" && studentHasCompleteFullInfo(s, linkedAdm));
    };
    keptStudents = rawStus.filter(isCompleteStu);
    const keptStuIds = new Set(keptStudents.map(s => String(s.id)));
    const keptAdmIds = new Set(keptStudents.map(s => String(s.admissionId || "")).filter(Boolean));
    keptAdmissions = rawAdms.filter(a => {
      if (!a) return false;
      const aYr = String(a.year || (a.date ? String(a.date).slice(0, 4) : yr));
      if (aYr !== yr) return true;
      if (a.status === "pending") return true;
      return keptAdmIds.has(String(a.id)) || (a.linkedStudentId && keptStuIds.has(String(a.linkedStudentId)));
    });
    keptCosts = keptCosts.filter(c => c && keptStuIds.has(String(c.studentId)));
    keptHistory = keptHistory.filter(h => h && keptStuIds.has(String(h.studentId)));
  }

  const existingIds = new Set(keptStudents.map(s => String(s.id)));
  const existingAdmIds = new Set(keptAdmissions.map(a => String(a.id)));
  const existingUserIds = new Set([
    ...keptStudents.map(s => String(s.studentUserId || "")).filter(Boolean),
    ...keptAdmissions.map(a => String(a.studentUserId || "")).filter(Boolean),
  ]);

  let seq = keptStudents.length;

  (classes || []).forEach((clsRec, cIdx) => {
    const clsName = clsRec.name;
    const secs = defaultSectionsForClassRecord(clsRec);

    secs.forEach((sec, sIdx) => {
      const targetCount = useCapacity ? Math.max(perSectionTarget, +sec.capacity || 0) : perSectionTarget;
      const inSec = keptStudents.filter(s => s.cls === clsName && (s.section || "ক") === sec.name);
      const usedRolls = new Set(inSec.map(s => +s.roll || 0).filter(r => r > 0));
      const missing = Math.max(0, targetCount - inSec.length);

      let nextRollCursor = 1;
      for (let k = 0; k < missing; k++) {
        seq += 1;
        while (usedRolls.has(nextRollCursor)) nextRollCursor += 1;
        const roll = nextRollCursor;
        usedRolls.add(roll);

        const built = buildAdmissionSeedEntry({
          year: yr,
          clsName,
          secName: sec.name,
          cIdx,
          sIdx,
          slotIdx: inSec.length + k,
          roll,
          seq,
          costTypes: types,
          existingIds,
          existingAdmIds,
          existingUserIds,
        });

        keptStudents.push(built.student);
        keptAdmissions.push(built.admission);
        keptCosts.push(...built.costItems);
        keptHistory.push(...built.paymentLogs);
      }
    });
  });

  return {
    students: keptStudents,
    admissions: keptAdmissions,
    studentCosts: keptCosts,
    paymentHistory: keptHistory,
  };
}

export function yearSnapshotNeeds2026TenFullInfoSeed(snap, classesFallback = []) {
  const s = snap && typeof snap === "object" ? snap : {};
  const clsList = Array.isArray(s.classes) && s.classes.length ? s.classes : classesFallback;
  if (!clsList || !clsList.length) return false;

  const stus = Array.isArray(s.students) ? s.students : [];
  const adms = Array.isArray(s.admissions) ? s.admissions : [];
  const admById = new Map();
  const admByLinked = new Map();
  adms.forEach(a => {
    if (!a) return;
    if (a.id) admById.set(String(a.id), a);
    if (a.linkedStudentId) admByLinked.set(String(a.linkedStudentId), a);
  });

  for (const clsRec of clsList) {
    const secs = defaultSectionsForClassRecord(clsRec);
    for (const sec of secs) {
      const completeInSec = stus.filter(st => {
        if (!st || st.cls !== clsRec.name || (st.section || "ক") !== sec.name) return false;
        const linkedAdm = (st.admissionId && admById.get(String(st.admissionId))) || admByLinked.get(String(st.id)) || null;
        return Boolean(linkedAdm && linkedAdm.status === "approved" && studentHasCompleteFullInfo(st, linkedAdm));
      });
      if (completeInSec.length < 10) return true;
    }
  }
  return false;
}
