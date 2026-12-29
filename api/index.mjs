// appServer.ts
import express from "express";
import crypto2 from "crypto";
import fs3 from "fs";
import os2 from "os";
import path2 from "path";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";

// supabaseSync.ts
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import fs from "fs";

// src/studentSeedUtils.js
var CLS_ID_CODE_MAP = {
  "\u09AA\u09CD\u09B2\u09C7": "PL",
  "\u09A8\u09BE\u09B0\u09CD\u09B8\u09BE\u09B0\u09BF": "NR",
  "\u0995\u09C7\u099C\u09BF": "KG",
  "\u09AA\u09CD\u09B0\u09A5\u09AE": "01",
  "\u09A6\u09CD\u09AC\u09BF\u09A4\u09C0\u09AF\u09BC": "02",
  "\u09A4\u09C3\u09A4\u09C0\u09AF\u09BC": "03",
  "\u099A\u09A4\u09C1\u09B0\u09CD\u09A5": "04",
  "\u09AA\u099E\u09CD\u099A\u09AE": "05",
  "\u09B7\u09B7\u09CD\u09A0": "06",
  "\u09B8\u09AA\u09CD\u09A4\u09AE": "07",
  "\u0985\u09B7\u09CD\u099F\u09AE": "08",
  "\u09A8\u09AC\u09AE": "09",
  "\u09A6\u09B6\u09AE": "10",
  "\u098F\u0995\u09BE\u09A6\u09B6": "11",
  "\u09A6\u09CD\u09AC\u09BE\u09A6\u09B6": "12"
};
var SEC_ID_CODE_MAP = {
  "\u0995": "A",
  "\u0996": "B",
  "\u0997": "C",
  "\u0998": "D",
  "\u0999": "E",
  "\u09B8\u09BE\u0987\u09A8\u09CD\u09B8": "SCI",
  "\u09AC\u09BF\u099C\u09CD\u099E\u09BE\u09A8": "SCI",
  "\u0987\u0995\u09AE\u09BE\u09B0\u09CD\u09B8": "COM",
  "\u09AC\u09CD\u09AF\u09AC\u09B8\u09BE\u09AF\u09BC \u09B6\u09BF\u0995\u09CD\u09B7\u09BE": "BUS",
  "\u09AE\u09BE\u09A8\u09AC\u09BF\u0995": "HUM"
};
function buildStudentUserId(year, cls, section, suffix4) {
  const yrAscii = String(year || "2026").replace(/[০-৯]/g, (d) => "0123456789"["\u09E6\u09E7\u09E8\u09E9\u09EA\u09EB\u09EC\u09ED\u09EE\u09EF".indexOf(d)]).replace(/\D/g, "");
  const yrShort = (yrAscii || "2026").slice(-2).padStart(2, "0");
  const clsCode = CLS_ID_CODE_MAP[String(cls || "").trim()] || "ST";
  const secCode = SEC_ID_CODE_MAP[String(section || "").trim()] || "A";
  const tail = String(suffix4 || "1001").replace(/\D/g, "").slice(0, 4).padStart(4, "0");
  return `${yrShort}-${clsCode}${secCode}-${tail}`;
}
var MALE_FIRST_NAMES = [
  { bn: "\u0986\u09B0\u09BF\u09DF\u09BE\u09A8", en: "ARIYAN" },
  { bn: "\u099C\u09BE\u09DF\u09BE\u09A8", en: "ZAYAN" },
  { bn: "\u0986\u09B9\u09A8\u09BE\u09AB", en: "AHNAF" },
  { bn: "\u09B0\u09BE\u0987\u09DF\u09BE\u09A8", en: "RAIYAN" },
  { bn: "\u0987\u09B9\u09B8\u09BE\u09A8", en: "IHSAN" },
  { bn: "\u0986\u09AB\u09B0\u09BE\u09A8", en: "AFRAN" },
  { bn: "\u09A4\u09BE\u0993\u09B9\u09C0\u09A6", en: "TAWHID" },
  { bn: "\u09B8\u09BE\u09AB\u0993\u09DF\u09BE\u09A8", en: "SAFWAN" },
  { bn: "\u09AB\u09BE\u09B9\u09BF\u09AE", en: "FAHIM" },
  { bn: "\u09A8\u09BE\u09AB\u09BF\u09B8", en: "NAFIS" },
  { bn: "\u09A4\u09BE\u09A8\u09AD\u09C0\u09B0", en: "TANVIR" },
  { bn: "\u09A4\u09BE\u09B9\u09AE\u09BF\u09A6", en: "TAHMID" },
  { bn: "\u09B8\u09BE\u0995\u09BF\u09AC", en: "SAKIB" },
  { bn: "\u0986\u09B0\u09BF\u09AB\u09C1\u09B2", en: "ARIFUL" },
  { bn: "\u09A8\u09BE\u0988\u09AE\u09C1\u09B0", en: "NAIMUR" },
  { bn: "\u09B0\u09BE\u09AB\u09BF\u0989\u099C\u09CD\u099C\u09BE\u09AE\u09BE\u09A8", en: "RAFIUZZAMAN" },
  { bn: "\u09AE\u09C7\u09B9\u09C7\u09A6\u09C0", en: "MEHEDI" },
  { bn: "\u0986\u09AC\u09C0\u09B0", en: "ABIR" },
  { bn: "\u09B8\u09BE\u09AC\u09CD\u09AC\u09BF\u09B0", en: "SABBIR" },
  { bn: "\u09AB\u09BE\u09B0\u09B9\u09BE\u09A8", en: "FARHAN" },
  { bn: "\u09B0\u09BE\u0995\u09BF\u09AC\u09C1\u09B2", en: "RAKIBUL" },
  { bn: "\u09AE\u09C1\u09B6\u09AB\u09BF\u0995\u09C1\u09B0", en: "MUSHFIQUR" },
  { bn: "\u09A4\u09CC\u09B9\u09BF\u09A6\u09C1\u09B2", en: "TOWHIDUL" },
  { bn: "\u0986\u09B6\u09B0\u09BE\u09AB\u09C1\u09B2", en: "ASHRAFUL" },
  { bn: "\u09B9\u09BE\u09B8\u09BF\u09AC\u09C1\u09B2", en: "HASIBUL" },
  { bn: "\u0986\u09B0\u09BE\u09AB\u09BE\u09A4", en: "ARAFAT" },
  { bn: "\u099C\u09C1\u09AC\u09BE\u09AF\u09BC\u09C7\u09B0", en: "JUBAYER" },
  { bn: "\u0986\u09A6\u09A8\u09BE\u09A8", en: "ADNAN" },
  { bn: "\u09B6\u09BE\u09A6\u09AE\u09BE\u09A8", en: "SHADMAN" },
  { bn: "\u09AE\u09BE\u09B6\u09B0\u09BE\u09AB\u09BF", en: "MASHRAFI" }
];
var FEMALE_FIRST_NAMES = [
  { bn: "\u09AE\u09C1\u09A8\u09A4\u09BE\u09B9\u09BE", en: "MUNTAHA" },
  { bn: "\u09A4\u09BE\u09A8\u09BF\u09B6\u09BE", en: "TANISHA" },
  { bn: "\u09A8\u09C1\u09B8\u09BE\u0987\u09AC\u09BE", en: "NUSAIBA" },
  { bn: "\u09B8\u09BE\u09AC\u09BF\u09B9\u09BE", en: "SABIHA" },
  { bn: "\u09AE\u09C7\u09B9\u099C\u09BE\u09AC\u09BF\u09A8", en: "MEHZABIN" },
  { bn: "\u09A8\u09BE\u09AC\u09BF\u09B9\u09BE", en: "NABIHA" },
  { bn: "\u09A4\u09BE\u09B8\u09AB\u09BF\u09DF\u09BE", en: "TASFIYA" },
  { bn: "\u0986\u09B0\u09BF\u09AC\u09BE", en: "ARIBA" },
  { bn: "\u09B8\u09BE\u09A6\u09BF\u09DF\u09BE", en: "SADIA" },
  { bn: "\u09AE\u09BE\u09B2\u09BF\u09B9\u09BE", en: "MALIHA" },
  { bn: "\u09B0\u09BE\u0987\u09B8\u09BE", en: "RAISA" },
  { bn: "\u09AE\u09BE\u09B0\u09BF\u09AF\u09BC\u09BE", en: "MARIA" },
  { bn: "\u099C\u09BE\u09A8\u09CD\u09A8\u09BE\u09A4\u09C1\u09B2", en: "JANNATUL" },
  { bn: "\u09A4\u09BE\u09B8\u09A8\u09BF\u09AE", en: "TASNIM" },
  { bn: "\u09B8\u09C1\u09AE\u09BE\u0987\u09AF\u09BC\u09BE", en: "SUMAIYA" },
  { bn: "\u09A8\u09C1\u09B8\u09B0\u09BE\u09A4", en: "NUSRAT" },
  { bn: "\u09A4\u09BE\u09A8\u09B9\u09BE", en: "TANHA" },
  { bn: "\u09B2\u09BE\u09AE\u09BF\u09AF\u09BC\u09BE", en: "LAMIA" },
  { bn: "\u09AB\u09BE\u09B0\u09BF\u09B9\u09BE", en: "FARIHA" },
  { bn: "\u099C\u09BE\u09B0\u09BE", en: "ZARA" },
  { bn: "\u09B8\u09BF\u09A6\u09B0\u09BE\u09A4\u09C1\u09B2", en: "SIDRATUL" },
  { bn: "\u09B8\u09BE\u09AE\u09BF\u0995\u09BE", en: "SAMIKA" },
  { bn: "\u0986\u09AB\u09BF\u09AF\u09BC\u09BE", en: "AFIYA" },
  { bn: "\u09A4\u09BE\u09AC\u09BE\u09B8\u09B8\u09C1\u09AE", en: "TABASSUM" },
  { bn: "\u09B9\u09C1\u09AE\u09BE\u09AF\u09BC\u09B0\u09BE", en: "HUMAIRA" },
  { bn: "\u09A8\u09BE\u099C\u09BF\u09AB\u09BE", en: "NAZIFA" },
  { bn: "\u09B8\u09CB\u09B9\u09BE\u09A8\u09BE", en: "SOHANA" },
  { bn: "\u0985\u09A8\u09A8\u09CD\u09AF\u09BE", en: "ANANYA" },
  { bn: "\u09A4\u09BE\u09A8\u099C\u09BF\u09B2\u09BE", en: "TANJILA" },
  { bn: "\u09AE\u09BE\u0987\u09B6\u09BE", en: "MAISHA" }
];
var LAST_NAMES = [
  { bn: "\u0986\u09B9\u09AE\u09C7\u09A6", en: "AHMED" },
  { bn: "\u0987\u09B8\u09B2\u09BE\u09AE", en: "ISLAM" },
  { bn: "\u09B9\u09CB\u09B8\u09C7\u09A8", en: "HOSSAIN" },
  { bn: "\u09B0\u09B9\u09AE\u09BE\u09A8", en: "RAHMAN" },
  { bn: "\u09B9\u09BE\u09B8\u09BE\u09A8", en: "HASAN" },
  { bn: "\u099A\u09CC\u09A7\u09C1\u09B0\u09C0", en: "CHOWDHURY" },
  { bn: "\u0996\u09BE\u09A8", en: "KHAN" },
  { bn: "\u0995\u09B0\u09BF\u09AE", en: "KARIM" },
  { bn: "\u09AE\u09BE\u09B9\u09AE\u09C1\u09A6", en: "MAHMUD" },
  { bn: "\u09B9\u0995", en: "HAQUE" },
  { bn: "\u0986\u09B2\u09AE", en: "ALAM" },
  { bn: "\u09B8\u09BF\u09A6\u09CD\u09A6\u09BF\u0995", en: "SIDDIQUE" },
  { bn: "\u09B8\u09B0\u0995\u09BE\u09B0", en: "SARKER" },
  { bn: "\u0989\u09A6\u09CD\u09A6\u09BF\u09A8", en: "UDDIN" },
  { bn: "\u09A4\u09BE\u09B2\u09C1\u0995\u09A6\u09BE\u09B0", en: "TALUKDER" },
  { bn: "\u0995\u09AC\u09BF\u09B0", en: "KABIR" },
  { bn: "\u0986\u09B2\u09C0", en: "ALI" },
  { bn: "\u09AE\u09A8\u09CD\u09A1\u09B2", en: "MONDAL" }
];
var FEMALE_SURNAME_EXTRAS = [
  { bn: "\u0986\u0995\u09CD\u09A4\u09BE\u09B0", en: "AKTER" },
  { bn: "\u09B8\u09C1\u09B2\u09A4\u09BE\u09A8\u09BE", en: "SULTANA" },
  { bn: "\u099C\u09BE\u09B9\u09BE\u09A8", en: "JAHAN" },
  { bn: "\u09A4\u09BE\u09AC\u09BE\u09B8\u09B8\u09C1\u09AE", en: "TABASSUM" },
  { bn: "\u09A8\u09C2\u09B0", en: "NOOR" },
  { bn: "\u0986\u09AB\u09B0\u09BF\u09A8", en: "AFRIN" },
  { bn: "\u09AB\u09C7\u09B0\u09A6\u09CC\u09B8", en: "FERDOUS" },
  { bn: "\u0987\u09AF\u09BC\u09BE\u09B8\u09AE\u09BF\u09A8", en: "YASMIN" }
];
var FATHER_FIRST_NAMES = [
  { bn: "\u09AE\u09CB\u0983 \u09B0\u09BE\u09B6\u09C7\u09A6", en: "MD RASHED" },
  { bn: "\u09AE\u09CB\u0983 \u09B6\u09AB\u09BF\u0995\u09C1\u09B2", en: "MD SHAFIQUL" },
  { bn: "\u09AE\u09CB\u0983 \u09A8\u09BE\u099C\u09AE\u09C1\u09B2", en: "MD NAZMUL" },
  { bn: "\u09AE\u09CB\u0983 \u09AE\u09BE\u09B9\u09AE\u09C1\u09A6\u09C1\u09B2", en: "MD MAHMUDUL" },
  { bn: "\u09AE\u09CB\u0983 \u09A4\u09BE\u09B0\u09C7\u0995", en: "MD TAREK" },
  { bn: "\u09AE\u09CB\u0983 \u099C\u09BE\u09B9\u09BE\u0999\u09CD\u0997\u09C0\u09B0", en: "MD JAHANGIR" },
  { bn: "\u09AE\u09CB\u0983 \u09AE\u09B6\u09BF\u0989\u09B0", en: "MD MOSHIUR" },
  { bn: "\u09AE\u09CB\u0983 \u09B9\u09BE\u09AC\u09BF\u09AC\u09C1\u09B0", en: "MD HABIBUR" },
  { bn: "\u09AE\u09CB\u0983 \u09B0\u09C7\u099C\u09BE\u0989\u09B2", en: "MD REZAUL" },
  { bn: "\u09AE\u09CB\u0983 \u0986\u099C\u09BF\u099C\u09C1\u09B2", en: "MD AZIZUL" },
  { bn: "\u09AE\u09CB\u0983 \u0987\u0995\u09AC\u09BE\u09B2", en: "MD IQBAL" },
  { bn: "\u09AE\u09CB\u0983 \u09A8\u099C\u09B0\u09C1\u09B2", en: "MD NAZRUL" },
  { bn: "\u09AE\u09CB\u0983 \u09B8\u09BE\u09A6\u09BF\u0995\u09C1\u09B0", en: "MD SADIKUR" },
  { bn: "\u09AE\u09CB\u0983 \u0987\u09AE\u09B0\u09BE\u09A8", en: "MD IMRAN" },
  { bn: "\u09AE\u09CB\u0983 \u0995\u09BE\u09AE\u09B0\u09C1\u09B2", en: "MD KAMRUL" },
  { bn: "\u09AE\u09CB\u0983 \u09B0\u09AB\u09BF\u0995\u09C1\u09B2", en: "MD RAFIQUL" },
  { bn: "\u09AE\u09CB\u0983 \u09AE\u09BF\u099C\u09BE\u09A8\u09C1\u09B0", en: "MD MIZANUR" },
  { bn: "\u09AE\u09CB\u0983 \u0986\u09A8\u09CB\u09AF\u09BC\u09BE\u09B0", en: "MD ANOWAR" },
  { bn: "\u09AE\u09CB\u0983 \u09A6\u09C7\u09B2\u09CB\u09AF\u09BC\u09BE\u09B0", en: "MD DELOWAR" },
  { bn: "\u09AE\u09CB\u0983 \u09AE\u09A8\u09BF\u09B0\u09C1\u09B2", en: "MD MONIRUL" },
  { bn: "\u09AE\u09CB\u0983 \u09AE\u09BE\u09B9\u09AC\u09C1\u09AC\u09C1\u09B0", en: "MD MAHBUBUR" },
  { bn: "\u09AE\u09CB\u0983 \u09B6\u09B9\u09C0\u09A6\u09C1\u09B2", en: "MD SHAHIDUL" },
  { bn: "\u09AE\u09CB\u0983 \u09B6\u09BE\u09AE\u09B8\u09C1\u09B2", en: "MD SHAMSUL" },
  { bn: "\u09AE\u09CB\u0983 \u09AB\u09BF\u09B0\u09CB\u099C", en: "MD FIROZ" }
];
var MOTHER_NAMES = [
  { bn: "\u09B8\u09BE\u09A6\u09BF\u09AF\u09BC\u09BE \u0986\u09AB\u09B0\u09BF\u09A8", en: "SADIA AFRIN" },
  { bn: "\u09AB\u09BE\u09B0\u099C\u09BE\u09A8\u09BE \u0987\u09AF\u09BC\u09BE\u09B8\u09AE\u09BF\u09A8", en: "FARZANA YASMIN" },
  { bn: "\u09A4\u09BE\u09B9\u09AE\u09BF\u09A8\u09BE \u0986\u0995\u09CD\u09A4\u09BE\u09B0", en: "TAHMINA AKTER" },
  { bn: "\u09A8\u09C2\u09B0\u099C\u09BE\u09B9\u09BE\u09A8 \u09AC\u09C7\u0997\u09AE", en: "NURJAHAN BEGUM" },
  { bn: "\u09B6\u09BE\u09B9\u09BE\u09A8\u09BE \u09AA\u09BE\u09B0\u09AD\u09C0\u09A8", en: "SHAHANA PARVIN" },
  { bn: "\u09B0\u09CB\u0995\u09B8\u09BE\u09A8\u09BE \u0986\u0995\u09CD\u09A4\u09BE\u09B0", en: "ROKSANA AKTER" },
  { bn: "\u09AB\u09B0\u09BF\u09A6\u09BE \u0987\u09AF\u09BC\u09BE\u09B8\u09AE\u09BF\u09A8", en: "FARIDA YASMIN" },
  { bn: "\u09A8\u09BE\u09B8\u09B0\u09BF\u09A8 \u09B8\u09C1\u09B2\u09A4\u09BE\u09A8\u09BE", en: "NASRIN SULTANA" },
  { bn: "\u09B8\u09C7\u09B2\u09BF\u09A8\u09BE \u09AC\u09C7\u0997\u09AE", en: "SELINA BEGUM" },
  { bn: "\u09AE\u09BE\u09B9\u09AB\u09C1\u099C\u09BE \u0996\u09BE\u09A4\u09C1\u09A8", en: "MAHFUZA KHATUN" },
  { bn: "\u09B0\u09C7\u09B9\u09BE\u09A8\u09BE \u0986\u0995\u09CD\u09A4\u09BE\u09B0", en: "REHANA AKTER" },
  { bn: "\u09B6\u09BE\u09B0\u09AE\u09BF\u09A8 \u09B8\u09C1\u09B2\u09A4\u09BE\u09A8\u09BE", en: "SHARMIN SULTANA" },
  { bn: "\u09A8\u09BF\u09B2\u09C1\u09AB\u09BE\u09B0 \u0987\u09AF\u09BC\u09BE\u09B8\u09AE\u09BF\u09A8", en: "NILUFAR YASMIN" },
  { bn: "\u09B0\u09C1\u09AC\u09BF\u09A8\u09BE \u09AC\u09C7\u0997\u09AE", en: "RUBINA BEGUM" },
  { bn: "\u0986\u09AB\u09B0\u09CB\u099C\u09BE \u0996\u09BE\u09A4\u09C1\u09A8", en: "AFROZA KHATUN" },
  { bn: "\u09B8\u09BE\u09B2\u09AE\u09BE \u0986\u0995\u09CD\u09A4\u09BE\u09B0", en: "SALMA AKTER" },
  { bn: "\u09A4\u09BE\u09A8\u09BF\u09AF\u09BC\u09BE \u09B0\u09B9\u09AE\u09BE\u09A8", en: "TANIA RAHMAN" },
  { bn: "\u09B9\u09BE\u09B8\u09BF\u09A8\u09BE \u09AC\u09C7\u0997\u09AE", en: "HASINA BEGUM" },
  { bn: "\u09AE\u09C7\u09B9\u09C7\u09B0\u09C1\u09A8 \u09A8\u09C7\u09B8\u09BE", en: "MEHERUN NESA" },
  { bn: "\u09B6\u09BF\u09B0\u09BF\u09A8 \u0986\u0995\u09CD\u09A4\u09BE\u09B0", en: "SHIRIN AKTER" }
];
var BIRTH_PLACES = [
  { bn: "\u09A2\u09BE\u0995\u09BE, \u09AC\u09BE\u0982\u09B2\u09BE\u09A6\u09C7\u09B6", en: "Dhaka, Bangladesh", upazila: "Mirpur", dist: "Dhaka" },
  { bn: "\u09B0\u09BE\u099C\u09B6\u09BE\u09B9\u09C0, \u09AC\u09BE\u0982\u09B2\u09BE\u09A6\u09C7\u09B6", en: "Rajshahi, Bangladesh", upazila: "Boalia", dist: "Rajshahi" },
  { bn: "\u099A\u099F\u09CD\u099F\u0997\u09CD\u09B0\u09BE\u09AE, \u09AC\u09BE\u0982\u09B2\u09BE\u09A6\u09C7\u09B6", en: "Chattogram, Bangladesh", upazila: "Panchlaish", dist: "Chattogram" },
  { bn: "\u09A8\u0993\u0997\u09BE\u0981, \u09AC\u09BE\u0982\u09B2\u09BE\u09A6\u09C7\u09B6", en: "Naogaon, Bangladesh", upazila: "Naogaon Sadar", dist: "Naogaon" },
  { bn: "\u09AC\u0997\u09C1\u09A1\u09BC\u09BE, \u09AC\u09BE\u0982\u09B2\u09BE\u09A6\u09C7\u09B6", en: "Bogura, Bangladesh", upazila: "Bogura Sadar", dist: "Bogura" },
  { bn: "\u09B8\u09BF\u09B2\u09C7\u099F, \u09AC\u09BE\u0982\u09B2\u09BE\u09A6\u09C7\u09B6", en: "Sylhet, Bangladesh", upazila: "Sylhet Sadar", dist: "Sylhet" },
  { bn: "\u0996\u09C1\u09B2\u09A8\u09BE, \u09AC\u09BE\u0982\u09B2\u09BE\u09A6\u09C7\u09B6", en: "Khulna, Bangladesh", upazila: "Sonadanga", dist: "Khulna" },
  { bn: "\u0995\u09C1\u09AE\u09BF\u09B2\u09CD\u09B2\u09BE, \u09AC\u09BE\u0982\u09B2\u09BE\u09A6\u09C7\u09B6", en: "Cumilla, Bangladesh", upazila: "Cumilla Sadar", dist: "Cumilla" },
  { bn: "\u09AE\u09AF\u09BC\u09AE\u09A8\u09B8\u09BF\u0982\u09B9, \u09AC\u09BE\u0982\u09B2\u09BE\u09A6\u09C7\u09B6", en: "Mymensingh, Bangladesh", upazila: "Mymensingh Sadar", dist: "Mymensingh" },
  { bn: "\u09B0\u0982\u09AA\u09C1\u09B0, \u09AC\u09BE\u0982\u09B2\u09BE\u09A6\u09C7\u09B6", en: "Rangpur, Bangladesh", upazila: "Rangpur Sadar", dist: "Rangpur" },
  { bn: "\u09AF\u09B6\u09CB\u09B0, \u09AC\u09BE\u0982\u09B2\u09BE\u09A6\u09C7\u09B6", en: "Jashore, Bangladesh", upazila: "Jashore Sadar", dist: "Jashore" },
  { bn: "\u09AA\u09BE\u09AC\u09A8\u09BE, \u09AC\u09BE\u0982\u09B2\u09BE\u09A6\u09C7\u09B6", en: "Pabna, Bangladesh", upazila: "Pabna Sadar", dist: "Pabna" }
];
var STREET_AREAS = [
  "Station Road, Ward-04",
  "College Para, Ward-02",
  "Kazi Nazrul Sarani, Ward-05",
  "Shapla Chattar, Ward-03",
  "Main Road, Sadar",
  "Hospital Road, Ward-07",
  "Bazar Road, Ward-01",
  "School Lane, Ward-06",
  "Green Road, Ward-08",
  "Uposhohor Sector-2"
];
var VILLAGES = [
  "Shibgach",
  "Kaligram",
  "Modhupur",
  "Charghat",
  "Shantahar",
  "Gobindapur",
  "Kazipur",
  "Chakla",
  "Rampur",
  "Sonapur"
];
var PHONE_PREFIXES = ["017", "018", "019", "016", "015", "013"];
var CLASS_BIRTH_YEAR_BY_NAME = {
  "\u09AA\u09CD\u09B2\u09C7": 2021,
  "\u09A8\u09BE\u09B0\u09CD\u09B8\u09BE\u09B0\u09BF": 2020,
  "\u0995\u09C7\u099C\u09BF": 2019,
  "\u09AA\u09CD\u09B0\u09A5\u09AE": 2018,
  "\u09A6\u09CD\u09AC\u09BF\u09A4\u09C0\u09AF\u09BC": 2017,
  "\u09A4\u09C3\u09A4\u09C0\u09AF\u09BC": 2016,
  "\u099A\u09A4\u09C1\u09B0\u09CD\u09A5": 2015,
  "\u09AA\u099E\u09CD\u099A\u09AE": 2014,
  "\u09B7\u09B7\u09CD\u09A0": 2013,
  "\u09B8\u09AA\u09CD\u09A4\u09AE": 2012,
  "\u0985\u09B7\u09CD\u099F\u09AE": 2011,
  "\u09A8\u09AC\u09AE": 2010,
  "\u09A6\u09B6\u09AE": 2009,
  "\u098F\u0995\u09BE\u09A6\u09B6": 2008,
  "\u09A6\u09CD\u09AC\u09BE\u09A6\u09B6": 2007
};
function makeSeedCostItems(sid, costTypes, paidTotal) {
  let rem = +paidTotal || 0;
  return (costTypes || []).map((t) => {
    const amt = +t.amount || 0;
    const pay = Math.min(amt, rem);
    rem -= pay;
    return {
      id: `${sid}-${t.id}`,
      studentId: sid,
      costTypeId: t.id,
      name: t.name,
      amount: amt,
      paid: pay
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
  existingUserIds
}) {
  const isFemale = (cIdx + sIdx + slotIdx) % 2 === 1;
  const fPool = isFemale ? FEMALE_FIRST_NAMES : MALE_FIRST_NAMES;
  const first = fPool[(cIdx * 7 + sIdx * 11 + slotIdx * 3 + seq) % fPool.length];
  const last = LAST_NAMES[(cIdx * 5 + sIdx * 9 + slotIdx * 7) % LAST_NAMES.length];
  const extraLast = isFemale && slotIdx % 3 === 1 ? FEMALE_SURNAME_EXTRAS[(cIdx + sIdx + slotIdx) % FEMALE_SURNAME_EXTRAS.length] : null;
  const stuNameBn = `${first.bn} ${extraLast ? extraLast.bn : last.bn}`;
  const stuNameEn = `${first.en} ${extraLast ? extraLast.en : last.en}`;
  const fatherFirst = FATHER_FIRST_NAMES[(cIdx * 13 + sIdx * 5 + slotIdx * 3) % FATHER_FIRST_NAMES.length];
  const fatherNameBn = `${fatherFirst.bn} ${last.bn}`;
  const fatherNameEn = `${fatherFirst.en} ${last.en}`;
  const mother = MOTHER_NAMES[(cIdx * 9 + sIdx * 7 + slotIdx * 5) % MOTHER_NAMES.length];
  const motherNameBn = mother.bn;
  const motherNameEn = mother.en;
  const birthYear = CLASS_BIRTH_YEAR_BY_NAME[clsName] || Math.max(2007, 2021 - cIdx);
  const birthMonth = String((cIdx + sIdx * 3 + slotIdx * 5) % 12 + 1).padStart(2, "0");
  const birthDay = String((cIdx * 2 + sIdx * 7 + slotIdx * 3) % 27 + 1).padStart(2, "0");
  const dob = `${birthYear}-${birthMonth}-${birthDay}`;
  const place = BIRTH_PLACES[(cIdx * 3 + sIdx + slotIdx) % BIRTH_PLACES.length];
  const area = STREET_AREAS[(cIdx + sIdx * 2 + slotIdx) % STREET_AREAS.length];
  const vill = VILLAGES[(cIdx * 2 + sIdx + slotIdx * 3) % VILLAGES.length];
  const houseNo = 10 + (seq * 3 + slotIdx * 5) % 85;
  const presentAddress = `House ${houseNo}, ${area}, ${place.dist}`;
  const permanentAddressEn = `Vill: ${vill}, Post: ${place.upazila}, Upazila: ${place.upazila}, ${place.dist}`;
  const phPrefix = PHONE_PREFIXES[(seq + slotIdx) % PHONE_PREFIXES.length];
  const phMid = String(11 + (cIdx * 7 + sIdx * 13 + slotIdx * 3) % 88).padStart(2, "0");
  const phTail = String(1e5 + (seq * 7919 + slotIdx * 131 + cIdx * 97) % 899999).padStart(6, "0");
  const phone = `${phPrefix}${phMid}-${phTail}`;
  const paymentMethod = "";
  const paymentAccount = "";
  const paymentTxId = "";
  const paidRaw = 0;
  const admDay = String(5 + (cIdx + sIdx + slotIdx * 2) % 21).padStart(2, "0");
  const admDate = `${year}-01-${admDay}`;
  let sid = `stu-${year}-${cIdx + 1}-${sIdx + 1}-${roll}`;
  while (existingIds.has(sid)) sid += `-${seq}`;
  existingIds.add(sid);
  let admId = `adm-${year}-${cIdx + 1}-${sIdx + 1}-${roll}`;
  while (existingAdmIds.has(admId)) admId += `-${seq}`;
  existingAdmIds.add(admId);
  let suffixNum = (cIdx * 300 + sIdx * 100 + roll * 7 + 1e3) % 9e3 + 1e3;
  let studentUserId = buildStudentUserId(year, clsName, secName, String(suffixNum));
  while (existingUserIds.has(studentUserId)) {
    suffixNum = (suffixNum - 1e3 + 1) % 9e3 + 1e3;
    studentUserId = buildStudentUserId(year, clsName, secName, String(suffixNum));
  }
  existingUserIds.add(studentUserId);
  const costItems = makeSeedCostItems(sid, costTypes, paidRaw);
  const tot = sumCostItems(costItems);
  const paymentLogs = [];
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
    nationality: "\u09AC\u09BE\u0982\u09B2\u09BE\u09A6\u09C7\u09B6\u09C0 (Bangladeshi)",
    fatherNationality: "\u09AC\u09BE\u0982\u09B2\u09BE\u09A6\u09C7\u09B6\u09C0 (Bangladeshi)",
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
    paymentReceiptUrl: ""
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
    nationality: "\u09AC\u09BE\u0982\u09B2\u09BE\u09A6\u09C7\u09B6\u09C0 (Bangladeshi)",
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
    studentUserId
  };
  return { student, admission, costItems, paymentLogs };
}
function defaultSectionsForClassRecord(c) {
  if (c && Array.isArray(c.sectionDetails) && c.sectionDetails.length > 0) {
    return c.sectionDetails.map((s, idx) => ({
      name: String(s && s.name || idx + 1).trim(),
      capacity: +(s && s.capacity || 0),
      ...s && s.hidden ? { hidden: true } : {}
    }));
  }
  const clsName = String(c && c.name || "").trim();
  const isGroup = ["\u09A8\u09AC\u09AE", "\u09A6\u09B6\u09AE", "\u098F\u0995\u09BE\u09A6\u09B6", "\u09A6\u09CD\u09AC\u09BE\u09A6\u09B6"].includes(clsName);
  const defs = isGroup ? ["\u09B8\u09BE\u0987\u09A8\u09CD\u09B8", "\u0987\u0995\u09AE\u09BE\u09B0\u09CD\u09B8", "\u09AE\u09BE\u09A8\u09AC\u09BF\u0995"] : ["\u0995", "\u0996", "\u0997"];
  const names = String(c && c.sections || defs.join(", ")).split(",").map((x) => x.trim()).filter(Boolean);
  const totalCap = +(c && c.capacity) || 0;
  const perCap = names.length ? Math.round(totalCap / names.length) : totalCap;
  return (names.length ? names : defs).map((nm) => ({ name: nm, capacity: perCap || 30 }));
}
function studentHasCompleteFullInfo(stu, adm) {
  const src = adm || stu || {};
  return Boolean(
    src && String(src.name || "").trim() && String(src.dob || "").trim() && String(src.fatherName || "").trim() && String(src.motherName || "").trim() && String(src.presentAddress || src.address || "").trim()
  );
}
function buildTenFullInfoStudentsData({
  classes,
  costTypes,
  existingStudents = [],
  existingAdmissions = [],
  existingStudentCosts = [],
  existingPaymentHistory = [],
  targetYear = "2026",
  perSectionTarget = 10,
  useCapacity = false,
  preserveOnlyComplete = false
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
    const admById = /* @__PURE__ */ new Map();
    const admByLinked = /* @__PURE__ */ new Map();
    rawAdms.forEach((a) => {
      if (!a) return;
      if (a.id) admById.set(String(a.id), a);
      if (a.linkedStudentId) admByLinked.set(String(a.linkedStudentId), a);
    });
    const isCompleteStu = (s) => {
      if (!s) return false;
      const linkedAdm = s.admissionId && admById.get(String(s.admissionId)) || admByLinked.get(String(s.id)) || null;
      return Boolean(linkedAdm && linkedAdm.status === "approved" && studentHasCompleteFullInfo(s, linkedAdm));
    };
    keptStudents = rawStus.filter(isCompleteStu);
    const keptStuIds = new Set(keptStudents.map((s) => String(s.id)));
    const keptAdmIds = new Set(keptStudents.map((s) => String(s.admissionId || "")).filter(Boolean));
    keptAdmissions = rawAdms.filter((a) => {
      if (!a) return false;
      const aYr = String(a.year || (a.date ? String(a.date).slice(0, 4) : yr));
      if (aYr !== yr) return true;
      if (a.status === "pending") return true;
      return keptAdmIds.has(String(a.id)) || a.linkedStudentId && keptStuIds.has(String(a.linkedStudentId));
    });
    keptCosts = keptCosts.filter((c) => c && keptStuIds.has(String(c.studentId)));
    keptHistory = keptHistory.filter((h) => h && keptStuIds.has(String(h.studentId)));
  }
  const existingIds = new Set(keptStudents.map((s) => String(s.id)));
  const existingAdmIds = new Set(keptAdmissions.map((a) => String(a.id)));
  const existingUserIds = /* @__PURE__ */ new Set([
    ...keptStudents.map((s) => String(s.studentUserId || "")).filter(Boolean),
    ...keptAdmissions.map((a) => String(a.studentUserId || "")).filter(Boolean)
  ]);
  let seq = keptStudents.length;
  (classes || []).forEach((clsRec, cIdx) => {
    if (!clsRec || clsRec.hidden) return;
    const clsName = clsRec.name;
    const secs = defaultSectionsForClassRecord(clsRec);
    secs.forEach((sec, sIdx) => {
      if (!sec || sec.hidden) return;
      const targetCount = useCapacity ? Math.max(perSectionTarget, +sec.capacity || 0) : perSectionTarget;
      const inSec = keptStudents.filter((s) => s.cls === clsName && (s.section || "\u0995") === sec.name);
      const usedRolls = new Set(inSec.map((s) => +s.roll || 0).filter((r) => r > 0));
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
          existingUserIds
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
    paymentHistory: keptHistory
  };
}
function yearSnapshotNeeds2026TenFullInfoSeed(snap, classesFallback = []) {
  const s = snap && typeof snap === "object" ? snap : {};
  if (s.seed2026Done === true || s._userModified2026 === true) return false;
  const clsList = Array.isArray(s.classes) && s.classes.length ? s.classes : classesFallback;
  if (!clsList || !clsList.length) return false;
  const stus = Array.isArray(s.students) ? s.students : [];
  const adms = Array.isArray(s.admissions) ? s.admissions : [];
  const admById = /* @__PURE__ */ new Map();
  const admByLinked = /* @__PURE__ */ new Map();
  adms.forEach((a) => {
    if (!a) return;
    if (a.id) admById.set(String(a.id), a);
    if (a.linkedStudentId) admByLinked.set(String(a.linkedStudentId), a);
  });
  for (const clsRec of clsList) {
    const secs = defaultSectionsForClassRecord(clsRec);
    for (const sec of secs) {
      const completeInSec = stus.filter((st) => {
        if (!st || st.cls !== clsRec.name || (st.section || "\u0995") !== sec.name) return false;
        const linkedAdm = st.admissionId && admById.get(String(st.admissionId)) || admByLinked.get(String(st.id)) || null;
        return Boolean(linkedAdm && linkedAdm.status === "approved" && studentHasCompleteFullInfo(st, linkedAdm));
      });
      if (completeInSec.length < 10) return true;
    }
  }
  return false;
}

// supabaseSync.ts
function loadDotEnvFile(envFilePath) {
  try {
    if (!fs.existsSync(envFilePath)) return;
    const raw = fs.readFileSync(envFilePath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (val.startsWith('"') && val.endsWith('"') || val.startsWith("'") && val.endsWith("'")) {
        val = val.slice(1, -1);
      }
      if (key && !process.env[key]) {
        process.env[key] = val;
      }
    }
  } catch {
  }
}
var STORAGE_BUCKET = "school-media";
var MAX_MEDIA_BYTES = 50 * 1024 * 1024;
var ALLOWED_MEDIA_MIME = {
  "image/jpeg": { ext: "jpg", type: "photo" },
  "image/jpg": { ext: "jpg", type: "photo" },
  "image/png": { ext: "png", type: "photo" },
  "image/webp": { ext: "webp", type: "photo" },
  "image/gif": { ext: "gif", type: "photo" },
  "image/x-icon": { ext: "ico", type: "photo" },
  "image/vnd.microsoft.icon": { ext: "ico", type: "photo" },
  "application/pdf": { ext: "pdf", type: "document" },
  "video/mp4": { ext: "mp4", type: "video" },
  "video/webm": { ext: "webm", type: "video" },
  "video/ogg": { ext: "ogv", type: "video" },
  "video/quicktime": { ext: "mov", type: "video" }
};
var cachedClient = null;
var realtimeConnected = false;
var sseClients = /* @__PURE__ */ new Set();
var heartbeatTimer = null;
function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || "").trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || "").trim();
  return {
    url,
    key,
    configured: Boolean(url && key)
  };
}
function getSupabaseClient() {
  const { url, key, configured } = getSupabaseConfig();
  if (!configured) return null;
  if (!cachedClient) {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      },
      realtime: {
        params: {
          eventsPerSecond: 5
        }
      }
    });
  }
  return cachedClient;
}
function isSchemaMissingError(err) {
  if (!err || typeof err !== "object") return false;
  const e = err;
  const code = String(e.code || "");
  const msg = String(e.message || "").toLowerCase();
  return code === "42P01" || code === "42703" || code === "PGRST205" || code === "PGRST204" || msg.includes("does not exist") || msg.includes("could not find the table") || msg.includes("schema cache");
}
async function fetchAllRows(client, table, selectCols = "*", orderCol = "id") {
  const pageSize = 1e3;
  const all = [];
  let from = 0;
  while (true) {
    let q = client.from(table).select(selectCols).range(from, from + pageSize - 1);
    if (orderCol) {
      q = q.order(orderCol, { ascending: true });
    }
    const { data, error } = await q;
    if (error) return { rows: all, error };
    const chunk = data || [];
    all.push(...chunk);
    if (chunk.length < pageSize) break;
    from += pageSize;
  }
  return { rows: all, error: null };
}
async function upsertInChunks(client, table, rows, chunkSize = 500) {
  if (!rows.length) return;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const { error } = await client.from(table).upsert(chunk, { onConflict: "id" });
    if (error) throw error;
  }
}
async function deleteIdsInChunks(client, table, ids, chunkSize = 200) {
  const cleanIds = ids.map((x) => String(x || "").trim()).filter(Boolean);
  if (!cleanIds.length) return;
  for (let i = 0; i < cleanIds.length; i += chunkSize) {
    const chunk = cleanIds.slice(i, i + chunkSize);
    const { error } = await client.from(table).delete().in("id", chunk);
    if (error) throw error;
  }
}
function mapSettingsFromDb(row) {
  if (!row) return null;
  return {
    name: String(row.name || "\u0986\u09AE\u09BE\u09B0 \u09B8\u09CD\u0995\u09C1\u09B2"),
    motto: String(row.motto || "\u099C\u09CD\u099E\u09BE\u09A8\u09C7\u0987 \u0986\u09B2\u09CB, \u099A\u09B0\u09BF\u09A4\u09CD\u09B0\u09C7\u0987 \u09B6\u0995\u09CD\u09A4\u09BF"),
    established: String(row.established || ""),
    address: String(row.address || "\u09AE\u09C7\u0987\u09A8 \u09B0\u09CB\u09A1, \u09B8\u09A6\u09B0 \u0989\u09AA\u099C\u09C7\u09B2\u09BE"),
    phone: String(row.phone || ""),
    email: String(row.email || ""),
    showYearlyCostAtAdmission: row.show_yearly_cost_at_admission !== false,
    principalName: String(row.principal_name || ""),
    principalPhone: String(row.principal_phone || ""),
    idLogo: String(row.id_logo || ""),
    principalSignature: String(row.principal_signature || ""),
    principalMsg: String(row.principal_msg || ""),
    fb: String(row.fb || ""),
    yt: String(row.yt || ""),
    ig: String(row.ig || "")
  };
}
function mapSettingsToDb(s) {
  return {
    id: "main",
    name: String(s.name || "\u0986\u09AE\u09BE\u09B0 \u09B8\u09CD\u0995\u09C1\u09B2"),
    motto: String(s.motto || ""),
    established: String(s.established || ""),
    address: String(s.address || ""),
    phone: String(s.phone || ""),
    email: String(s.email || ""),
    show_yearly_cost_at_admission: s.showYearlyCostAtAdmission !== false,
    principal_name: String(s.principalName || ""),
    principal_phone: String(s.principalPhone || ""),
    id_logo: String(s.idLogo || ""),
    principal_signature: String(s.principalSignature || ""),
    principal_msg: String(s.principalMsg || ""),
    fb: String(s.fb || ""),
    yt: String(s.yt || ""),
    ig: String(s.ig || ""),
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  };
}
function assembleClassesFromDb(classesRows, sectionRows, boardBookRows, extraActRows) {
  const secByCls = /* @__PURE__ */ new Map();
  for (const r of sectionRows) {
    const cid = String(r.class_id || "");
    if (!cid) continue;
    if (!secByCls.has(cid)) secByCls.set(cid, []);
    secByCls.get(cid).push(r);
  }
  const bbByCls = /* @__PURE__ */ new Map();
  for (const r of boardBookRows) {
    const cid = String(r.class_id || "");
    if (!cid) continue;
    if (!bbByCls.has(cid)) bbByCls.set(cid, []);
    bbByCls.get(cid).push(r);
  }
  const eaByCls = /* @__PURE__ */ new Map();
  for (const r of extraActRows) {
    const cid = String(r.class_id || "");
    if (!cid) continue;
    if (!eaByCls.has(cid)) eaByCls.set(cid, []);
    eaByCls.get(cid).push(r);
  }
  return classesRows.slice().sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0)).map((c) => {
    const cid = String(c.id || "");
    const secs = (secByCls.get(cid) || []).slice().sort((a, b) => String(a.id || "").localeCompare(String(b.id || ""))).map((s) => {
      const item = {
        name: String(s.section_name || ""),
        room: String(s.room_no || ""),
        capacity: Number(s.seat_capacity || 0)
      };
      if (Array.isArray(s.subjects)) {
        item.subjects = s.subjects;
      }
      return item;
    });
    const bbooks = (bbByCls.get(cid) || []).slice().sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0)).map((b) => ({
      group: String(b.book_group || "\u09B8\u09BE\u09A7\u09BE\u09B0\u09A3"),
      title: String(b.title || "")
    }));
    let extraActivities = [];
    if (Array.isArray(c.extra_activities) && c.extra_activities.length > 0) {
      extraActivities = c.extra_activities.map((x) => String(x || "")).filter(Boolean);
    } else {
      extraActivities = (eaByCls.get(cid) || []).slice().sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0)).map((e) => String(e.title || "")).filter(Boolean);
    }
    return {
      id: cid,
      name: String(c.name || ""),
      sections: secs.length ? secs.map((s) => s.name).join(", ") : String(c.sections || ""),
      room: secs.length ? secs.map((s) => s.room).join(", ") : String(c.room || ""),
      capacity: secs.length ? secs.reduce((sum, s) => sum + Number(s.capacity || 0), 0) : Number(c.capacity || 0),
      sectionDetails: secs.length ? secs : void 0,
      boardBooks: bbooks.length ? bbooks : void 0,
      extraActivities
    };
  });
}
var ENCODED_LINK_MARKER = "\n__LINK__:";
function sanitizeExternalLink(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!/^https?:\/\//i.test(trimmed)) return "";
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.toString().slice(0, 600) : "";
  } catch {
    return "";
  }
}
function splitEncodedLink(rawText) {
  const s = String(rawText || "");
  const idx = s.lastIndexOf(ENCODED_LINK_MARKER);
  if (idx < 0) return { text: s, linkUrl: "" };
  const candidate = s.slice(idx + ENCODED_LINK_MARKER.length).trim();
  const cleanLink = sanitizeExternalLink(candidate);
  if (!cleanLink) return { text: s, linkUrl: "" };
  return { text: s.slice(0, idx), linkUrl: cleanLink };
}
function joinEncodedLink(text, linkUrl, maxTextLen = 2e3) {
  const base = String(text || "").slice(0, maxTextLen);
  const cleanLink = sanitizeExternalLink(linkUrl);
  return cleanLink ? `${base}${ENCODED_LINK_MARKER}${cleanLink}` : base;
}
function mapMediaFromDb(r) {
  const { text, linkUrl } = splitEncodedLink(r.description);
  const directLink = sanitizeExternalLink(r.link_url) || linkUrl;
  return {
    id: String(r.id || ""),
    title: String(r.title || ""),
    mediaType: r.media_type === "video" ? "video" : "photo",
    category: String(r.category || "\u0997\u09CD\u09AF\u09BE\u09B2\u09BE\u09B0\u09BF"),
    fileUrl: String(r.file_url || ""),
    storagePath: String(r.storage_path || ""),
    description: text,
    ...directLink ? { linkUrl: directLink } : {},
    createdAt: String(r.created_at || "")
  };
}
async function getSupabaseStatus() {
  const cfg = getSupabaseConfig();
  if (!cfg.configured) {
    return {
      configured: false,
      schemaReady: false,
      storageReady: false,
      realtimeConnected: false,
      studentCount: 0,
      mediaCount: 0,
      message: "SUPABASE_URL \u09AC\u09BE SUPABASE_PUBLISHABLE_KEY \u09B8\u09C7\u099F \u0995\u09B0\u09BE \u09A8\u09C7\u0987\u0964"
    };
  }
  const client = getSupabaseClient();
  let schemaReady = false;
  let studentCount = 0;
  let mediaCount = 0;
  let storageReady = false;
  let message = "Supabase \u09B8\u0982\u09AF\u09C1\u0995\u09CD\u09A4 \u0986\u099B\u09C7\u0964";
  try {
    const [settingsRes, studentsRes, mediaRes, bucketRes] = await Promise.all([
      client.from("school_settings").select("id", { count: "exact", head: true }),
      client.from("students").select("id", { count: "exact", head: true }),
      client.from("school_media").select("id", { count: "exact", head: true }),
      client.storage.getBucket(STORAGE_BUCKET).catch((err) => ({ error: err }))
    ]);
    if (!settingsRes.error && !studentsRes.error && !mediaRes.error) {
      schemaReady = true;
      studentCount = studentsRes.count || 0;
      mediaCount = mediaRes.count || 0;
    } else {
      const firstErr = settingsRes.error || studentsRes.error || mediaRes.error;
      message = isSchemaMissingError(firstErr) ? "Supabase-\u098F \u09B8\u0982\u09AF\u09CB\u0997 \u0986\u099B\u09C7, \u09A4\u09AC\u09C7 SQL \u09B8\u09CD\u0995\u09BF\u09AE\u09BE (\u099F\u09C7\u09AC\u09BF\u09B2\u09B8\u09AE\u09C2\u09B9) \u098F\u0996\u09A8\u0993 \u09B0\u09BE\u09A8 \u0995\u09B0\u09BE \u09B9\u09AF\u09BC\u09A8\u09BF\u0964 supabase.sql \u099A\u09BE\u09B2\u09BE\u09A8\u0964" : String(firstErr?.message || "\u099F\u09C7\u09AC\u09BF\u09B2 \u09AF\u09BE\u099A\u09BE\u0987 \u09AC\u09CD\u09AF\u09B0\u09CD\u09A5 \u09B9\u09AF\u09BC\u09C7\u099B\u09C7\u0964");
    }
    if (!bucketRes?.error) {
      storageReady = true;
    } else if (schemaReady) {
      const { error: listErr } = await client.storage.from(STORAGE_BUCKET).list("", { limit: 1 });
      storageReady = !listErr;
    }
  } catch (err) {
    message = String(err?.message || "Supabase \u09AF\u09BE\u099A\u09BE\u0987 \u09AC\u09CD\u09AF\u09B0\u09CD\u09A5 \u09B9\u09AF\u09BC\u09C7\u099B\u09C7\u0964");
  }
  return {
    configured: true,
    schemaReady,
    storageReady,
    realtimeConnected,
    studentCount,
    mediaCount,
    message
  };
}
async function loadPublicSnapshot() {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, configured: false, schemaReady: false, data: null };
  }
  try {
    const [
      settingsRes,
      classesRes,
      sectionsRes,
      boardBooksRes,
      extraActsRes,
      subjectsRes,
      teachersRes,
      noticesRes,
      booksRes,
      routesRes,
      costTypesRes,
      mediaRes,
      loansCountRes,
      stuClsRes,
      teacherMetaMap,
      savedRoutine,
      savedYearState,
      savedExamSeatPlans,
      savedCirculars,
      savedHomework,
      savedAchievements,
      savedDevProfile,
      savedLeadershipProfiles,
      savedSiteBranding,
      savedClassVis,
      savedSiteBillingControl
    ] = await Promise.all([
      client.from("school_settings").select("*").eq("id", "main").maybeSingle(),
      fetchAllRows(client, "classes", "*", "display_order"),
      fetchAllRows(client, "class_sections", "*", "id"),
      fetchAllRows(client, "board_books", "*", "display_order"),
      fetchAllRows(client, "class_extra_activities", "*", "display_order"),
      fetchAllRows(client, "subjects", "*", "id"),
      fetchAllRows(client, "teachers", "*", "id"),
      fetchAllRows(client, "notices", "*", "id"),
      fetchAllRows(client, "books", "*", "id"),
      fetchAllRows(client, "transport_routes", "*", "id"),
      fetchAllRows(client, "cost_types", "*", "id"),
      client.from("school_media").select("*").order("created_at", { ascending: false }),
      client.from("book_loans").select("id", { count: "exact", head: true }).eq("returned", false),
      fetchAllRows(client, "students", "id, cls, section", "id"),
      loadTeacherMetaMapFromSupabase(client),
      loadRoutineFromSupabase(client),
      loadYearStateFromSupabase(client),
      loadExamSeatPlansFromSupabase(client),
      loadCircularsFromSupabase(client),
      loadHomeworkFromSupabase(client),
      loadAchievementsFromSupabase(client),
      loadDeveloperProfileFromSupabase(client),
      loadLeadershipProfilesFromSupabase(client),
      loadSiteBrandingFromSupabase(client),
      loadClassVisibilityFromSupabase(client),
      loadSiteBillingControlFromSupabase(client)
    ]);
    const possibleErr = settingsRes.error || classesRes.error || sectionsRes.error || subjectsRes.error || teachersRes.error || noticesRes.error || mediaRes.error || stuClsRes.error;
    if (possibleErr) {
      return {
        ok: false,
        configured: true,
        schemaReady: !isSchemaMissingError(possibleErr),
        error: String(possibleErr.message || "Database read error"),
        data: null
      };
    }
    const classesRaw = assembleClassesFromDb(
      classesRes.rows,
      sectionsRes.rows,
      boardBooksRes.rows,
      extraActsRes.rows
    );
    const visById = savedClassVis?.byId || {};
    const visByName = savedClassVis?.byName || {};
    const secById = savedClassVis?.secById || {};
    const secByName = savedClassVis?.secByName || {};
    const classes = classesRaw.map((c) => {
      const cid = String(c.id || "");
      const cname = String(c.name || "").trim().replace(/\s+/g, " ");
      const isHidden = Boolean(visById[cid] || cname && visByName[cname]);
      const hiddenSecNames = new Set(
        [...Array.isArray(secById[cid]) ? secById[cid] : [], ...cname && Array.isArray(secByName[cname]) ? secByName[cname] : []].map((x) => String(x || "").trim().replace(/\s+/g, " ")).filter(Boolean)
      );
      const rawSecs = Array.isArray(c.sectionDetails) ? c.sectionDetails : [];
      const mergedSecs = hiddenSecNames.size > 0 ? rawSecs.map((sec) => {
        const sn = String(sec?.name || "").trim().replace(/\s+/g, " ");
        return sn && hiddenSecNames.has(sn) ? { ...sec, hidden: true } : sec;
      }) : rawSecs;
      return {
        ...c,
        ...Array.isArray(c.sectionDetails) ? { sectionDetails: mergedSecs } : {},
        ...isHidden ? { hidden: true } : {}
      };
    });
    const hiddenClassNames = new Set(
      classes.filter((c) => {
        if (Boolean(c.hidden)) return true;
        const sd = Array.isArray(c.sectionDetails) ? c.sectionDetails : [];
        return sd.length > 0 && sd.every((s) => Boolean(s && s.hidden));
      }).map((c) => String(c.name || "").trim().replace(/\s+/g, " ")).filter(Boolean)
    );
    const hiddenSectionKeys = /* @__PURE__ */ new Set();
    for (const c of classes) {
      const cname = String(c.name || "").trim().replace(/\s+/g, " ");
      if (!cname) continue;
      const sd = Array.isArray(c.sectionDetails) ? c.sectionDetails : [];
      for (const s of sd) {
        const sn = String(s?.name || "").trim().replace(/\s+/g, " ");
        if (sn && (hiddenClassNames.has(cname) || Boolean(s?.hidden))) {
          hiddenSectionKeys.add(`${cname}::${sn}`);
        }
      }
    }
    const classStudentCounts = {};
    let visibleStudentCount = 0;
    for (const s of stuClsRes.rows) {
      const c = String(s.cls || "").trim().replace(/\s+/g, " ");
      const sec = String(s.section || "\u0995").trim().replace(/\s+/g, " ") || "\u0995";
      const isHidden = Boolean(c && (hiddenClassNames.has(c) || hiddenSectionKeys.has(`${c}::${sec}`)));
      if (isHidden) continue;
      if (c) classStudentCounts[c] = (classStudentCounts[c] || 0) + 1;
      visibleStudentCount += 1;
    }
    const mappedSettings = mapSettingsFromDb(settingsRes.data);
    const mergedSettings = mappedSettings ? {
      ...mappedSettings,
      ...savedLeadershipProfiles || {},
      ...savedSiteBranding || {},
      ...savedDevProfile || {},
      ...savedExamSeatPlans ? { examSeatPlans: savedExamSeatPlans } : {}
    } : savedDevProfile || savedLeadershipProfiles || savedSiteBranding || savedExamSeatPlans ? {
      ...savedLeadershipProfiles || {},
      ...savedSiteBranding || {},
      ...savedDevProfile || {},
      ...savedExamSeatPlans ? { examSeatPlans: savedExamSeatPlans } : {}
    } : null;
    return {
      ok: true,
      configured: true,
      schemaReady: true,
      data: {
        settings: mergedSettings,
        ...savedDevProfile ? { developerProfile: savedDevProfile } : {},
        ...savedLeadershipProfiles ? { leadershipProfiles: savedLeadershipProfiles } : {},
        ...savedSiteBranding ? { siteBranding: savedSiteBranding } : {},
        siteBillingControl: savedSiteBillingControl || { ...DEFAULT_SITE_BILLING_CONTROL },
        classes,
        subjects: subjectsRes.rows.map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          code: String(r.code || ""),
          classes: String(r.classes || "\u09B8\u09AC \u09B6\u09CD\u09B0\u09C7\u09A3\u09BF"),
          group: String(r.book_group || "\u09B8\u09BE\u09A7\u09BE\u09B0\u09A3"),
          section: String(r.section || "\u09B8\u09AC \u09B6\u09BE\u0996\u09BE")
        })),
        teachers: teachersRes.rows.map(
          (r) => mergeTeacherRow(r, teacherMetaMap[String(r.id || "")], false)
        ),
        notices: noticesRes.rows.map((r) => {
          const { text, linkUrl } = splitEncodedLink(r.body);
          const directLink = sanitizeExternalLink(r.link_url) || linkUrl;
          return {
            id: String(r.id || ""),
            title: String(r.title || ""),
            body: text,
            date: String(r.date || ""),
            ...directLink ? { linkUrl: directLink } : {}
          };
        }).sort((a, b) => String(b.date).localeCompare(String(a.date))),
        books: booksRes.rows.map((r) => ({
          id: String(r.id || ""),
          title: String(r.title || ""),
          author: String(r.author || ""),
          copies: Number(r.copies || 1)
        })),
        routes: routesRes.rows.map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          vehicle: String(r.vehicle || ""),
          driver: String(r.driver || ""),
          stops: String(r.stops || "")
        })),
        costTypes: costTypesRes.rows.map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          amount: Number(r.amount || 0),
          isCustom: Boolean(r.is_custom)
        })),
        media: (mediaRes.data || []).map(mapMediaFromDb),
        circulars: savedCirculars,
        homework: savedHomework,
        achievements: savedAchievements,
        routine: savedRoutine,
        examSeatPlans: savedExamSeatPlans,
        yearState: sanitizePublicYearState(savedYearState),
        studentCount: visibleStudentCount,
        classStudentCounts,
        issuedLoansCount: loansCountRes.count || 0
      }
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      schemaReady: !isSchemaMissingError(err),
      error: String(err?.message || "Unknown read error"),
      data: null
    };
  }
}
async function loadFullSnapshot(includeOfficeSensitive) {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, configured: false, schemaReady: false, data: null };
  }
  try {
    const [
      pub,
      studentsRes,
      studentCostsRes,
      payHistoryRes,
      attRes,
      resultsRes,
      loansRes,
      admissionsRes,
      deptsRes,
      empsRes,
      officeAttRes,
      leavesRes,
      payrollRes,
      tasksRes,
      expensesRes,
      docsRes
    ] = await Promise.all([
      loadPublicSnapshot(),
      fetchAllRows(client, "students", "*", "id"),
      fetchAllRows(client, "student_costs", "*", "id"),
      fetchAllRows(client, "student_payment_history", "*", "id"),
      fetchAllRows(client, "attendance", "*", "id"),
      fetchAllRows(client, "results", "*", "id"),
      fetchAllRows(client, "book_loans", "*", "id"),
      includeOfficeSensitive ? fetchAllRows(client, "admissions", "*", "id") : Promise.resolve({ rows: [], error: null }),
      includeOfficeSensitive ? fetchAllRows(client, "departments", "*", "id") : Promise.resolve({ rows: [], error: null }),
      includeOfficeSensitive ? fetchAllRows(client, "employees", "*", "id") : Promise.resolve({ rows: [], error: null }),
      includeOfficeSensitive ? fetchAllRows(client, "office_attendance", "*", "id") : Promise.resolve({ rows: [], error: null }),
      includeOfficeSensitive ? fetchAllRows(client, "leaves", "*", "id") : Promise.resolve({ rows: [], error: null }),
      includeOfficeSensitive ? fetchAllRows(client, "payroll", "*", "id") : Promise.resolve({ rows: [], error: null }),
      includeOfficeSensitive ? fetchAllRows(client, "tasks", "*", "id") : Promise.resolve({ rows: [], error: null }),
      includeOfficeSensitive ? fetchAllRows(client, "expenses", "*", "id") : Promise.resolve({ rows: [], error: null }),
      includeOfficeSensitive ? fetchAllRows(client, "office_docs", "*", "id") : Promise.resolve({ rows: [], error: null })
    ]);
    if (!pub.ok || !pub.data) return pub;
    const firstErr = studentsRes.error || studentCostsRes.error || payHistoryRes.error || attRes.error || resultsRes.error || loansRes.error || admissionsRes.error || empsRes.error;
    if (firstErr) {
      return {
        ok: false,
        configured: true,
        schemaReady: !isSchemaMissingError(firstErr),
        error: String(firstErr.message || "Snapshot error"),
        data: null
      };
    }
    const attendance = {};
    const attendanceTimes = {};
    const attendanceLeaveTimes = {};
    for (const r of attRes.rows) {
      const dt = String(r.att_date || "");
      const cls = String(r.cls || "");
      const sid = String(r.student_id || "");
      const st = String(r.status || "P");
      if (!dt || !sid) continue;
      const key = `${dt}|${cls}`;
      if (!attendance[key]) attendance[key] = {};
      attendance[key][sid] = st;
      if (r.scan_time) {
        const rawCombined = String(r.scan_time);
        const markerIdx = rawCombined.indexOf("||LEAVE:");
        if (markerIdx >= 0) {
          const scanPart = rawCombined.slice(0, markerIdx);
          const leavePart = rawCombined.slice(markerIdx + 8);
          if (scanPart) attendanceTimes[`${dt}|${sid}`] = scanPart;
          if (leavePart) attendanceLeaveTimes[`${dt}|${sid}`] = leavePart;
        } else {
          attendanceTimes[`${dt}|${sid}`] = rawCombined;
        }
      }
    }
    const results = {};
    for (const r of resultsRes.rows) {
      const sid = String(r.student_id || "");
      if (sid && r.marks && typeof r.marks === "object") {
        results[sid] = r.marks;
      }
    }
    const officeAttendance = {};
    for (const r of officeAttRes.rows) {
      const dt = String(r.att_date || "");
      const eid = String(r.emp_id || "");
      if (dt && eid) {
        if (!officeAttendance[dt]) officeAttendance[dt] = {};
        officeAttendance[dt][eid] = String(r.status || "P");
      }
    }
    let officeAttendanceTimes = {};
    let officeAttendanceLeaveTimes = {};
    const officeAttDocRow = includeOfficeSensitive ? docsRes.rows.find((r) => String(r.id || "") === "__office_staff_attendance_v1__") : null;
    if (officeAttDocRow && officeAttDocRow.note) {
      try {
        const parsed = JSON.parse(String(officeAttDocRow.note || "{}"));
        if (parsed && typeof parsed === "object") {
          const docAtt = parsed.officeAttendance && typeof parsed.officeAttendance === "object" ? parsed.officeAttendance : {};
          for (const [dt, m] of Object.entries(docAtt)) {
            if (!m || typeof m !== "object") continue;
            officeAttendance[dt] = { ...officeAttendance[dt] || {}, ...m };
          }
          if (parsed.officeAttendanceTimes && typeof parsed.officeAttendanceTimes === "object") {
            officeAttendanceTimes = parsed.officeAttendanceTimes;
          }
          if (parsed.officeAttendanceLeaveTimes && typeof parsed.officeAttendanceLeaveTimes === "object") {
            officeAttendanceLeaveTimes = parsed.officeAttendanceLeaveTimes;
          }
        }
      } catch {
      }
    }
    let salaryAdvances = [];
    let payrollMetaById = {};
    const payrollMetaDocRow = includeOfficeSensitive ? docsRes.rows.find((r) => String(r.id || "") === "__office_payroll_meta_v1__") : null;
    if (payrollMetaDocRow && payrollMetaDocRow.note) {
      try {
        const parsed = JSON.parse(String(payrollMetaDocRow.note || "{}"));
        if (parsed && typeof parsed === "object") {
          if (Array.isArray(parsed.salaryAdvances)) {
            salaryAdvances = parsed.salaryAdvances;
          }
          if (parsed.payrollMetaById && typeof parsed.payrollMetaById === "object") {
            payrollMetaById = parsed.payrollMetaById;
          }
        }
      } catch {
      }
    }
    let expenseVoucherById = {};
    const expVoucherDocRow = includeOfficeSensitive ? docsRes.rows.find((r) => String(r.id || "") === "__office_expense_vouchers_v1__") : null;
    if (expVoucherDocRow && expVoucherDocRow.note) {
      try {
        const parsed = JSON.parse(String(expVoucherDocRow.note || "{}"));
        if (parsed && typeof parsed === "object" && parsed.voucherById && typeof parsed.voucherById === "object") {
          expenseVoucherById = parsed.voucherById;
        }
      } catch {
      }
    }
    const rawTeacherRows = await fetchAllRows(client, "teachers", "*", "id").catch(() => ({ rows: [], error: null }));
    const metaDocRow = docsRes.rows.find((r) => String(r.id || "") === "__teacher_profiles_v1__");
    let fullMetaMap = {};
    if (metaDocRow && metaDocRow.note) {
      try {
        const parsed = JSON.parse(String(metaDocRow.note || "{}"));
        if (parsed && typeof parsed === "object") fullMetaMap = parsed;
      } catch {
        fullMetaMap = {};
      }
    } else if (includeOfficeSensitive) {
      fullMetaMap = await loadTeacherMetaMapFromSupabase(client);
    }
    const teachersWithDetails = includeOfficeSensitive && rawTeacherRows.rows.length ? rawTeacherRows.rows.map((r) => mergeTeacherRow(r, fullMetaMap[String(r.id || "")], true)) : pub.data.teachers;
    const yearStateDocRow = docsRes.rows.find((r) => String(r.id || "") === "__school_years_v1__");
    let fullYearState = pub.data.yearState || null;
    if (includeOfficeSensitive && yearStateDocRow && yearStateDocRow.note) {
      try {
        const parsed = JSON.parse(String(yearStateDocRow.note || "null"));
        if (parsed && typeof parsed === "object") fullYearState = parsed;
      } catch {
      }
    } else if (includeOfficeSensitive) {
      const dbYearState = await loadYearStateFromSupabase(client);
      if (dbYearState) fullYearState = dbYearState;
    }
    let questionBank = [];
    if (includeOfficeSensitive) {
      const qbDocRow = docsRes.rows.find((r) => String(r.id || "") === "__question_bank_v1__");
      if (qbDocRow && qbDocRow.note) {
        try {
          const parsed = JSON.parse(String(qbDocRow.note || "[]"));
          if (Array.isArray(parsed)) questionBank = parsed;
        } catch {
          questionBank = [];
        }
      } else {
        questionBank = await loadQuestionBankFromSupabase(client);
      }
    }
    let financialAccounts = [];
    if (includeOfficeSensitive) {
      const finDocRow = docsRes.rows.find((r) => String(r.id || "") === "__school_financial_accounts_v1__");
      if (finDocRow && finDocRow.note) {
        try {
          const parsed = JSON.parse(String(finDocRow.note || "[]"));
          if (Array.isArray(parsed)) financialAccounts = parsed;
        } catch {
          financialAccounts = [];
        }
      } else {
        financialAccounts = await loadFinancialAccountsFromSupabase(client);
      }
    }
    const admDocRow = docsRes.rows.find((r) => String(r.id || "") === "__admission_details_v1__");
    let admissionDetailsMap = {};
    if (admDocRow && admDocRow.note) {
      try {
        const parsed = JSON.parse(String(admDocRow.note || "{}"));
        if (parsed && typeof parsed === "object") admissionDetailsMap = parsed;
      } catch {
        admissionDetailsMap = {};
      }
    } else if (includeOfficeSensitive) {
      admissionDetailsMap = await loadAdmissionDetailsMapFromSupabase(client);
    }
    let allFeePaymentsForJoin = [];
    const fpDocRow = docsRes.rows.find((r) => String(r.id || "") === "__student_fee_payments_v1__");
    if (fpDocRow && fpDocRow.note) {
      try {
        const parsed = JSON.parse(String(fpDocRow.note || "[]"));
        if (Array.isArray(parsed)) allFeePaymentsForJoin = parsed;
      } catch {
        allFeePaymentsForJoin = [];
      }
    } else {
      allFeePaymentsForJoin = await loadStudentFeePaymentsFromSupabase();
    }
    let studentFeePayments = [];
    let recruitmentApplications = [];
    if (includeOfficeSensitive) {
      studentFeePayments = allFeePaymentsForJoin;
      const recDocRow = docsRes.rows.find((r) => String(r.id || "") === "__school_recruitment_v1__");
      if (recDocRow && recDocRow.note) {
        try {
          const parsed = JSON.parse(String(recDocRow.note || "[]"));
          if (Array.isArray(parsed)) recruitmentApplications = parsed;
        } catch {
          recruitmentApplications = [];
        }
      } else {
        recruitmentApplications = await loadRecruitmentApplicationsFromSupabase();
      }
    }
    return {
      ok: true,
      configured: true,
      schemaReady: true,
      data: {
        ...pub.data,
        yearState: includeOfficeSensitive ? fullYearState : pub.data.yearState,
        ...includeOfficeSensitive ? { questionBank, financialAccounts, studentFeePayments, recruitmentApplications } : {},
        teachers: teachersWithDetails,
        students: studentsRes.rows.map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          cls: String(r.cls || ""),
          roll: Number(r.roll || 0),
          section: String(r.section || "\u0995"),
          guardian: String(r.guardian || ""),
          phone: String(r.phone || ""),
          payable: Number(r.payable || 0),
          paid: Number(r.paid || 0),
          photo: String(r.photo || ""),
          admissionDate: String(r.admission_date || "")
        })).sort((a, b) => a.roll - b.roll),
        studentCosts: studentCostsRes.rows.map((r) => ({
          id: String(r.id || ""),
          studentId: String(r.student_id || ""),
          costTypeId: String(r.cost_type_id || ""),
          name: String(r.name || ""),
          amount: Number(r.amount || 0),
          paid: Number(r.paid || 0)
        })),
        paymentHistory: enrichPaymentHistoryWithReceipts(
          payHistoryRes.rows.map((r) => ({
            id: String(r.id || ""),
            studentId: String(r.student_id || ""),
            date: String(r.pay_date || ""),
            time: String(r.pay_time || ""),
            head: String(r.head || ""),
            amount: Number(r.amount || 0),
            note: String(r.note || "")
          })).reverse(),
          allFeePaymentsForJoin
        ),
        attendance,
        attendanceTimes,
        attendanceLeaveTimes,
        results,
        loans: loansRes.rows.map((r) => ({
          id: String(r.id || ""),
          bookId: String(r.book_id || ""),
          studentId: String(r.student_id || ""),
          date: String(r.loan_date || ""),
          returned: Boolean(r.returned)
        })),
        admissions: admissionsRes.rows.map((r) => {
          const id = String(r.id || "");
          const extra = admissionDetailsMap[id] && typeof admissionDetailsMap[id] === "object" ? admissionDetailsMap[id] : {};
          return {
            ...extra,
            id,
            name: String(r.name || ""),
            cls: String(r.cls || ""),
            section: String(r.section || "\u0995"),
            guardian: String(r.guardian || ""),
            phone: String(r.phone || ""),
            address: String(r.address || ""),
            status: String(r.status || "pending"),
            date: String(r.apply_date || "")
          };
        }),
        departments: deptsRes.rows.map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          head: String(r.head || ""),
          note: String(r.note || "")
        })),
        employees: empsRes.rows.map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          dept: String(r.dept || ""),
          designation: String(r.designation || ""),
          phone: String(r.phone || ""),
          email: String(r.email || ""),
          salary: Number(r.salary || 0),
          joinDate: String(r.join_date || ""),
          status: String(r.status || "\u09B8\u0995\u09CD\u09B0\u09BF\u09AF\u09BC")
        })),
        officeAttendance,
        officeAttendanceTimes,
        officeAttendanceLeaveTimes,
        leaves: leavesRes.rows.map((r) => ({
          id: String(r.id || ""),
          empId: String(r.emp_id || ""),
          type: String(r.type || ""),
          from: String(r.from_date || ""),
          to: String(r.to_date || ""),
          reason: String(r.reason || ""),
          status: String(r.status || "pending")
        })),
        payroll: payrollRes.rows.map((r) => {
          const pid = String(r.id || "");
          const meta = payrollMetaById[pid] || {};
          return {
            ...meta,
            id: pid,
            empId: String(r.emp_id || ""),
            month: String(r.month || ""),
            basic: Number(r.basic || 0),
            allowance: Number(r.allowance || 0),
            deduction: Number(r.deduction || 0)
          };
        }),
        salaryAdvances,
        tasks: tasksRes.rows.map((r) => ({
          id: String(r.id || ""),
          title: String(r.title || ""),
          empId: String(r.emp_id || ""),
          due: String(r.due || ""),
          priority: String(r.priority || "\u09AE\u09BE\u099D\u09BE\u09B0\u09BF"),
          status: String(r.status || "\u099A\u09B2\u09AE\u09BE\u09A8")
        })),
        expenses: expensesRes.rows.map((r) => {
          const eid = String(r.id || "");
          const vMeta = expenseVoucherById[eid];
          return {
            id: eid,
            title: String(r.title || ""),
            category: String(r.category || ""),
            amount: Number(r.amount || 0),
            date: String(r.exp_date || ""),
            note: String(r.note || ""),
            ...vMeta && vMeta.url ? {
              voucherUrl: String(vMeta.url || ""),
              voucherName: String(vMeta.name || ""),
              voucherMimeType: String(vMeta.mimeType || "")
            } : {}
          };
        }),
        officeDocs: docsRes.rows.filter(
          (r) => {
            const id = String(r.id || "");
            const cat = String(r.category || "");
            return id !== "__master_auth_v1__" && cat !== "__system_auth__" && id !== "__teacher_profiles_v1__" && cat !== "__system_teacher_meta__" && id !== "__class_routine_v1__" && cat !== "__system_routine__" && id !== "__exam_seat_plans_v1__" && cat !== "__system_exam_seat_plans__" && id !== "__question_bank_v1__" && cat !== "__system_question_bank__" && id !== "__school_circulars_v1__" && cat !== "__system_circulars__" && id !== "__school_homework_v1__" && cat !== "__system_homework__" && id !== "__school_achievements_v1__" && cat !== "__system_achievements__" && id !== "__admission_details_v1__" && cat !== "__system_admission_details__" && id !== "__student_auth_v1__" && cat !== "__system_student_auth__" && id !== "__student_fee_payments_v1__" && cat !== "__system_student_fee_payments__" && id !== "__school_recruitment_v1__" && cat !== "__system_recruitment__" && id !== "__staff_auth_v1__" && cat !== "__system_staff_auth__" && id !== "__school_years_v1__" && cat !== "__system_years__" && id !== "__school_financial_accounts_v1__" && cat !== "__system_financial_accounts__" && id !== "__developer_profile_v1__" && cat !== "__system_developer_profile__" && id !== "__leadership_profiles_v1__" && cat !== "__system_leadership_profiles__" && id !== "__site_branding_v1__" && cat !== "__system_site_branding__" && id !== "__class_visibility_v1__" && cat !== "__system_class_visibility__" && id !== "__seed_2026_full10_v1__" && cat !== "__system_seed__" && id !== "__office_staff_attendance_v1__" && cat !== "__system_office_attendance__" && id !== "__office_payroll_meta_v1__" && cat !== "__system_payroll_meta__" && id !== "__office_expense_vouchers_v1__" && cat !== "__system_expense_vouchers__" && !cat.startsWith("__system_") && id !== "__audit_logs_v1__";
          }
        ).map((r) => ({
          id: String(r.id || ""),
          title: String(r.title || ""),
          category: String(r.category || ""),
          date: String(r.doc_date || ""),
          note: String(r.note || "")
        }))
      }
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      schemaReady: !isSchemaMissingError(err),
      error: String(err?.message || "Full snapshot load failed"),
      data: null
    };
  }
}
async function syncSlicesToSupabase(changes, removals, options) {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, schemaReady: false, error: "Supabase \u0995\u09A8\u09AB\u09BF\u0997\u09BE\u09B0 \u0995\u09B0\u09BE \u09A8\u09C7\u0987\u0964" };
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const touchedTables = [];
  const canEditSlice = (slice) => options.isMaster || Boolean(options.allowedEditSlices?.has(slice));
  const canDeleteSlice = (slice) => options.isMaster || Boolean(options.allowedDeleteSlices?.has(slice));
  try {
    if (canEditSlice("settings") && changes.settings && typeof changes.settings === "object") {
      const incomingSettings = changes.settings;
      await upsertInChunks(client, "school_settings", [
        mapSettingsToDb(incomingSettings)
      ]);
      const hasLeadershipKey = LEADERSHIP_PROFILE_KEYS.some((k) => k in incomingSettings);
      let savedLeaderMerged = null;
      if (hasLeadershipKey) {
        const existingLeader = await loadLeadershipProfilesFromSupabase(client) || DEFAULT_LEADERSHIP_PROFILES;
        savedLeaderMerged = sanitizeLeadershipProfiles(incomingSettings, existingLeader);
        await saveLeadershipProfilesToSupabase(savedLeaderMerged, client);
      }
      let savedBrandMerged = null;
      if (SITE_BRANDING_KEYS.some((k) => k in incomingSettings)) {
        const existingBrand = await loadSiteBrandingFromSupabase(client) || DEFAULT_SITE_BRANDING;
        savedBrandMerged = sanitizeSiteBranding(incomingSettings, existingBrand);
        await saveSiteBrandingToSupabase(savedBrandMerged, client);
      }
      if (!options.isMaster || !(changes.yearState && typeof changes.yearState === "object")) {
        try {
          const existingYs = await loadYearStateFromSupabase(client);
          if (existingYs && existingYs.yearSnapshots && typeof existingYs.yearSnapshots === "object" && !Array.isArray(existingYs.yearSnapshots)) {
            const {
              yearSnapshots: _omitYs,
              activeYear: _omitAy,
              availableYears: _omitAv,
              ...globalSettingsPatch
            } = incomingSettings;
            const nextSnaps = {
              ...existingYs.yearSnapshots
            };
            for (const [yr, snap] of Object.entries(nextSnaps)) {
              if (snap && typeof snap === "object" && !Array.isArray(snap)) {
                const sr = snap;
                const prevSet = sr.settings && typeof sr.settings === "object" && !Array.isArray(sr.settings) ? sr.settings : {};
                nextSnaps[yr] = {
                  ...sr,
                  settings: {
                    ...prevSet,
                    ...globalSettingsPatch,
                    ...savedLeaderMerged || {},
                    ...savedBrandMerged || {}
                  }
                };
              }
            }
            await saveYearStateToSupabase(client, {
              ...existingYs,
              yearSnapshots: nextSnaps
            });
          }
        } catch {
        }
      }
      touchedTables.push("school_settings");
    }
    if (Array.isArray(removals.classes) && removals.classes.length) {
      await deleteIdsInChunks(client, "classes", removals.classes);
      touchedTables.push("classes");
      if (!Array.isArray(changes.classes)) {
        await removeClassesFromVisibilityInSupabase(client, removals.classes);
      }
    }
    if (Array.isArray(changes.classes)) {
      const clsList = changes.classes;
      const clsRows = clsList.map((c, idx) => ({
        id: String(c.id || `cls-${idx + 1}`),
        name: String(c.name || ""),
        display_order: idx + 1,
        sections: String(c.sections || ""),
        room: String(c.room || ""),
        capacity: Number(c.capacity || 0),
        extra_activities: Array.isArray(c.extraActivities) ? c.extraActivities : [],
        updated_at: now
      }));
      await upsertInChunks(client, "classes", clsRows);
      const touchedClassIds = clsRows.map((c) => c.id);
      if (touchedClassIds.length) {
        await client.from("class_sections").delete().in("class_id", touchedClassIds);
        await client.from("board_books").delete().in("class_id", touchedClassIds);
        await client.from("class_extra_activities").delete().in("class_id", touchedClassIds);
        const secRows = [];
        const bbRows = [];
        const eaRows = [];
        clsList.forEach((c, idx) => {
          const cid = String(c.id || `cls-${idx + 1}`);
          const cname = String(c.name || "");
          const secDetails = Array.isArray(c.sectionDetails) ? c.sectionDetails : [];
          secDetails.forEach((sec, sIdx) => {
            secRows.push({
              id: `${cid}-sec-${sIdx + 1}`,
              class_id: cid,
              section_name: String(sec.name || ""),
              room_no: String(sec.room || ""),
              seat_capacity: Number(sec.capacity || 0),
              subjects: Array.isArray(sec.subjects) ? sec.subjects : null,
              updated_at: now
            });
          });
          const bbooks = Array.isArray(c.boardBooks) ? c.boardBooks : [];
          const seenBookKey = /* @__PURE__ */ new Set();
          bbooks.forEach((b, bIdx) => {
            const grp = String(b.group || "\u09B8\u09BE\u09A7\u09BE\u09B0\u09A3");
            const title = String(b.title || "").trim();
            if (!title) return;
            const k = `${grp}::${title}`;
            if (seenBookKey.has(k)) return;
            seenBookKey.add(k);
            bbRows.push({
              id: `${cid}-bb-${bIdx + 1}`,
              class_id: cid,
              class_name: cname,
              book_group: grp,
              title,
              display_order: bIdx + 1,
              updated_at: now
            });
          });
          const acts = Array.isArray(c.extraActivities) ? c.extraActivities : [];
          const seenAct = /* @__PURE__ */ new Set();
          acts.forEach((a, aIdx) => {
            const title = String(a || "").trim();
            if (!title || seenAct.has(title)) return;
            seenAct.add(title);
            eaRows.push({
              id: `${cid}-ea-${aIdx + 1}`,
              class_id: cid,
              class_name: cname,
              title,
              display_order: aIdx + 1,
              updated_at: now
            });
          });
        });
        await upsertInChunks(client, "class_sections", secRows);
        await upsertInChunks(client, "board_books", bbRows);
        await upsertInChunks(client, "class_extra_activities", eaRows);
      }
      await saveClassVisibilityFromClassesToSupabase(client, clsList);
      touchedTables.push("classes", "class_sections", "board_books", "class_extra_activities");
    }
    if (Array.isArray(removals.subjects) && removals.subjects.length) {
      await deleteIdsInChunks(client, "subjects", removals.subjects);
      touchedTables.push("subjects");
    }
    if (Array.isArray(changes.subjects)) {
      await upsertInChunks(
        client,
        "subjects",
        changes.subjects.map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          code: String(r.code || ""),
          classes: String(r.classes || "\u09B8\u09AC \u09B6\u09CD\u09B0\u09C7\u09A3\u09BF"),
          book_group: String(r.group || "\u09B8\u09BE\u09A7\u09BE\u09B0\u09A3"),
          section: String(r.section || "\u09B8\u09AC \u09B6\u09BE\u0996\u09BE"),
          updated_at: now
        }))
      );
      touchedTables.push("subjects");
    }
    if (canDeleteSlice("costTypes") && Array.isArray(removals.costTypes) && removals.costTypes.length) {
      await deleteIdsInChunks(client, "cost_types", removals.costTypes);
      touchedTables.push("cost_types");
    }
    if (canEditSlice("costTypes") && Array.isArray(changes.costTypes)) {
      await upsertInChunks(
        client,
        "cost_types",
        changes.costTypes.map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          amount: Number(r.amount || 0),
          is_custom: Boolean(r.isCustom),
          updated_at: now
        }))
      );
      touchedTables.push("cost_types");
    }
    if (Array.isArray(removals.students) && removals.students.length) {
      await deleteIdsInChunks(client, "students", removals.students);
      touchedTables.push("students");
    }
    if (Array.isArray(changes.students)) {
      await upsertInChunks(
        client,
        "students",
        changes.students.map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          cls: String(r.cls || ""),
          roll: Number(r.roll || 0),
          section: String(r.section || "\u0995"),
          guardian: String(r.guardian || ""),
          phone: String(r.phone || ""),
          payable: Number(r.payable || 0),
          paid: Number(r.paid || 0),
          photo: String(r.photo || ""),
          admission_date: String(r.admissionDate || ""),
          updated_at: now
        }))
      );
      touchedTables.push("students");
    }
    if (Array.isArray(removals.studentCosts) && removals.studentCosts.length) {
      await deleteIdsInChunks(client, "student_costs", removals.studentCosts);
      touchedTables.push("student_costs");
    }
    if (Array.isArray(changes.studentCosts)) {
      await upsertInChunks(
        client,
        "student_costs",
        changes.studentCosts.map((r) => ({
          id: String(r.id || ""),
          student_id: String(r.studentId || ""),
          cost_type_id: String(r.costTypeId || ""),
          name: String(r.name || ""),
          amount: Number(r.amount || 0),
          paid: Number(r.paid || 0),
          updated_at: now
        }))
      );
      touchedTables.push("student_costs");
    }
    if (Array.isArray(removals.paymentHistory) && removals.paymentHistory.length) {
      await deleteIdsInChunks(client, "student_payment_history", removals.paymentHistory);
      touchedTables.push("student_payment_history");
    }
    if (Array.isArray(changes.paymentHistory)) {
      await upsertInChunks(
        client,
        "student_payment_history",
        changes.paymentHistory.map((r) => ({
          id: String(r.id || ""),
          student_id: String(r.studentId || ""),
          pay_date: String(r.date || ""),
          pay_time: String(r.time || ""),
          head: String(r.head || ""),
          amount: Number(r.amount || 0),
          note: String(r.note || ""),
          updated_at: now
        }))
      );
      touchedTables.push("student_payment_history");
    }
    if (Array.isArray(removals.teachers) && removals.teachers.length) {
      await deleteIdsInChunks(client, "teachers", removals.teachers);
      await saveTeacherMetaToSupabase(client, [], removals.teachers);
      touchedTables.push("teachers");
    }
    if (Array.isArray(changes.teachers)) {
      const teacherRecs = changes.teachers;
      const fullRows = teacherRecs.map((r) => ({
        id: String(r.id || ""),
        name: String(r.name || ""),
        teacher_code: String(r.teacherCode || ""),
        subject: String(r.subject || ""),
        designation: String(r.designation || ""),
        phone: String(r.phone || ""),
        email: String(r.email || ""),
        qualification: String(r.qualification || ""),
        join_date: String(r.joinDate || ""),
        monthly_salary: Number(r.monthlySalary || 0),
        monthly_allowance: Number(r.monthlyAllowance || 0),
        class_teacher_class: String(r.classTeacherClass || ""),
        class_teacher_section: String(r.classTeacherSection || ""),
        teaching_classes: Array.isArray(r.teachingClasses) ? r.teachingClasses : [],
        teaching_assignments: Array.isArray(r.teachingAssignments) ? r.teachingAssignments : [],
        salary_history: Array.isArray(r.salaryHistory) ? r.salaryHistory : [],
        blood_group: String(r.bloodGroup || ""),
        address: String(r.address || ""),
        status: String(r.status || "\u09B8\u0995\u09CD\u09B0\u09BF\u09AF\u09BC"),
        photo: String(r.photo || ""),
        updated_at: now
      }));
      try {
        await upsertInChunks(client, "teachers", fullRows);
      } catch (tErr) {
        if (!isSchemaMissingError(tErr)) throw tErr;
        await upsertInChunks(
          client,
          "teachers",
          teacherRecs.map((r) => ({
            id: String(r.id || ""),
            name: String(r.name || ""),
            subject: String(r.subject || ""),
            phone: String(r.phone || ""),
            qualification: String(r.qualification || ""),
            photo: String(r.photo || ""),
            updated_at: now
          }))
        );
      }
      await saveTeacherMetaToSupabase(client, teacherRecs, []);
      touchedTables.push("teachers");
    }
    if (Array.isArray(removals.notices) && removals.notices.length) {
      await deleteIdsInChunks(client, "notices", removals.notices);
      touchedTables.push("notices");
    }
    if (Array.isArray(changes.notices)) {
      await upsertInChunks(
        client,
        "notices",
        changes.notices.map((r) => ({
          id: String(r.id || ""),
          title: String(r.title || ""),
          body: joinEncodedLink(r.body, r.linkUrl, 4e3),
          date: String(r.date || ""),
          updated_at: now
        }))
      );
      touchedTables.push("notices");
    }
    if (Array.isArray(removals.books) && removals.books.length) {
      await deleteIdsInChunks(client, "books", removals.books);
      touchedTables.push("books");
    }
    if (Array.isArray(changes.books)) {
      await upsertInChunks(
        client,
        "books",
        changes.books.map((r) => ({
          id: String(r.id || ""),
          title: String(r.title || ""),
          author: String(r.author || ""),
          copies: Number(r.copies || 1),
          updated_at: now
        }))
      );
      touchedTables.push("books");
    }
    if (Array.isArray(removals.loans) && removals.loans.length) {
      await deleteIdsInChunks(client, "book_loans", removals.loans);
      touchedTables.push("book_loans");
    }
    if (Array.isArray(changes.loans)) {
      await upsertInChunks(
        client,
        "book_loans",
        changes.loans.map((r) => ({
          id: String(r.id || ""),
          book_id: String(r.bookId || ""),
          student_id: String(r.studentId || ""),
          loan_date: String(r.date || ""),
          returned: Boolean(r.returned),
          updated_at: now
        }))
      );
      touchedTables.push("book_loans");
    }
    if (Array.isArray(removals.routes) && removals.routes.length) {
      await deleteIdsInChunks(client, "transport_routes", removals.routes);
      touchedTables.push("transport_routes");
    }
    if (Array.isArray(changes.routes)) {
      await upsertInChunks(
        client,
        "transport_routes",
        changes.routes.map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          vehicle: String(r.vehicle || ""),
          driver: String(r.driver || ""),
          stops: String(r.stops || ""),
          updated_at: now
        }))
      );
      touchedTables.push("transport_routes");
    }
    if (Array.isArray(removals.media) && removals.media.length) {
      await deleteIdsInChunks(client, "school_media", removals.media);
      touchedTables.push("school_media");
    }
    if (Array.isArray(changes.media)) {
      await upsertInChunks(
        client,
        "school_media",
        changes.media.map((r) => ({
          id: String(r.id || ""),
          title: String(r.title || ""),
          media_type: r.mediaType === "video" ? "video" : "photo",
          category: String(r.category || "\u0997\u09CD\u09AF\u09BE\u09B2\u09BE\u09B0\u09BF"),
          file_url: String(r.fileUrl || ""),
          storage_path: String(r.storagePath || ""),
          description: joinEncodedLink(r.description, r.linkUrl, 400),
          updated_at: now
        }))
      );
      touchedTables.push("school_media");
    }
    if (changes.routine && typeof changes.routine === "object") {
      await saveRoutineToSupabase(client, changes.routine);
      touchedTables.push("office_docs");
    }
    const incomingExamSeatPlans = (changes.examSeatPlans && typeof changes.examSeatPlans === "object" ? changes.examSeatPlans : null) || (changes.settings && typeof changes.settings === "object" && changes.settings.examSeatPlans && typeof changes.settings.examSeatPlans === "object" ? changes.settings.examSeatPlans : null);
    if (incomingExamSeatPlans && typeof incomingExamSeatPlans === "object") {
      await saveExamSeatPlansToSupabase(client, incomingExamSeatPlans);
      touchedTables.push("office_docs");
    }
    if (options.isMaster && changes.yearState && typeof changes.yearState === "object") {
      const incomingYs = changes.yearState;
      await saveYearStateToSupabase(client, incomingYs);
      const snaps = incomingYs.yearSnapshots && typeof incomingYs.yearSnapshots === "object" ? incomingYs.yearSnapshots : {};
      const snap2026 = snaps["2026"];
      if (snap2026 && (snap2026.seed2026Done === true || snap2026._userModified2026 === true)) {
        await client.from("office_docs").upsert(
          {
            id: SEED_2026_MARKER_ID,
            title: "2026 Full Info 10x Seed Marker",
            category: "__system_seed__",
            doc_date: now.slice(0, 10),
            note: JSON.stringify({ seededAt: now, userModified: true }),
            updated_at: now
          },
          { onConflict: "id" }
        );
        seed2026CompletedInMem = true;
      }
      touchedTables.push("office_docs");
    }
    if (Array.isArray(changes.questionBank)) {
      const prevItems = await loadQuestionBankFromSupabase(client);
      const prevMap = /* @__PURE__ */ new Map();
      for (const p of prevItems) {
        if (p && p.id) prevMap.set(String(p.id), p);
      }
      const incoming = changes.questionBank;
      let nextItems;
      if (options.isMaster) {
        nextItems = incoming.filter((x) => x && typeof x === "object" && x.id);
        const nextIds = new Set(nextItems.map((x) => String(x.id)));
        const deletedPaths = prevItems.filter((p) => p && p.id && !nextIds.has(String(p.id)) && typeof p.storagePath === "string" && p.storagePath).map((p) => String(p.storagePath));
        if (deletedPaths.length > 0) {
          await client.storage.from(STORAGE_BUCKET).remove(deletedPaths).catch(() => {
          });
        }
      } else {
        const allowDelete = canDeleteSlice("questionBank");
        const nextIds = /* @__PURE__ */ new Set();
        const sanitized = [];
        for (const raw of incoming) {
          if (!raw || typeof raw !== "object" || !raw.id) continue;
          const id = String(raw.id);
          nextIds.add(id);
          const existing = prevMap.get(id);
          if (existing && (existing.status === "approved" || existing.status === "disapproved")) {
            const replacedFile = String(raw.uploadedAt || "") !== String(existing.uploadedAt || "") || String(raw.fileName || "") !== String(existing.fileName || "");
            if (replacedFile && existing.status === "disapproved") {
              sanitized.push({
                ...raw,
                status: "pending",
                reviewedBy: "",
                reviewedAt: "",
                reviewNote: ""
              });
            } else {
              sanitized.push(existing);
            }
          } else {
            sanitized.push({
              ...raw,
              status: "pending",
              reviewedBy: "",
              reviewedAt: "",
              reviewNote: ""
            });
          }
        }
        if (allowDelete) {
          const deletedPaths = prevItems.filter((p) => p && p.id && !nextIds.has(String(p.id)) && typeof p.storagePath === "string" && p.storagePath).map((p) => String(p.storagePath));
          if (deletedPaths.length > 0) {
            await client.storage.from(STORAGE_BUCKET).remove(deletedPaths).catch(() => {
            });
          }
        } else {
          for (const prevItem of prevItems) {
            const pid = String(prevItem?.id || "");
            if (pid && !nextIds.has(pid)) {
              sanitized.push(prevItem);
            }
          }
        }
        nextItems = sanitized;
      }
      await saveQuestionBankToSupabase(client, nextItems);
      touchedTables.push("office_docs");
    }
    if (canEditSlice("financialAccounts") && Array.isArray(changes.financialAccounts)) {
      const prevFin = await loadFinancialAccountsFromSupabase(client);
      const prevById = /* @__PURE__ */ new Map();
      for (const p of prevFin) {
        if (p && p.id) prevById.set(String(p.id), p);
      }
      const nextFin = [];
      for (const rawItem of changes.financialAccounts) {
        if (!rawItem || typeof rawItem !== "object" || !rawItem.id || !rawItem.title) continue;
        const item = { ...rawItem };
        const prevItem = prevById.get(String(item.id));
        const rawUrl = typeof item.voucherUrl === "string" ? item.voucherUrl.trim() : "";
        if (rawUrl.startsWith("data:")) {
          const uploaded = await uploadRecruitmentAssetToSupabase(rawUrl, "certificates", true);
          if (uploaded.url) {
            item.voucherUrl = uploaded.url;
            item.voucherStoragePath = uploaded.storagePath || "";
          }
        } else if (!rawUrl) {
          delete item.voucherStoragePath;
        } else if (prevItem && prevItem.voucherUrl === rawUrl && typeof prevItem.voucherStoragePath === "string" && prevItem.voucherStoragePath) {
          item.voucherStoragePath = prevItem.voucherStoragePath;
        }
        nextFin.push(item);
      }
      if (!canDeleteSlice("financialAccounts")) {
        const nextIds = new Set(nextFin.map((x) => String(x.id)));
        for (const p of prevFin) {
          if (p && p.id && !nextIds.has(String(p.id))) {
            nextFin.push(p);
            nextIds.add(String(p.id));
          }
        }
      }
      const keepPaths = new Set(
        nextFin.map((x) => typeof x.voucherStoragePath === "string" ? x.voucherStoragePath : "").filter(Boolean)
      );
      const removedVoucherPaths = prevFin.map((p) => p && typeof p.voucherStoragePath === "string" ? p.voucherStoragePath : "").filter((sp) => sp && !keepPaths.has(sp));
      if (removedVoucherPaths.length > 0) {
        await deleteRecruitmentStorageFilesFromSupabase(removedVoucherPaths).catch(() => {
        });
      }
      await saveFinancialAccountsToSupabase(client, nextFin);
      touchedTables.push("office_docs");
    }
    if (canEditSlice("circulars") && Array.isArray(changes.circulars)) {
      const prevCirculars = await loadCircularsFromSupabase(client);
      let nextCirculars = changes.circulars.filter(
        (x) => x && typeof x === "object" && x.id && x.title
      );
      const nextIds = new Set(nextCirculars.map((x) => String(x.id)));
      if (!canDeleteSlice("circulars")) {
        for (const p of prevCirculars) {
          if (p && p.id && !nextIds.has(String(p.id))) {
            nextCirculars.push(p);
            nextIds.add(String(p.id));
          }
        }
      } else {
        const deletedPaths = prevCirculars.filter((p) => p && p.id && !nextIds.has(String(p.id)) && typeof p.storagePath === "string" && p.storagePath).map((p) => String(p.storagePath));
        if (deletedPaths.length > 0) {
          await client.storage.from(STORAGE_BUCKET).remove(deletedPaths).catch(() => {
          });
        }
      }
      await saveCircularsToSupabase(client, nextCirculars);
      touchedTables.push("office_docs");
    }
    if (canEditSlice("homework") && Array.isArray(changes.homework)) {
      const prevHomework = await loadHomeworkFromSupabase(client);
      let nextHomework = changes.homework.filter(
        (x) => x && typeof x === "object" && x.id && x.cls && x.date && x.subject
      );
      const nextIds = new Set(nextHomework.map((x) => String(x.id)));
      if (!canDeleteSlice("homework")) {
        for (const p of prevHomework) {
          if (p && p.id && !nextIds.has(String(p.id))) {
            nextHomework.push(p);
            nextIds.add(String(p.id));
          }
        }
      } else {
        const deletedPaths = prevHomework.filter((p) => p && p.id && !nextIds.has(String(p.id)) && typeof p.storagePath === "string" && p.storagePath).map((p) => String(p.storagePath));
        if (deletedPaths.length > 0) {
          await client.storage.from(STORAGE_BUCKET).remove(deletedPaths).catch(() => {
          });
        }
      }
      await saveHomeworkToSupabase(client, nextHomework);
      touchedTables.push("office_docs");
    }
    if (canEditSlice("achievements") && Array.isArray(changes.achievements)) {
      const prevAch = await loadAchievementsFromSupabase(client);
      const isSafeImgUrl = (val) => {
        if (typeof val !== "string") return "";
        const s = val.trim();
        if (/^https?:\/\//i.test(s)) return s;
        if (/^data:image\/(jpeg|jpg|png|webp|gif);/i.test(s)) return s;
        return "";
      };
      const nextAch = changes.achievements.filter((x) => x && typeof x === "object" && x.id && x.title).map((x) => ({
        ...x,
        id: String(x.id),
        year: String(x.year || ""),
        category: String(x.category || "result"),
        title: String(x.title || ""),
        awardLevel: String(x.awardLevel || ""),
        date: String(x.date || ""),
        description: String(x.description || ""),
        photos: Array.isArray(x.photos) ? x.photos.filter((ph) => ph && typeof ph === "object").map((ph) => ({
          id: String(ph.id || ""),
          fileName: String(ph.fileName || ""),
          mimeType: String(ph.mimeType || "image/jpeg"),
          fileSize: Number(ph.fileSize || 0),
          caption: String(ph.caption || ""),
          fileUrl: isSafeImgUrl(ph.fileUrl),
          storagePath: String(ph.storagePath || ""),
          fileDataUrl: isSafeImgUrl(ph.fileDataUrl),
          hasAttachment: Boolean(isSafeImgUrl(ph.fileUrl) || isSafeImgUrl(ph.fileDataUrl))
        })) : []
      }));
      const nextIds = new Set(nextAch.map((x) => String(x.id)));
      if (!canDeleteSlice("achievements")) {
        for (const prevItem of prevAch) {
          if (prevItem && prevItem.id && !nextIds.has(String(prevItem.id))) {
            nextAch.push(prevItem);
            nextIds.add(String(prevItem.id));
          }
        }
      } else {
        const keptPaths = /* @__PURE__ */ new Set();
        for (const item of nextAch) {
          for (const ph of item.photos) {
            if (ph.storagePath) keptPaths.add(ph.storagePath);
          }
        }
        const deletedPaths = [];
        for (const prevItem of prevAch) {
          if (Array.isArray(prevItem.photos)) {
            for (const ph of prevItem.photos) {
              const sp = typeof ph?.storagePath === "string" ? ph.storagePath : "";
              if (sp && !keptPaths.has(sp)) deletedPaths.push(sp);
            }
          }
        }
        if (deletedPaths.length > 0) {
          await client.storage.from(STORAGE_BUCKET).remove(deletedPaths).catch(() => {
          });
        }
      }
      await saveAchievementsToSupabase(client, nextAch);
      touchedTables.push("office_docs");
    }
    if (Array.isArray(changes.recruitmentApplications)) {
      await saveRecruitmentApplicationsToSupabase(
        changes.recruitmentApplications
      );
      touchedTables.push("office_docs");
    }
    if (canDeleteSlice("attendance") && Array.isArray(removals.attendance) && removals.attendance.length) {
      await deleteIdsInChunks(client, "attendance", removals.attendance);
      touchedTables.push("attendance");
    }
    if (changes.attendance && typeof changes.attendance === "object") {
      const attObj = changes.attendance;
      const timesObj = changes.attendanceTimes && typeof changes.attendanceTimes === "object" ? changes.attendanceTimes : {};
      const leavesObj = changes.attendanceLeaveTimes && typeof changes.attendanceLeaveTimes === "object" ? changes.attendanceLeaveTimes : {};
      const attRows = [];
      for (const [attKey, stuMap] of Object.entries(attObj)) {
        const sep = attKey.indexOf("|");
        if (sep <= 0 || !stuMap || typeof stuMap !== "object") continue;
        const attDate = attKey.slice(0, sep);
        const cls = attKey.slice(sep + 1);
        for (const [sid, status] of Object.entries(stuMap)) {
          const rawScan = String(timesObj[`${attDate}|${sid}`] || "");
          const rawLeave = String(leavesObj[`${attDate}|${sid}`] || "");
          const packedScanTime = rawLeave ? `${rawScan}||LEAVE:${rawLeave}` : rawScan;
          attRows.push({
            id: `${attDate}|${sid}`,
            att_date: attDate,
            cls,
            student_id: sid,
            status: String(status || "P"),
            scan_time: packedScanTime,
            updated_at: now
          });
        }
      }
      await upsertInChunks(client, "attendance", attRows);
      touchedTables.push("attendance");
    }
    if (canDeleteSlice("results") && Array.isArray(removals.results) && removals.results.length) {
      await deleteIdsInChunks(client, "results", removals.results);
      touchedTables.push("results");
    }
    if (changes.results && typeof changes.results === "object") {
      const resObj = changes.results;
      const resRows = Object.entries(resObj).map(([sid, marks]) => ({
        id: `res-${sid}`,
        student_id: sid,
        marks: marks || {},
        updated_at: now
      }));
      await upsertInChunks(client, "results", resRows);
      touchedTables.push("results");
    }
    if (canEditSlice("studentFeePayments") && Array.isArray(changes.studentFeePayments)) {
      const prevPays = await loadStudentFeePaymentsFromSupabase();
      const nextPays = changes.studentFeePayments.filter(
        (x) => x && typeof x === "object" && x.id
      );
      if (!canDeleteSlice("studentFeePayments")) {
        const nextIds = new Set(nextPays.map((x) => String(x.id)));
        for (const p of prevPays) {
          if (p && p.id && !nextIds.has(String(p.id))) {
            nextPays.push(p);
            nextIds.add(String(p.id));
          }
        }
      }
      await saveStudentFeePaymentsToSupabase(nextPays);
      touchedTables.push("office_docs");
    }
    if (canDeleteSlice("admissions") && Array.isArray(removals.admissions) && removals.admissions.length) {
      await deleteIdsInChunks(client, "admissions", removals.admissions);
      const curAdmMap = await loadAdmissionDetailsMapFromSupabase(client);
      const curAuthMap = await loadStudentAuthMapFromSupabase();
      const pathsToDelete = [];
      let changedMap = false;
      let changedAuth = false;
      for (const rid of removals.admissions) {
        const key = String(rid || "").trim();
        const prevMeta = key ? curAdmMap[key] : void 0;
        if (prevMeta) {
          if (typeof prevMeta.birthCertificateStoragePath === "string" && prevMeta.birthCertificateStoragePath) {
            pathsToDelete.push(prevMeta.birthCertificateStoragePath);
          }
          if (typeof prevMeta.studentPhotoStoragePath === "string" && prevMeta.studentPhotoStoragePath) {
            pathsToDelete.push(prevMeta.studentPhotoStoragePath);
          }
          if (typeof prevMeta.paymentReceiptStoragePath === "string" && prevMeta.paymentReceiptStoragePath) {
            pathsToDelete.push(prevMeta.paymentReceiptStoragePath);
          }
          delete curAdmMap[key];
          changedMap = true;
        }
        for (const [uidKey, cred] of Object.entries(curAuthMap)) {
          if (cred && cred.admissionId === key) {
            delete curAuthMap[uidKey];
            changedAuth = true;
          }
        }
      }
      if (pathsToDelete.length > 0) {
        await client.storage.from(STORAGE_BUCKET).remove(pathsToDelete).catch(() => {
        });
      }
      if (changedMap) {
        await saveAdmissionDetailsMapToSupabase(client, curAdmMap);
      }
      if (changedAuth) {
        await saveStudentAuthMapToSupabase(curAuthMap);
      }
      touchedTables.push("admissions", "office_docs");
    }
    if (canEditSlice("admissions") && Array.isArray(changes.admissions)) {
      const admRows = changes.admissions;
      await upsertInChunks(
        client,
        "admissions",
        admRows.map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          cls: String(r.cls || ""),
          section: String(r.section || "\u0995"),
          guardian: String(r.guardian || ""),
          phone: String(r.phone || ""),
          address: String(r.address || ""),
          status: String(r.status || "pending"),
          apply_date: String(r.date || ""),
          updated_at: now
        }))
      );
      const curAdmMap = await loadAdmissionDetailsMapFromSupabase(client);
      const curAuthMap = await loadStudentAuthMapFromSupabase();
      let mapDirty = false;
      let authDirty = false;
      for (const r of admRows) {
        const id = String(r.id || "").trim();
        if (!id) continue;
        const meta = extractAdmissionMeta(r);
        if (Object.values(meta).some((v) => Boolean(v))) {
          curAdmMap[id] = { ...curAdmMap[id] || {}, ...meta };
          mapDirty = true;
        }
        const stuUid = String(meta.studentUserId || "").trim().toUpperCase();
        if (stuUid && curAuthMap[stuUid]) {
          curAuthMap[stuUid] = {
            ...curAuthMap[stuUid],
            admissionId: id,
            linkedStudentId: String(meta.linkedStudentId || curAuthMap[stuUid].linkedStudentId || ""),
            name: String(r.name || curAuthMap[stuUid].name || ""),
            cls: String(r.cls || curAuthMap[stuUid].cls || ""),
            section: String(r.section || curAuthMap[stuUid].section || ""),
            year: String(meta.year || curAuthMap[stuUid].year || "")
          };
          authDirty = true;
        }
      }
      if (mapDirty) {
        await saveAdmissionDetailsMapToSupabase(client, curAdmMap);
      }
      if (authDirty) {
        await saveStudentAuthMapToSupabase(curAuthMap);
      }
      touchedTables.push("admissions", "office_docs");
    }
    if (canDeleteSlice("departments") && Array.isArray(removals.departments) && removals.departments.length) {
      await deleteIdsInChunks(client, "departments", removals.departments);
      touchedTables.push("departments");
    }
    if (canEditSlice("departments") && Array.isArray(changes.departments)) {
      await upsertInChunks(
        client,
        "departments",
        changes.departments.map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          head: String(r.head || ""),
          note: String(r.note || ""),
          updated_at: now
        }))
      );
      touchedTables.push("departments");
    }
    if (canDeleteSlice("employees") && Array.isArray(removals.employees) && removals.employees.length) {
      await deleteIdsInChunks(client, "employees", removals.employees);
      touchedTables.push("employees");
    }
    if (canEditSlice("employees") && Array.isArray(changes.employees)) {
      await upsertInChunks(
        client,
        "employees",
        changes.employees.map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          dept: String(r.dept || ""),
          designation: String(r.designation || ""),
          phone: String(r.phone || ""),
          email: String(r.email || ""),
          salary: Number(r.salary || 0),
          join_date: String(r.joinDate || ""),
          status: String(r.status || "\u09B8\u0995\u09CD\u09B0\u09BF\u09AF\u09BC"),
          updated_at: now
        }))
      );
      touchedTables.push("employees");
    }
    if (canEditSlice("officeAttendance") && (changes.officeAttendance && typeof changes.officeAttendance === "object" || changes.officeAttendanceTimes && typeof changes.officeAttendanceTimes === "object" || changes.officeAttendanceLeaveTimes && typeof changes.officeAttendanceLeaveTimes === "object")) {
      const oa = changes.officeAttendance && typeof changes.officeAttendance === "object" ? changes.officeAttendance : {};
      const validEmpIds = /* @__PURE__ */ new Set();
      const empIdRes = await fetchAllRows(client, "employees", "id", "id").catch(() => ({ rows: [] }));
      for (const er of empIdRes.rows) {
        const eid = String(er.id || "").trim();
        if (eid) validEmpIds.add(eid);
      }
      const rows = [];
      for (const [dt, empMap] of Object.entries(oa)) {
        if (!empMap || typeof empMap !== "object") continue;
        for (const [eid, st] of Object.entries(empMap)) {
          if (!validEmpIds.has(eid)) continue;
          rows.push({
            id: `${dt}|${eid}`,
            att_date: dt,
            emp_id: eid,
            status: String(st || "P"),
            updated_at: now
          });
        }
      }
      if (rows.length > 0) {
        await upsertInChunks(client, "office_attendance", rows);
        touchedTables.push("office_attendance");
      }
      const { data: existingDoc } = await client.from("office_docs").select("note").eq("id", "__office_staff_attendance_v1__").maybeSingle();
      let mergedDoc = {
        officeAttendance: {},
        officeAttendanceTimes: {},
        officeAttendanceLeaveTimes: {}
      };
      if (existingDoc && typeof existingDoc.note === "string") {
        try {
          const parsed = JSON.parse(existingDoc.note);
          if (parsed && typeof parsed === "object") {
            if (parsed.officeAttendance && typeof parsed.officeAttendance === "object") {
              mergedDoc.officeAttendance = parsed.officeAttendance;
            }
            if (parsed.officeAttendanceTimes && typeof parsed.officeAttendanceTimes === "object") {
              mergedDoc.officeAttendanceTimes = parsed.officeAttendanceTimes;
            }
            if (parsed.officeAttendanceLeaveTimes && typeof parsed.officeAttendanceLeaveTimes === "object") {
              mergedDoc.officeAttendanceLeaveTimes = parsed.officeAttendanceLeaveTimes;
            }
          }
        } catch {
        }
      }
      for (const [dt, m] of Object.entries(oa)) {
        if (!m || typeof m !== "object") continue;
        mergedDoc.officeAttendance[dt] = { ...mergedDoc.officeAttendance[dt] || {}, ...m };
      }
      if (changes.officeAttendanceTimes && typeof changes.officeAttendanceTimes === "object") {
        mergedDoc.officeAttendanceTimes = changes.officeAttendanceTimes;
      }
      if (changes.officeAttendanceLeaveTimes && typeof changes.officeAttendanceLeaveTimes === "object") {
        mergedDoc.officeAttendanceLeaveTimes = changes.officeAttendanceLeaveTimes;
      }
      await client.from("office_docs").upsert(
        {
          id: "__office_staff_attendance_v1__",
          title: "Office Teacher & Staff Attendance Records",
          category: "__system_office_attendance__",
          doc_date: now.slice(0, 10),
          note: JSON.stringify(mergedDoc),
          updated_at: now
        },
        { onConflict: "id" }
      );
      touchedTables.push("office_docs");
    }
    if (canDeleteSlice("leaves") && Array.isArray(removals.leaves) && removals.leaves.length) {
      await deleteIdsInChunks(client, "leaves", removals.leaves);
      touchedTables.push("leaves");
    }
    if (canEditSlice("leaves") && Array.isArray(changes.leaves)) {
      await upsertInChunks(
        client,
        "leaves",
        changes.leaves.map((r) => ({
          id: String(r.id || ""),
          emp_id: String(r.empId || ""),
          type: String(r.type || ""),
          from_date: String(r.from || ""),
          to_date: String(r.to || ""),
          reason: String(r.reason || ""),
          status: String(r.status || "pending"),
          updated_at: now
        }))
      );
      touchedTables.push("leaves");
    }
    if (canDeleteSlice("payroll") && Array.isArray(removals.payroll) && removals.payroll.length) {
      await deleteIdsInChunks(client, "payroll", removals.payroll);
      touchedTables.push("payroll");
    }
    if (canEditSlice("payroll") && Array.isArray(changes.payroll)) {
      await upsertInChunks(
        client,
        "payroll",
        changes.payroll.map((r) => ({
          id: String(r.id || ""),
          emp_id: String(r.empId || ""),
          month: String(r.month || ""),
          basic: Number(r.basic || 0),
          allowance: Number(r.allowance || 0),
          deduction: Number(r.deduction || 0),
          updated_at: now
        }))
      );
      touchedTables.push("payroll");
    }
    const hasPayrollRemovals = canDeleteSlice("payroll") && Array.isArray(removals.payroll) && removals.payroll.length > 0;
    const hasPayrollChanges = canEditSlice("payroll") && Array.isArray(changes.payroll);
    const hasAdvanceChanges = (canEditSlice("payroll") || canEditSlice("salaryAdvances")) && Array.isArray(changes.salaryAdvances);
    if (hasPayrollRemovals || hasPayrollChanges || hasAdvanceChanges) {
      const { data: existingPM } = await client.from("office_docs").select("note").eq("id", "__office_payroll_meta_v1__").maybeSingle();
      let mergedPM = { salaryAdvances: [], payrollMetaById: {} };
      if (existingPM && typeof existingPM.note === "string") {
        try {
          const parsed = JSON.parse(existingPM.note);
          if (parsed && typeof parsed === "object") {
            if (Array.isArray(parsed.salaryAdvances)) {
              mergedPM.salaryAdvances = parsed.salaryAdvances;
            }
            if (parsed.payrollMetaById && typeof parsed.payrollMetaById === "object") {
              mergedPM.payrollMetaById = parsed.payrollMetaById;
            }
          }
        } catch {
        }
      }
      if (hasPayrollRemovals) {
        for (const remId of removals.payroll) {
          delete mergedPM.payrollMetaById[String(remId || "")];
        }
      }
      if (hasPayrollChanges) {
        for (const row of changes.payroll) {
          const pid = String(row.id || "");
          if (!pid) continue;
          const extra = {};
          if (row.baseBasic !== void 0) extra.baseBasic = Number(row.baseBasic || 0);
          if (row.incrementPct !== void 0) extra.incrementPct = Number(row.incrementPct || 0);
          if (row.incrementAmt !== void 0) extra.incrementAmt = Number(row.incrementAmt || 0);
          if (row.incrementedBasic !== void 0) extra.incrementedBasic = Number(row.incrementedBasic || 0);
          if (row.advanceSalary !== void 0) extra.advanceSalary = Number(row.advanceSalary || 0);
          if (row.restBasic !== void 0) extra.restBasic = Number(row.restBasic || 0);
          if (row.totalSalary !== void 0) extra.totalSalary = Number(row.totalSalary || 0);
          if (row.netPay !== void 0) extra.netPay = Number(row.netPay || 0);
          if (row.deductionBreakdown && typeof row.deductionBreakdown === "object") {
            extra.deductionBreakdown = row.deductionBreakdown;
          }
          if (row.allowanceBreakdown && typeof row.allowanceBreakdown === "object") {
            extra.allowanceBreakdown = row.allowanceBreakdown;
          }
          if (Array.isArray(row.deductedAdvanceIds)) {
            extra.deductedAdvanceIds = row.deductedAdvanceIds.map(String);
          }
          mergedPM.payrollMetaById[pid] = extra;
        }
      }
      if (hasAdvanceChanges) {
        mergedPM.salaryAdvances = changes.salaryAdvances;
      }
      await client.from("office_docs").upsert(
        {
          id: "__office_payroll_meta_v1__",
          title: "Office Payroll Breakdowns & Salary Advances",
          category: "__system_payroll_meta__",
          doc_date: now.slice(0, 10),
          note: JSON.stringify(mergedPM),
          updated_at: now
        },
        { onConflict: "id" }
      );
      touchedTables.push("office_docs");
    }
    if (canDeleteSlice("tasks") && Array.isArray(removals.tasks) && removals.tasks.length) {
      await deleteIdsInChunks(client, "tasks", removals.tasks);
      touchedTables.push("tasks");
    }
    if (canEditSlice("tasks") && Array.isArray(changes.tasks)) {
      await upsertInChunks(
        client,
        "tasks",
        changes.tasks.map((r) => ({
          id: String(r.id || ""),
          title: String(r.title || ""),
          emp_id: String(r.empId || ""),
          due: String(r.due || ""),
          priority: String(r.priority || "\u09AE\u09BE\u099D\u09BE\u09B0\u09BF"),
          status: String(r.status || "\u099A\u09B2\u09AE\u09BE\u09A8"),
          updated_at: now
        }))
      );
      touchedTables.push("tasks");
    }
    const hasExpRemovals = canDeleteSlice("expenses") && Array.isArray(removals.expenses) && removals.expenses.length > 0;
    const hasExpChanges = canEditSlice("expenses") && Array.isArray(changes.expenses);
    if (hasExpRemovals) {
      await deleteIdsInChunks(client, "expenses", removals.expenses);
      touchedTables.push("expenses");
    }
    if (hasExpChanges) {
      await upsertInChunks(
        client,
        "expenses",
        changes.expenses.map((r) => ({
          id: String(r.id || ""),
          title: String(r.title || ""),
          category: String(r.category || ""),
          amount: Number(r.amount || 0),
          exp_date: String(r.date || ""),
          note: String(r.note || ""),
          updated_at: now
        }))
      );
      touchedTables.push("expenses");
    }
    if (hasExpRemovals || hasExpChanges) {
      const { data: existingEV } = await client.from("office_docs").select("note").eq("id", "__office_expense_vouchers_v1__").maybeSingle();
      let voucherById = {};
      if (existingEV && typeof existingEV.note === "string") {
        try {
          const parsed = JSON.parse(existingEV.note);
          if (parsed && typeof parsed === "object" && parsed.voucherById && typeof parsed.voucherById === "object") {
            voucherById = parsed.voucherById;
          }
        } catch {
          voucherById = {};
        }
      }
      let evDirty = false;
      const removedStoragePaths = [];
      if (hasExpRemovals) {
        for (const remId of removals.expenses) {
          const key = String(remId || "");
          if (key && voucherById[key]) {
            if (voucherById[key].storagePath) removedStoragePaths.push(String(voucherById[key].storagePath));
            delete voucherById[key];
            evDirty = true;
          }
        }
      }
      if (hasExpChanges) {
        for (const row of changes.expenses) {
          const eid = String(row.id || "");
          if (!eid) continue;
          const rawUrl = typeof row.voucherUrl === "string" ? row.voucherUrl.trim() : "";
          const rawName = typeof row.voucherName === "string" ? row.voucherName.trim().slice(0, 140) : "";
          const rawMime = typeof row.voucherMimeType === "string" ? row.voucherMimeType.trim().slice(0, 64) : "";
          if (!rawUrl) {
            if (row.voucherUrl !== void 0 && voucherById[eid]) {
              if (voucherById[eid].storagePath) removedStoragePaths.push(String(voucherById[eid].storagePath));
              delete voucherById[eid];
              evDirty = true;
            }
            continue;
          }
          if (voucherById[eid] && voucherById[eid].url === rawUrl && voucherById[eid].name === rawName) {
            continue;
          }
          let storedUrl = rawUrl;
          let storagePath = "";
          if (rawUrl.startsWith("data:")) {
            const uploaded = await uploadRecruitmentAssetToSupabase(rawUrl, "certificates", true);
            if (uploaded.url) {
              storedUrl = uploaded.url;
              storagePath = uploaded.storagePath || "";
            }
          }
          if (voucherById[eid]?.storagePath && voucherById[eid].storagePath !== storagePath) {
            removedStoragePaths.push(String(voucherById[eid].storagePath));
          }
          voucherById[eid] = { url: storedUrl, name: rawName, mimeType: rawMime, ...storagePath ? { storagePath } : {} };
          evDirty = true;
        }
      }
      if (removedStoragePaths.length > 0) {
        await deleteRecruitmentStorageFilesFromSupabase(removedStoragePaths).catch(() => {
        });
      }
      if (evDirty) {
        await client.from("office_docs").upsert(
          {
            id: "__office_expense_vouchers_v1__",
            title: "Office Expense Voucher Attachments",
            category: "__system_expense_vouchers__",
            doc_date: now.slice(0, 10),
            note: JSON.stringify({ voucherById }),
            updated_at: now
          },
          { onConflict: "id" }
        );
        touchedTables.push("office_docs");
      }
    }
    if (canDeleteSlice("officeDocs") && Array.isArray(removals.officeDocs) && removals.officeDocs.length) {
      const safeIds = removals.officeDocs.filter((id) => {
        const s = String(id || "");
        return s !== "__master_auth_v1__" && s !== "__teacher_profiles_v1__" && s !== "__class_routine_v1__" && s !== "__exam_seat_plans_v1__" && s !== "__question_bank_v1__" && s !== "__school_circulars_v1__" && s !== "__school_homework_v1__" && s !== "__school_achievements_v1__" && s !== "__admission_details_v1__" && s !== "__student_auth_v1__" && s !== "__student_fee_payments_v1__" && s !== "__school_recruitment_v1__" && s !== "__staff_auth_v1__" && s !== "__school_years_v1__" && s !== "__school_financial_accounts_v1__" && s !== "__class_visibility_v1__" && s !== "__seed_2026_full10_v1__" && s !== "__office_staff_attendance_v1__" && s !== "__office_payroll_meta_v1__" && s !== "__office_expense_vouchers_v1__";
      });
      if (safeIds.length) {
        await deleteIdsInChunks(client, "office_docs", safeIds);
        touchedTables.push("office_docs");
      }
    }
    if (canEditSlice("officeDocs") && Array.isArray(changes.officeDocs)) {
      const safeDocs = changes.officeDocs.filter(
        (r) => {
          const id = String(r.id || "");
          const cat = String(r.category || "");
          return id !== "__master_auth_v1__" && cat !== "__system_auth__" && id !== "__teacher_profiles_v1__" && cat !== "__system_teacher_meta__" && id !== "__class_routine_v1__" && cat !== "__system_routine__" && id !== "__exam_seat_plans_v1__" && cat !== "__system_exam_seat_plans__" && id !== "__question_bank_v1__" && cat !== "__system_question_bank__" && id !== "__school_circulars_v1__" && cat !== "__system_circulars__" && id !== "__school_homework_v1__" && cat !== "__system_homework__" && id !== "__school_achievements_v1__" && cat !== "__system_achievements__" && id !== "__admission_details_v1__" && cat !== "__system_admission_details__" && id !== "__student_auth_v1__" && cat !== "__system_student_auth__" && id !== "__student_fee_payments_v1__" && cat !== "__system_student_fee_payments__" && id !== "__school_recruitment_v1__" && cat !== "__system_recruitment__" && id !== "__staff_auth_v1__" && cat !== "__system_staff_auth__" && id !== "__school_years_v1__" && cat !== "__system_years__" && id !== "__school_financial_accounts_v1__" && cat !== "__system_financial_accounts__" && id !== "__class_visibility_v1__" && cat !== "__system_class_visibility__" && id !== "__seed_2026_full10_v1__" && cat !== "__system_seed__" && id !== "__office_staff_attendance_v1__" && cat !== "__system_office_attendance__" && id !== "__office_payroll_meta_v1__" && cat !== "__system_payroll_meta__" && id !== "__office_expense_vouchers_v1__" && cat !== "__system_expense_vouchers__" && !cat.startsWith("__system_") && id !== "__audit_logs_v1__";
        }
      );
      await upsertInChunks(
        client,
        "office_docs",
        safeDocs.map((r) => ({
          id: String(r.id || ""),
          title: String(r.title || ""),
          category: String(r.category || ""),
          doc_date: String(r.date || ""),
          note: String(r.note || ""),
          updated_at: now
        }))
      );
      touchedTables.push("office_docs");
    }
    if (touchedTables.length > 0) {
      broadcastSchoolUpdate("sync", Array.from(new Set(touchedTables)));
    }
    return { ok: true, schemaReady: true, touchedTables };
  } catch (err) {
    const schemaMissing = isSchemaMissingError(err);
    return {
      ok: false,
      schemaReady: !schemaMissing,
      error: schemaMissing ? "Supabase-\u098F \u099F\u09C7\u09AC\u09BF\u09B2 \u09AC\u09BE \u0995\u09B2\u09BE\u09AE \u09A4\u09C8\u09B0\u09BF \u09B9\u09AF\u09BC\u09A8\u09BF\u0964 \u0985\u09A8\u09C1\u0997\u09CD\u09B0\u09B9 \u0995\u09B0\u09C7 supabase.sql \u099A\u09BE\u09B2\u09BE\u09A8\u0964" : String(err?.message || "Sync failed")
    };
  }
}
async function createPublicAdmissionInSupabase(record) {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, schemaReady: false, error: "Supabase \u0995\u09A8\u09AB\u09BF\u0997\u09BE\u09B0 \u0995\u09B0\u09BE \u09A8\u09C7\u0987\u0964" };
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const id = String(record.id || `adm-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`);
  const row = {
    id,
    name: String(record.name || "").trim().slice(0, 120),
    cls: String(record.cls || "").trim().slice(0, 40),
    section: String(record.section || "\u0995").trim().slice(0, 40),
    guardian: String(record.guardian || record.fatherName || record.motherName || "").trim().slice(0, 120),
    phone: String(record.phone || "").trim().slice(0, 30),
    address: String(record.address || record.permanentAddress || "").trim().slice(0, 260),
    status: "pending",
    apply_date: String(record.date || now.slice(0, 10)),
    updated_at: now
  };
  try {
    const { error } = await client.from("admissions").insert(row);
    if (error) {
      return {
        ok: false,
        schemaReady: !isSchemaMissingError(error),
        error: String(error.message || "\u09AD\u09B0\u09CD\u09A4\u09BF \u0986\u09AC\u09C7\u09A6\u09A8 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u09AC\u09CD\u09AF\u09B0\u09CD\u09A5 \u09B9\u09AF\u09BC\u09C7\u099B\u09C7\u0964")
      };
    }
    const birthCertSource = typeof record.birthCertificateDataUrl === "string" && record.birthCertificateDataUrl ? record.birthCertificateDataUrl : typeof record.birthCertificateUrl === "string" ? record.birthCertificateUrl : "";
    const studentPhotoSource = typeof record.studentPhotoDataUrl === "string" && record.studentPhotoDataUrl ? record.studentPhotoDataUrl : typeof record.studentPhotoUrl === "string" ? record.studentPhotoUrl : typeof record.photo === "string" ? record.photo : "";
    const paymentReceiptSource = typeof record.paymentReceiptDataUrl === "string" && record.paymentReceiptDataUrl ? record.paymentReceiptDataUrl : typeof record.paymentReceiptUrl === "string" ? record.paymentReceiptUrl : "";
    const [uploadedCert, uploadedPhoto, uploadedReceipt] = await Promise.all([
      uploadPublicAdmissionImage(client, birthCertSource, "birth-certificates"),
      uploadPublicAdmissionImage(client, studentPhotoSource, "student-photos"),
      uploadPublicAdmissionImage(client, paymentReceiptSource, "payment-receipts")
    ]);
    const meta = extractAdmissionMeta({
      ...record,
      birthCertificateUrl: uploadedCert.url || safeAdmissionImgRef(record.birthCertificateUrl),
      birthCertificateStoragePath: uploadedCert.storagePath || String(record.birthCertificateStoragePath || ""),
      studentPhotoUrl: uploadedPhoto.url || safeAdmissionImgRef(record.studentPhotoUrl || record.photo),
      studentPhotoStoragePath: uploadedPhoto.storagePath || String(record.studentPhotoStoragePath || ""),
      paymentReceiptUrl: uploadedReceipt.url || safeAdmissionImgRef(record.paymentReceiptUrl),
      paymentReceiptStoragePath: uploadedReceipt.storagePath || String(record.paymentReceiptStoragePath || "")
    });
    if (Object.values(meta).some((v) => Boolean(v))) {
      try {
        const curMap = await loadAdmissionDetailsMapFromSupabase(client);
        curMap[row.id] = meta;
        await saveAdmissionDetailsMapToSupabase(client, curMap);
      } catch {
      }
    }
    broadcastSchoolUpdate("admission", ["admissions", "office_docs"]);
    return {
      ok: true,
      admission: {
        ...meta,
        id: row.id,
        name: row.name,
        cls: row.cls,
        section: row.section,
        guardian: row.guardian,
        phone: row.phone,
        address: row.address,
        status: row.status,
        date: row.apply_date
      }
    };
  } catch (err) {
    return {
      ok: false,
      schemaReady: !isSchemaMissingError(err),
      error: String(err?.message || "\u09AD\u09B0\u09CD\u09A4\u09BF \u0986\u09AC\u09C7\u09A6\u09A8 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u09AC\u09CD\u09AF\u09B0\u09CD\u09A5 \u09B9\u09AF\u09BC\u09C7\u099B\u09C7\u0964")
    };
  }
}
async function uploadMediaToSupabase(params) {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, status: 503, error: "Supabase \u0995\u09A8\u09AB\u09BF\u0997\u09BE\u09B0 \u0995\u09B0\u09BE \u09A8\u09C7\u0987\u0964" };
  }
  let mime = String(params.mimeType || "").trim().toLowerCase();
  let rawBase64 = String(params.base64Data || "").trim();
  if (rawBase64.startsWith("data:")) {
    const commaIdx = rawBase64.indexOf(",");
    if (commaIdx <= 0) {
      return { ok: false, status: 400, error: "\u0985\u09AC\u09C8\u09A7 \u09AB\u09BE\u0987\u09B2 \u09A1\u09C7\u099F\u09BE\u0964" };
    }
    const header = rawBase64.slice(5, commaIdx);
    const semiIdx = header.indexOf(";");
    const detectedMime = (semiIdx > 0 ? header.slice(0, semiIdx) : header).toLowerCase();
    if (!mime) mime = detectedMime;
    rawBase64 = rawBase64.slice(commaIdx + 1);
  }
  const info = ALLOWED_MEDIA_MIME[mime];
  if (!info) {
    return {
      ok: false,
      status: 400,
      error: "\u0985\u09A8\u09C1\u09AE\u09CB\u09A6\u09BF\u09A4 \u09AB\u09BE\u0987\u09B2 \u09AB\u09B0\u09AE\u09CD\u09AF\u09BE\u099F: PDF, JPG, PNG, WebP, GIF, MP4, WebM, OGG, MOV\u0964"
    };
  }
  const buffer = Buffer.from(rawBase64, "base64");
  if (!buffer.length || buffer.length > MAX_MEDIA_BYTES) {
    return {
      ok: false,
      status: 400,
      error: "\u09AB\u09BE\u0987\u09B2\u09C7\u09B0 \u0986\u0995\u09BE\u09B0 \u09B6\u09C2\u09A8\u09CD\u09AF \u09AC\u09BE \u09EB\u09E6MB \u09B8\u09C0\u09AE\u09BE\u09B0 \u099A\u09C7\u09AF\u09BC\u09C7 \u09AC\u09C7\u09B6\u09BF\u0964"
    };
  }
  const folder = info.type === "document" ? "documents" : info.type === "video" ? "videos" : "photos";
  const storagePath = `${folder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${info.ext}`;
  const { error: uploadErr } = await client.storage.from(STORAGE_BUCKET).upload(storagePath, buffer, {
    contentType: mime,
    upsert: false
  });
  if (uploadErr) {
    return {
      ok: false,
      status: 500,
      error: String(uploadErr.message || "Supabase Storage-\u098F \u0986\u09AA\u09B2\u09CB\u09A1 \u09AC\u09CD\u09AF\u09B0\u09CD\u09A5 \u09B9\u09AF\u09BC\u09C7\u099B\u09C7\u0964 'school-media' \u09AC\u09BE\u0995\u09C7\u099F \u09A4\u09C8\u09B0\u09BF \u0986\u099B\u09C7 \u0995\u09BF\u09A8\u09BE \u09AF\u09BE\u099A\u09BE\u0987 \u0995\u09B0\u09C1\u09A8\u0964")
    };
  }
  const { data: urlData } = client.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
  const publicUrl = urlData?.publicUrl || "";
  let mediaItem = null;
  if (params.saveToGallery !== false) {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const id = `med-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
    const row = {
      id,
      title: String(params.title || (info.type === "video" ? "\u0995\u09CD\u09AF\u09BE\u09AE\u09CD\u09AA\u09BE\u09B8 \u09AD\u09BF\u09A1\u09BF\u0993" : "\u0995\u09CD\u09AF\u09BE\u09AE\u09CD\u09AA\u09BE\u09B8\u09C7\u09B0 \u099B\u09AC\u09BF")).trim().slice(0, 140),
      media_type: info.type,
      category: String(params.category || (info.type === "video" ? "\u0995\u09CD\u09AF\u09BE\u09AE\u09CD\u09AA\u09BE\u09B8 \u09AD\u09BF\u09A1\u09BF\u0993" : "\u0997\u09CD\u09AF\u09BE\u09B2\u09BE\u09B0\u09BF")).trim().slice(0, 60),
      file_url: publicUrl,
      storage_path: storagePath,
      description: joinEncodedLink(String(params.description || "").trim().slice(0, 400), params.linkUrl, 400),
      created_at: now,
      updated_at: now
    };
    const { error: dbErr } = await client.from("school_media").insert(row);
    if (dbErr) {
      return {
        ok: false,
        status: 500,
        error: isSchemaMissingError(dbErr) ? "Storage-\u098F \u09AB\u09BE\u0987\u09B2 \u0989\u09A0\u09C7\u099B\u09C7, \u09A4\u09AC\u09C7 school_media \u099F\u09C7\u09AC\u09BF\u09B2 \u098F\u0996\u09A8\u0993 \u09A4\u09C8\u09B0\u09BF \u09B9\u09AF\u09BC\u09A8\u09BF\u0964" : String(dbErr.message || "\u09AE\u09BF\u09A1\u09BF\u09AF\u09BC\u09BE \u09B0\u09C7\u0995\u09B0\u09CD\u09A1 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u09AC\u09CD\u09AF\u09B0\u09CD\u09A5 \u09B9\u09AF\u09BC\u09C7\u099B\u09C7\u0964")
      };
    }
    mediaItem = mapMediaFromDb(row);
    broadcastSchoolUpdate("media", ["school_media"]);
  }
  return {
    ok: true,
    status: 200,
    url: publicUrl,
    storagePath,
    mediaType: info.type,
    mediaItem
  };
}
async function addMediaLinkToSupabase(params) {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, status: 503, error: "Supabase \u0995\u09A8\u09AB\u09BF\u0997\u09BE\u09B0 \u0995\u09B0\u09BE \u09A8\u09C7\u0987\u0964" };
  }
  const cleanMediaUrl = sanitizeExternalLink(params.mediaUrl);
  if (!cleanMediaUrl) {
    return { ok: false, status: 400, error: "\u09B8\u09A0\u09BF\u0995 \u099B\u09AC\u09BF \u09AC\u09BE \u09AD\u09BF\u09A1\u09BF\u0993\u09B0 \u09B2\u09BF\u0982\u0995 \u09A6\u09BF\u09A8 (http:// \u09AC\u09BE https://)\u0964" };
  }
  const cleanLinkUrl = params.linkUrl ? sanitizeExternalLink(params.linkUrl) : "";
  if (params.linkUrl && String(params.linkUrl).trim() && !cleanLinkUrl) {
    return { ok: false, status: 400, error: "\u09B8\u09A0\u09BF\u0995 \u09B8\u0982\u09AF\u09C1\u0995\u09CD\u09A4 \u09B2\u09BF\u0982\u0995 \u09A6\u09BF\u09A8 (http:// \u09AC\u09BE https://)\u0964" };
  }
  const mediaType = params.mediaType === "video" ? "video" : "photo";
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const id = `med-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
  const row = {
    id,
    title: String(params.title || (mediaType === "video" ? "\u0995\u09CD\u09AF\u09BE\u09AE\u09CD\u09AA\u09BE\u09B8 \u09AD\u09BF\u09A1\u09BF\u0993" : "\u0995\u09CD\u09AF\u09BE\u09AE\u09CD\u09AA\u09BE\u09B8\u09C7\u09B0 \u099B\u09AC\u09BF")).trim().slice(0, 140),
    media_type: mediaType,
    category: String(params.category || (mediaType === "video" ? "\u0995\u09CD\u09AF\u09BE\u09AE\u09CD\u09AA\u09BE\u09B8 \u09AD\u09BF\u09A1\u09BF\u0993" : "\u0997\u09CD\u09AF\u09BE\u09B2\u09BE\u09B0\u09BF")).trim().slice(0, 60),
    file_url: cleanMediaUrl,
    storage_path: "",
    description: joinEncodedLink(String(params.description || "").trim().slice(0, 400), cleanLinkUrl || "", 400),
    created_at: now,
    updated_at: now
  };
  const { error: dbErr } = await client.from("school_media").insert(row);
  if (dbErr) {
    return {
      ok: false,
      status: 500,
      error: isSchemaMissingError(dbErr) ? "school_media \u099F\u09C7\u09AC\u09BF\u09B2 \u098F\u0996\u09A8\u0993 \u09A4\u09C8\u09B0\u09BF \u09B9\u09AF\u09BC\u09A8\u09BF\u0964" : String(dbErr.message || "\u09AE\u09BF\u09A1\u09BF\u09AF\u09BC\u09BE \u09B2\u09BF\u0982\u0995 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u09AC\u09CD\u09AF\u09B0\u09CD\u09A5 \u09B9\u09AF\u09BC\u09C7\u099B\u09C7\u0964")
    };
  }
  const mediaItem = mapMediaFromDb(row);
  broadcastSchoolUpdate("media", ["school_media"]);
  return {
    ok: true,
    status: 200,
    url: cleanMediaUrl,
    mediaType,
    mediaItem
  };
}
async function deleteMediaFromSupabase(id) {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: "Supabase \u0995\u09A8\u09AB\u09BF\u0997\u09BE\u09B0 \u0995\u09B0\u09BE \u09A8\u09C7\u0987\u0964" };
  }
  const cleanId = String(id || "").trim();
  if (!cleanId) return { ok: false, error: "\u0985\u09AC\u09C8\u09A7 \u09AE\u09BF\u09A1\u09BF\u09AF\u09BC\u09BE \u0986\u0987\u09A1\u09BF\u0964" };
  const { data: existing } = await client.from("school_media").select("id, storage_path").eq("id", cleanId).maybeSingle();
  if (existing && existing.storage_path) {
    const sp = String(existing.storage_path);
    await client.storage.from(STORAGE_BUCKET).remove([sp]).catch(() => {
    });
  }
  const { error } = await client.from("school_media").delete().eq("id", cleanId);
  if (error) {
    return { ok: false, error: String(error.message || "\u09AE\u09BF\u09A1\u09BF\u09AF\u09BC\u09BE \u09A1\u09BF\u09B2\u09BF\u099F \u09AC\u09CD\u09AF\u09B0\u09CD\u09A5 \u09B9\u09AF\u09BC\u09C7\u099B\u09C7\u0964") };
  }
  broadcastSchoolUpdate("media", ["school_media"]);
  return { ok: true };
}
var updateInvalidators = /* @__PURE__ */ new Set();
function registerPublicCacheInvalidator(fn) {
  if (typeof fn === "function") updateInvalidators.add(fn);
}
function broadcastSchoolUpdate(reason, tables = []) {
  for (const inv of updateInvalidators) {
    try {
      inv();
    } catch {
    }
  }
  const payload = JSON.stringify({
    type: "db-updated",
    reason,
    tables,
    ts: Date.now()
  });
  for (const res of sseClients) {
    try {
      res.write(`event: db-updated
data: ${payload}

`);
    } catch {
      sseClients.delete(res);
    }
  }
}
function registerSseClient(res) {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") {
    res.flushHeaders();
  }
  res.write(`event: connected
data: ${JSON.stringify({ realtimeConnected, ts: Date.now() })}

`);
  sseClients.add(res);
  if (!heartbeatTimer) {
    heartbeatTimer = setInterval(() => {
      if (sseClients.size === 0) return;
      for (const clientRes of sseClients) {
        try {
          clientRes.write(`: ping

`);
        } catch {
          sseClients.delete(clientRes);
        }
      }
    }, 25e3);
  }
  res.on("close", () => {
    sseClients.delete(res);
  });
}
async function loadMasterAuthFromSupabase(expectedEmail = "") {
  const client = getSupabaseClient();
  if (!client) return null;
  const targetEmail = expectedEmail.trim().toLowerCase();
  try {
    const { data, error } = await client.from("app_auth_store").select("id, email, salt, hash").eq("id", "master").maybeSingle();
    if (!error && data) {
      const email = String(data.email || "").trim().toLowerCase();
      const salt = String(data.salt || "");
      const hash = String(data.hash || "");
      if (email && salt && hash && (!targetEmail || email === targetEmail)) {
        return { email, salt, hash };
      }
    }
    if (error && !isSchemaMissingError(error)) {
      return null;
    }
  } catch {
  }
  try {
    const { data, error } = await client.from("office_docs").select("id, title, category, note").eq("id", "__master_auth_v1__").maybeSingle();
    if (error || !data) return null;
    if (String(data.category || "") !== "__system_auth__") return null;
    const parsed = JSON.parse(String(data.note || "{}"));
    const email = String(parsed.email || data.title || "").trim().toLowerCase();
    const salt = String(parsed.salt || "");
    const hash = String(parsed.hash || "");
    if (email && salt && hash && (!targetEmail || email === targetEmail)) {
      return { email, salt, hash };
    }
    return null;
  } catch {
    return null;
  }
}
async function saveMasterAuthToSupabase(cred) {
  const client = getSupabaseClient();
  if (!client) return false;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const cleanEmail = cred.email.trim().toLowerCase();
  try {
    const { error } = await client.from("app_auth_store").upsert(
      {
        id: "master",
        email: cleanEmail,
        salt: cred.salt,
        hash: cred.hash,
        updated_at: now
      },
      { onConflict: "id" }
    );
    if (!error) return true;
    if (!isSchemaMissingError(error)) return false;
  } catch {
  }
  try {
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__master_auth_v1__",
        title: cleanEmail,
        category: "__system_auth__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify({
          email: cleanEmail,
          salt: cred.salt,
          hash: cred.hash
        }),
        updated_at: now
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}
async function deleteMasterAuthFromSupabase() {
  const client = getSupabaseClient();
  if (!client) return false;
  let ok = false;
  try {
    const { error } = await client.from("app_auth_store").delete().eq("id", "master");
    if (!error) ok = true;
  } catch {
  }
  try {
    const { error } = await client.from("office_docs").delete().eq("id", "__master_auth_v1__");
    if (!error) ok = true;
  } catch {
  }
  return ok;
}
async function loadDeveloperAuthFromSupabase(expectedEmail = "") {
  const client = getSupabaseClient();
  if (!client) return null;
  const targetEmail = expectedEmail.trim().toLowerCase();
  try {
    const { data, error } = await client.from("app_auth_store").select("id, email, salt, hash").eq("id", "developer").maybeSingle();
    if (!error && data) {
      const email = String(data.email || "").trim().toLowerCase();
      const salt = String(data.salt || "");
      const hash = String(data.hash || "");
      if (email && salt && hash && (!targetEmail || email === targetEmail)) {
        return { email, salt, hash };
      }
    }
    if (error && !isSchemaMissingError(error)) {
      return null;
    }
  } catch {
  }
  try {
    const { data, error } = await client.from("office_docs").select("id, title, category, note").eq("id", "__developer_auth_v1__").maybeSingle();
    if (error || !data) return null;
    if (String(data.category || "") !== "__system_auth__") return null;
    const parsed = JSON.parse(String(data.note || "{}"));
    const email = String(parsed.email || data.title || "").trim().toLowerCase();
    const salt = String(parsed.salt || "");
    const hash = String(parsed.hash || "");
    if (email && salt && hash && (!targetEmail || email === targetEmail)) {
      return { email, salt, hash };
    }
    return null;
  } catch {
    return null;
  }
}
async function saveDeveloperAuthToSupabase(cred) {
  const client = getSupabaseClient();
  if (!client) return false;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const cleanEmail = cred.email.trim().toLowerCase();
  try {
    const { error } = await client.from("app_auth_store").upsert(
      {
        id: "developer",
        email: cleanEmail,
        salt: cred.salt,
        hash: cred.hash,
        updated_at: now
      },
      { onConflict: "id" }
    );
    if (!error) return true;
    if (!isSchemaMissingError(error)) return false;
  } catch {
  }
  try {
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__developer_auth_v1__",
        title: cleanEmail,
        category: "__system_auth__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify({
          email: cleanEmail,
          salt: cred.salt,
          hash: cred.hash
        }),
        updated_at: now
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}
async function deleteDeveloperAuthFromSupabase() {
  const client = getSupabaseClient();
  if (!client) return false;
  let ok = false;
  try {
    const { error } = await client.from("app_auth_store").delete().eq("id", "developer");
    if (!error) ok = true;
  } catch {
  }
  try {
    const { error } = await client.from("office_docs").delete().eq("id", "__developer_auth_v1__");
    if (!error) ok = true;
  } catch {
  }
  return ok;
}
async function loadCredentialVaultFromSupabase() {
  const client = getSupabaseClient();
  if (!client) return {};
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__credential_vault_v1__").maybeSingle();
    if (error || !data || String(data.category || "") !== "__system_auth__") {
      return {};
    }
    const parsed = JSON.parse(String(data.note || "{}"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}
async function saveCredentialVaultToSupabase(vault) {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const clean = {
      masterEncPassword: typeof vault.masterEncPassword === "string" ? vault.masterEncPassword : "",
      developerEncPassword: typeof vault.developerEncPassword === "string" ? vault.developerEncPassword : "",
      updatedAt: now
    };
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__credential_vault_v1__",
        title: "Encrypted Auth Credential Vault",
        category: "__system_auth__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify(clean),
        updated_at: now
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}
async function loadSessionSecretFromSupabase() {
  const client = getSupabaseClient();
  if (!client) return "";
  try {
    const { data, error } = await client.from("app_auth_store").select("id, hash").eq("id", "session_secret").maybeSingle();
    if (!error && data) {
      const s = String(data.hash || "").trim();
      if (s.length >= 32) return s;
    }
    if (error && !isSchemaMissingError(error)) {
      return "";
    }
  } catch {
  }
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__session_secret_v1__").maybeSingle();
    if (error || !data) return "";
    if (String(data.category || "") !== "__system_auth__") return "";
    const parsed = JSON.parse(String(data.note || "{}"));
    const s = String(parsed.sessionSecret || "").trim();
    return s.length >= 32 ? s : "";
  } catch {
    return "";
  }
}
async function saveSessionSecretToSupabase(secret) {
  const clean = String(secret || "").trim();
  if (clean.length < 32) return false;
  const client = getSupabaseClient();
  if (!client) return false;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  try {
    const { error } = await client.from("app_auth_store").upsert(
      {
        id: "session_secret",
        email: "__session_secret__",
        salt: "v1",
        hash: clean,
        updated_at: now
      },
      { onConflict: "id" }
    );
    if (!error) return true;
    if (!isSchemaMissingError(error)) return false;
  } catch {
  }
  try {
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__session_secret_v1__",
        title: "__session_secret__",
        category: "__system_auth__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify({ sessionSecret: clean }),
        updated_at: now
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}
async function loadTeacherMetaMapFromSupabase(client) {
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__teacher_profiles_v1__").maybeSingle();
    if (error || !data) return {};
    if (String(data.category || "") !== "__system_teacher_meta__") return {};
    const parsed = JSON.parse(String(data.note || "{}"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}
async function loadRoutineFromSupabase(client) {
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__class_routine_v1__").maybeSingle();
    if (error || !data) return null;
    if (String(data.category || "") !== "__system_routine__") return null;
    const parsed = JSON.parse(String(data.note || "null"));
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}
async function saveRoutineToSupabase(client, routineObj) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const { error } = await client.from("office_docs").upsert(
    {
      id: "__class_routine_v1__",
      title: "Class Routine Master Data",
      category: "__system_routine__",
      doc_date: now.slice(0, 10),
      note: JSON.stringify(routineObj),
      updated_at: now
    },
    { onConflict: "id" }
  );
  if (error) throw error;
}
async function loadExamSeatPlansFromSupabase(client) {
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__exam_seat_plans_v1__").maybeSingle();
    if (error || !data) return null;
    if (String(data.category || "") !== "__system_exam_seat_plans__") return null;
    const parsed = JSON.parse(String(data.note || "null"));
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}
async function saveExamSeatPlansToSupabase(client, seatPlansObj) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const { error } = await client.from("office_docs").upsert(
    {
      id: "__exam_seat_plans_v1__",
      title: "Exam Routine & Seat Plan Data",
      category: "__system_exam_seat_plans__",
      doc_date: now.slice(0, 10),
      note: JSON.stringify(seatPlansObj),
      updated_at: now
    },
    { onConflict: "id" }
  );
  if (error) throw error;
}
async function loadQuestionBankFromSupabase(client) {
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__question_bank_v1__").maybeSingle();
    if (error || !data) return [];
    if (String(data.category || "") !== "__system_question_bank__") return [];
    const parsed = JSON.parse(String(data.note || "[]"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
async function saveQuestionBankToSupabase(client, items) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const { error } = await client.from("office_docs").upsert(
    {
      id: "__question_bank_v1__",
      title: "Question Bank Archive",
      category: "__system_question_bank__",
      doc_date: now.slice(0, 10),
      note: JSON.stringify(items),
      updated_at: now
    },
    { onConflict: "id" }
  );
  if (error) throw error;
}
async function loadCircularsFromSupabase(client) {
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__school_circulars_v1__").maybeSingle();
    if (error || !data) return [];
    if (String(data.category || "") !== "__system_circulars__") return [];
    const parsed = JSON.parse(String(data.note || "[]"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
async function saveCircularsToSupabase(client, items) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const { error } = await client.from("office_docs").upsert(
    {
      id: "__school_circulars_v1__",
      title: "Institution Circulars Archive",
      category: "__system_circulars__",
      doc_date: now.slice(0, 10),
      note: JSON.stringify(items),
      updated_at: now
    },
    { onConflict: "id" }
  );
  if (error) throw error;
}
async function loadHomeworkFromSupabase(client) {
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__school_homework_v1__").maybeSingle();
    if (error || !data) return [];
    if (String(data.category || "") !== "__system_homework__") return [];
    const parsed = JSON.parse(String(data.note || "[]"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
async function saveHomeworkToSupabase(client, items) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const { error } = await client.from("office_docs").upsert(
    {
      id: "__school_homework_v1__",
      title: "School Homework Archive",
      category: "__system_homework__",
      doc_date: now.slice(0, 10),
      note: JSON.stringify(items),
      updated_at: now
    },
    { onConflict: "id" }
  );
  if (error) throw error;
}
async function loadAchievementsFromSupabase(client) {
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__school_achievements_v1__").maybeSingle();
    if (error || !data) return [];
    if (String(data.category || "") !== "__system_achievements__") return [];
    const parsed = JSON.parse(String(data.note || "[]"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
async function saveAchievementsToSupabase(client, items) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const { error } = await client.from("office_docs").upsert(
    {
      id: "__school_achievements_v1__",
      title: "School Achievements & Gallery Archive",
      category: "__system_achievements__",
      doc_date: now.slice(0, 10),
      note: JSON.stringify(items),
      updated_at: now
    },
    { onConflict: "id" }
  );
  if (error) throw error;
}
async function loadFinancialAccountsFromSupabase(client) {
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__school_financial_accounts_v1__").maybeSingle();
    if (error || !data) return [];
    if (String(data.category || "") !== "__system_financial_accounts__") return [];
    const parsed = JSON.parse(String(data.note || "[]"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
async function saveFinancialAccountsToSupabase(client, items) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const { error } = await client.from("office_docs").upsert(
    {
      id: "__school_financial_accounts_v1__",
      title: "School Financial Accounts Archive",
      category: "__system_financial_accounts__",
      doc_date: now.slice(0, 10),
      note: JSON.stringify(items),
      updated_at: now
    },
    { onConflict: "id" }
  );
  if (error) throw error;
}
async function loadYearStateFromSupabase(client) {
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__school_years_v1__").maybeSingle();
    if (error || !data) return null;
    if (String(data.category || "") !== "__system_years__") return null;
    const parsed = JSON.parse(String(data.note || "null"));
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}
var PUBLIC_TEACHER_KEYS = [
  "id",
  "name",
  "nameBn",
  "nameEn",
  "shortCode",
  "teacherCode",
  "subject",
  "additionalSubjects",
  "subjects",
  "designation",
  "phone",
  "qualification",
  "joinDate",
  "classTeacherClass",
  "classTeacherSection",
  "teachingClasses",
  "teachingAssignments",
  "bloodGroup",
  "status",
  "photo"
];
function sanitizePublicTeacherForSnapshot(t) {
  if (!t || typeof t !== "object") return t;
  const tr = t;
  const out = {};
  for (const k of PUBLIC_TEACHER_KEYS) {
    if (!(k in tr) || tr[k] === void 0) continue;
    if (k === "photo") {
      const p = typeof tr.photo === "string" ? tr.photo : "";
      out.photo = p.startsWith("data:") && p.length > 4e3 ? "" : p;
    } else {
      out[k] = tr[k];
    }
  }
  return out;
}
function sanitizePublicYearState(raw) {
  if (!raw || typeof raw !== "object") return null;
  const rawSnaps = raw.yearSnapshots && typeof raw.yearSnapshots === "object" ? raw.yearSnapshots : {};
  const activeYr = String(raw.activeYear || "2026");
  const publicSnaps = {};
  for (const [yr, snap] of Object.entries(rawSnaps)) {
    if (!snap || typeof snap !== "object") continue;
    publicSnaps[yr] = {
      settings: snap.settings || null,
      classes: Array.isArray(snap.classes) ? snap.classes : [],
      subjects: Array.isArray(snap.subjects) ? snap.subjects : [],
      teachers: Array.isArray(snap.teachers) ? snap.teachers.map(sanitizePublicTeacherForSnapshot) : [],
      notices: Array.isArray(snap.notices) ? snap.notices : [],
      books: Array.isArray(snap.books) ? snap.books : [],
      routes: Array.isArray(snap.routes) ? snap.routes : [],
      costTypes: Array.isArray(snap.costTypes) ? snap.costTypes : [],
      // Keep routine only for the active year to cut public payload size sharply
      routine: yr === activeYr ? snap.routine || null : null,
      ...snap.seed2026Done === true ? { seed2026Done: true } : {},
      ...snap._userModified2026 === true ? { _userModified2026: true } : {}
    };
  }
  return {
    activeYear: activeYr,
    availableYears: Array.isArray(raw.availableYears) ? raw.availableYears : [],
    yearSnapshots: publicSnaps
  };
}
function normalizeSectionVisMap(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [k, v] of Object.entries(raw)) {
    const key = String(k || "").trim();
    if (!key || !Array.isArray(v)) continue;
    const cleaned = Array.from(
      new Set(v.map((item) => String(item || "").trim().replace(/\s+/g, " ")).filter(Boolean))
    );
    if (cleaned.length > 0) out[key] = cleaned;
  }
  return out;
}
async function loadClassVisibilityFromSupabase(client) {
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__class_visibility_v1__").maybeSingle();
    if (error || !data) return { byId: {}, byName: {}, secById: {}, secByName: {} };
    if (String(data.category || "") !== "__system_class_visibility__") {
      return { byId: {}, byName: {}, secById: {}, secByName: {} };
    }
    const parsed = JSON.parse(String(data.note || "{}"));
    return {
      byId: parsed?.byId && typeof parsed.byId === "object" ? parsed.byId : {},
      byName: parsed?.byName && typeof parsed.byName === "object" ? parsed.byName : {},
      secById: normalizeSectionVisMap(parsed?.secById),
      secByName: normalizeSectionVisMap(parsed?.secByName)
    };
  } catch {
    return { byId: {}, byName: {}, secById: {}, secByName: {} };
  }
}
async function saveClassVisibilityFromClassesToSupabase(client, classesList) {
  try {
    const byId = {};
    const byName = {};
    const secById = {};
    const secByName = {};
    for (const c of classesList) {
      if (!c) continue;
      const cid = String(c.id || "").trim();
      const cname = String(c.name || "").trim().replace(/\s+/g, " ");
      if (c.hidden) {
        if (cid) byId[cid] = true;
        if (cname) byName[cname] = true;
      }
      const secs = Array.isArray(c.sectionDetails) ? c.sectionDetails : [];
      const hiddenSecNames = Array.from(
        new Set(
          secs.filter((s) => Boolean(s && s.hidden)).map((s) => String(s?.name || "").trim().replace(/\s+/g, " ")).filter(Boolean)
        )
      );
      if (hiddenSecNames.length > 0) {
        if (cid) secById[cid] = hiddenSecNames;
        if (cname) secByName[cname] = hiddenSecNames;
      }
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    await client.from("office_docs").upsert(
      {
        id: "__class_visibility_v1__",
        title: "Class Academic Visibility Map",
        category: "__system_class_visibility__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify({ byId, byName, secById, secByName }),
        updated_at: now
      },
      { onConflict: "id" }
    );
  } catch {
  }
}
async function removeClassesFromVisibilityInSupabase(client, removedIds) {
  try {
    const cur = await loadClassVisibilityFromSupabase(client);
    const nextById = { ...cur.byId };
    const nextSecById = { ...cur.secById };
    let changed = false;
    for (const rid of removedIds) {
      const k = String(rid || "").trim();
      if (k && nextById[k]) {
        delete nextById[k];
        changed = true;
      }
      if (k && nextSecById[k]) {
        delete nextSecById[k];
        changed = true;
      }
    }
    if (!changed) return;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    await client.from("office_docs").upsert(
      {
        id: "__class_visibility_v1__",
        title: "Class Academic Visibility Map",
        category: "__system_class_visibility__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify({ byId: nextById, byName: cur.byName, secById: nextSecById, secByName: cur.secByName }),
        updated_at: now
      },
      { onConflict: "id" }
    );
  } catch {
  }
}
async function saveYearStateToSupabase(client, yearStateObj) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const { error } = await client.from("office_docs").upsert(
    {
      id: "__school_years_v1__",
      title: "School Multi-Year State & Archives",
      category: "__system_years__",
      doc_date: now.slice(0, 10),
      note: JSON.stringify(yearStateObj),
      updated_at: now
    },
    { onConflict: "id" }
  );
  if (error) throw error;
}
async function saveTeacherMetaToSupabase(client, recs, removedIds) {
  try {
    const cur = await loadTeacherMetaMapFromSupabase(client);
    for (const rid of removedIds) {
      const k = String(rid || "").trim();
      if (k) delete cur[k];
    }
    for (const r of recs) {
      const id = String(r.id || "").trim();
      if (!id) continue;
      cur[id] = {
        teacherCode: String(r.teacherCode || ""),
        designation: String(r.designation || ""),
        joinDate: String(r.joinDate || ""),
        monthlySalary: Number(r.monthlySalary || 0),
        monthlyAllowance: Number(r.monthlyAllowance || 0),
        classTeacherClass: String(r.classTeacherClass || ""),
        classTeacherSection: String(r.classTeacherSection || ""),
        teachingClasses: Array.isArray(r.teachingClasses) ? r.teachingClasses : [],
        teachingAssignments: Array.isArray(r.teachingAssignments) ? r.teachingAssignments : [],
        salaryHistory: Array.isArray(r.salaryHistory) ? r.salaryHistory : [],
        additionalSubjects: Array.isArray(r.additionalSubjects) ? r.additionalSubjects : [],
        subjects: Array.isArray(r.subjects) ? r.subjects : [],
        email: String(r.email || ""),
        bloodGroup: String(r.bloodGroup || ""),
        address: String(r.address || ""),
        status: String(r.status || "\u09B8\u0995\u09CD\u09B0\u09BF\u09AF\u09BC")
      };
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    await client.from("office_docs").upsert(
      {
        id: "__teacher_profiles_v1__",
        title: "Teacher Extended Profiles",
        category: "__system_teacher_meta__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify(cur),
        updated_at: now
      },
      { onConflict: "id" }
    );
  } catch {
  }
}
function mergeTeacherRow(r, meta, includeSalary) {
  const m = meta || {};
  const teachingClasses = Array.isArray(r.teaching_classes) && r.teaching_classes.length ? r.teaching_classes : Array.isArray(m.teachingClasses) ? m.teachingClasses : [];
  const teachingAssignments = Array.isArray(r.teaching_assignments) && r.teaching_assignments.length ? r.teaching_assignments : Array.isArray(m.teachingAssignments) ? m.teachingAssignments : [];
  const base = {
    id: String(r.id || ""),
    name: String(r.name || ""),
    teacherCode: String(r.teacher_code || m.teacherCode || ""),
    subject: String(r.subject || ""),
    additionalSubjects: Array.isArray(m.additionalSubjects) ? m.additionalSubjects : Array.isArray(r.additional_subjects) ? r.additional_subjects : [],
    subjects: Array.isArray(m.subjects) ? m.subjects : [],
    designation: String(r.designation || m.designation || ""),
    phone: String(r.phone || ""),
    qualification: String(r.qualification || ""),
    joinDate: String(r.join_date || m.joinDate || ""),
    classTeacherClass: String(r.class_teacher_class || m.classTeacherClass || ""),
    classTeacherSection: String(r.class_teacher_section || m.classTeacherSection || ""),
    teachingClasses,
    teachingAssignments,
    bloodGroup: String(r.blood_group || m.bloodGroup || ""),
    status: String(r.status || m.status || "\u09B8\u0995\u09CD\u09B0\u09BF\u09AF\u09BC"),
    photo: String(r.photo || "")
  };
  if (includeSalary) {
    base.email = String(r.email || m.email || "");
    base.address = String(r.address || m.address || "");
    base.monthlySalary = Number(r.monthly_salary || m.monthlySalary || 0);
    base.monthlyAllowance = Number(r.monthly_allowance || m.monthlyAllowance || 0);
    base.salaryHistory = Array.isArray(r.salary_history) && r.salary_history.length ? r.salary_history : Array.isArray(m.salaryHistory) ? m.salaryHistory : [];
  }
  return base;
}
function safeAdmissionImgRef(val) {
  if (typeof val !== "string") return "";
  const s = val.trim();
  if (/^https?:\/\//i.test(s)) return s;
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(s) && s.length <= 75e4) return s;
  return "";
}
function extractAdmissionMeta(r) {
  return {
    year: String(r.year || "").trim().slice(0, 16),
    studentUserId: String(r.studentUserId || "").trim().toUpperCase().slice(0, 48),
    nameEn: String(r.nameEn || "").trim().slice(0, 140),
    dob: String(r.dob || "").trim().slice(0, 40),
    dobInWords: String(r.dobInWords || "").trim().slice(0, 220),
    gender: String(r.gender || "").trim().slice(0, 32),
    nationality: String(r.nationality || r.fatherNationality || r.motherNationality || "").trim().slice(0, 100),
    fatherName: String(r.fatherName || "").trim().slice(0, 140),
    fatherNameEn: String(r.fatherNameEn || "").trim().slice(0, 140),
    fatherNationality: String(r.fatherNationality || r.nationality || "").trim().slice(0, 100),
    motherName: String(r.motherName || "").trim().slice(0, 140),
    motherNameEn: String(r.motherNameEn || "").trim().slice(0, 140),
    motherNationality: String(r.motherNationality || "").trim().slice(0, 100),
    birthPlace: String(r.birthPlace || "").trim().slice(0, 160),
    birthPlaceEn: String(r.birthPlaceEn || "").trim().slice(0, 160),
    presentAddress: String(r.presentAddress || "").trim().slice(0, 320),
    permanentAddress: String(r.permanentAddress || "").trim().slice(0, 320),
    permanentAddressEn: String(r.permanentAddressEn || "").trim().slice(0, 320),
    linkedStudentId: String(r.linkedStudentId || "").trim().slice(0, 80),
    assignedRoll: Number(r.assignedRoll) > 0 ? Math.round(Number(r.assignedRoll)) : 0,
    approvedAt: String(r.approvedAt || "").trim().slice(0, 40),
    paymentMethod: String(r.paymentMethod || "").trim().slice(0, 64),
    paymentAccount: String(r.paymentAccount || "").trim().slice(0, 140),
    paymentTxId: String(r.paymentTxId || "").trim().slice(0, 100),
    paymentAmount: Number(r.paymentAmount) > 0 ? Math.round(Number(r.paymentAmount)) : 0,
    paymentReceiptUrl: safeAdmissionImgRef(r.paymentReceiptUrl),
    paymentReceiptStoragePath: String(r.paymentReceiptStoragePath || "").trim().slice(0, 260),
    photo: safeAdmissionImgRef(r.photo || r.studentPhotoUrl),
    birthCertificateUrl: safeAdmissionImgRef(r.birthCertificateUrl),
    birthCertificateStoragePath: String(r.birthCertificateStoragePath || "").trim().slice(0, 260),
    studentPhotoUrl: safeAdmissionImgRef(r.studentPhotoUrl || r.photo),
    studentPhotoStoragePath: String(r.studentPhotoStoragePath || "").trim().slice(0, 260)
  };
}
async function uploadPublicAdmissionImage(client, source, subFolder) {
  const s = String(source || "").trim();
  if (!s) return { url: "", storagePath: "" };
  if (/^https?:\/\//i.test(s)) return { url: s, storagePath: "" };
  const match = s.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\r\n]+)$/i);
  if (!match) return { url: "", storagePath: "" };
  const mime = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
  const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
  const buffer = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
  if (!buffer.length || buffer.length > 6 * 1024 * 1024) {
    return { url: "", storagePath: "" };
  }
  const storagePath = `admissions/${subFolder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  try {
    const { error: uploadErr } = await client.storage.from(STORAGE_BUCKET).upload(storagePath, buffer, {
      contentType: mime,
      upsert: false
    });
    if (!uploadErr) {
      const { data: urlData } = client.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
      if (urlData?.publicUrl) {
        return { url: urlData.publicUrl, storagePath };
      }
    }
  } catch {
  }
  return { url: s.length <= 75e4 ? s : "", storagePath: "" };
}
async function loadAdmissionDetailsMapFromSupabase(client) {
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__admission_details_v1__").maybeSingle();
    if (error || !data) return {};
    if (String(data.category || "") !== "__system_admission_details__") return {};
    const parsed = JSON.parse(String(data.note || "{}"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}
async function saveAdmissionDetailsMapToSupabase(client, detailsMap) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const { error } = await client.from("office_docs").upsert(
    {
      id: "__admission_details_v1__",
      title: "Online Admission Extended Details & Documents",
      category: "__system_admission_details__",
      doc_date: now.slice(0, 10),
      note: JSON.stringify(detailsMap),
      updated_at: now
    },
    { onConflict: "id" }
  );
  if (error) throw error;
}
async function loadStudentAuthMapFromSupabase() {
  const client = getSupabaseClient();
  if (!client) return {};
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__student_auth_v1__").maybeSingle();
    if (error || !data || String(data.category || "") !== "__system_student_auth__") return {};
    const parsed = JSON.parse(String(data.note || "{}"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}
async function saveStudentAuthMapToSupabase(authMap) {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__student_auth_v1__",
        title: "Student Portal Credentials",
        category: "__system_student_auth__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify(authMap),
        updated_at: now
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}
async function loadAdmissionByIdFromSupabase(admissionId) {
  const client = getSupabaseClient();
  if (!client || !admissionId) return null;
  try {
    const { data: row, error } = await client.from("admissions").select("*").eq("id", admissionId).maybeSingle();
    if (error || !row) return null;
    const detailsMap = await loadAdmissionDetailsMapFromSupabase(client);
    const extra = detailsMap[admissionId] && typeof detailsMap[admissionId] === "object" ? detailsMap[admissionId] : {};
    return {
      ...extra,
      id: String(row.id || ""),
      name: String(row.name || ""),
      cls: String(row.cls || ""),
      section: String(row.section || "\u0995"),
      guardian: String(row.guardian || ""),
      phone: String(row.phone || ""),
      address: String(row.address || ""),
      status: String(row.status || "pending"),
      date: String(row.apply_date || "")
    };
  } catch {
    return null;
  }
}
async function loadStudentFeePaymentsFromSupabase() {
  const client = getSupabaseClient();
  if (!client) return [];
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__student_fee_payments_v1__").maybeSingle();
    if (error || !data || String(data.category || "") !== "__system_student_fee_payments__") return [];
    const parsed = JSON.parse(String(data.note || "[]"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
async function saveStudentFeePaymentsToSupabase(list) {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__student_fee_payments_v1__",
        title: "Student Fee Payment Submissions",
        category: "__system_student_fee_payments__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify(list),
        updated_at: now
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}
function enrichPaymentHistoryWithReceipts(historyRows, feePayments) {
  if (!Array.isArray(historyRows) || !historyRows.length) return [];
  const validPays = (Array.isArray(feePayments) ? feePayments : []).filter(
    (p) => p && String(p.receiptUrl || "").trim() && String(p.status || "") !== "rejected"
  );
  if (!validPays.length) return historyRows;
  return historyRows.map((h) => {
    if (!h || String(h.receiptUrl || "").trim()) return h;
    const hPid = String(h.paymentId || "").trim();
    const hSid = String(h.studentId || "").trim();
    const hAmt = Math.round(Number(h.amount || 0));
    const hDate = String(h.date || "").slice(0, 10);
    const hHead = String(h.head || "").trim();
    const hNote = String(h.note || "");
    const matched = (hPid ? validPays.find((p) => String(p.id || "") === hPid) : void 0) || validPays.find((p) => {
      const pSid = String(p.studentId || "").trim();
      if (hSid && pSid && pSid !== hSid) return false;
      if (!hSid && !pSid) return false;
      if (hSid && !pSid) return false;
      const pAmt = Math.round(Number(p.amount || 0));
      if (pAmt !== hAmt) return false;
      const pTx = String(p.paymentTxId || "").trim();
      if (pTx && hNote.includes(pTx)) return true;
      const pDate = String(p.paymentDate || p.submittedAt || "").slice(0, 10);
      const pHead = String(p.feeHead || "").trim();
      const sameDate = Boolean(hDate && pDate && hDate === pDate);
      const sameHead = Boolean(hHead && pHead && (hHead === pHead || hHead.startsWith(pHead)));
      return sameDate && sameHead;
    }) || validPays.find((p) => {
      const pSid = String(p.studentId || "").trim();
      if (!hSid || pSid !== hSid) return false;
      const pAmt = Math.round(Number(p.amount || 0));
      if (pAmt !== hAmt) return false;
      const pDate = String(p.paymentDate || p.submittedAt || "").slice(0, 10);
      return Boolean(hDate && pDate && hDate === pDate);
    });
    if (!matched) return h;
    return {
      ...h,
      receiptUrl: String(matched.receiptUrl || ""),
      paymentId: hPid || String(matched.id || "")
    };
  });
}
async function uploadFeeReceiptImageToSupabase(receiptDataUrl) {
  const client = getSupabaseClient();
  const s = String(receiptDataUrl || "").trim();
  if (!s) return { url: "", storagePath: "" };
  if (/^https?:\/\//i.test(s)) return { url: s, storagePath: "" };
  if (!client) return { url: s.length <= 75e4 ? s : "", storagePath: "" };
  return uploadPublicAdmissionImage(client, s, "fee-receipts");
}
async function loadRecruitmentApplicationsFromSupabase() {
  const client = getSupabaseClient();
  if (!client) return [];
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__school_recruitment_v1__").maybeSingle();
    if (error || !data || String(data.category || "") !== "__system_recruitment__") return [];
    const parsed = JSON.parse(String(data.note || "[]"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
async function saveRecruitmentApplicationsToSupabase(list) {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__school_recruitment_v1__",
        title: "Recruitment Applications Archive",
        category: "__system_recruitment__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify(list),
        updated_at: now
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}
async function uploadRecruitmentAssetToSupabase(source, subFolder, allowPdf = false) {
  const s = String(source || "").trim();
  if (!s) return { url: "", storagePath: "" };
  if (/^https?:\/\//i.test(s)) {
    try {
      const parsed = new URL(s);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return { url: parsed.toString(), storagePath: "" };
      }
    } catch {
      return { url: "", storagePath: "" };
    }
  }
  const match = s.match(/^data:((?:image\/(?:jpeg|jpg|png|webp))|(?:application\/pdf));base64,([A-Za-z0-9+/=\r\n]+)$/i);
  if (!match) return { url: "", storagePath: "" };
  const rawMime = match[1].toLowerCase();
  const mime = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
  if (mime === "application/pdf" && !allowPdf) {
    return { url: "", storagePath: "" };
  }
  const ext = mime === "application/pdf" ? "pdf" : mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
  const buffer = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
  const maxBytes = mime === "application/pdf" ? 8 * 1024 * 1024 : 5 * 1024 * 1024;
  if (!buffer.length || buffer.length > maxBytes) {
    return { url: "", storagePath: "" };
  }
  const client = getSupabaseClient();
  if (client) {
    const storagePath = `recruitment/${subFolder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    try {
      const { error: uploadErr } = await client.storage.from(STORAGE_BUCKET).upload(storagePath, buffer, {
        contentType: mime,
        upsert: false
      });
      if (!uploadErr) {
        const { data: urlData } = client.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
        if (urlData?.publicUrl) {
          return { url: urlData.publicUrl, storagePath };
        }
      }
    } catch {
    }
  }
  return { url: s.length <= 3e6 ? s : "", storagePath: "" };
}
async function deleteRecruitmentStorageFilesFromSupabase(paths) {
  const client = getSupabaseClient();
  const cleanPaths = (paths || []).map((p) => String(p || "").trim()).filter(Boolean);
  if (!client || cleanPaths.length === 0) return;
  await client.storage.from(STORAGE_BUCKET).remove(cleanPaths).catch(() => {
  });
}
async function loadStudentScopedBundleFromSupabase(params) {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const admissionId = String(params.admissionId || "").trim();
    const linkedStudentId = String(params.linkedStudentId || "").trim();
    const studentUserId = String(params.studentUserId || "").trim().toUpperCase();
    const [baseAdmObj, detailsMap, allAdmissionsRes, allStudentsRes, costsRes, payHistRes, resultsRes, feeSubs] = await Promise.all([
      admissionId ? loadAdmissionByIdFromSupabase(admissionId) : Promise.resolve(null),
      loadAdmissionDetailsMapFromSupabase(client),
      fetchAllRows(client, "admissions", "*", "id"),
      fetchAllRows(client, "students", "*", "id"),
      fetchAllRows(client, "student_costs", "*", "id"),
      fetchAllRows(client, "student_payment_history", "*", "id"),
      fetchAllRows(client, "results", "*", "id"),
      loadStudentFeePaymentsFromSupabase()
    ]);
    const activeStudentIds = new Set(allStudentsRes.rows.map((r) => String(r.id || "")));
    let admObj = baseAdmObj;
    if (studentUserId) {
      const matchingAdmissions = allAdmissionsRes.rows.map((row) => {
        const id = String(row.id || "");
        const extra = detailsMap[id] && typeof detailsMap[id] === "object" ? detailsMap[id] : {};
        return {
          ...extra,
          id,
          name: String(row.name || ""),
          cls: String(row.cls || ""),
          section: String(row.section || "\u0995"),
          guardian: String(row.guardian || ""),
          phone: String(row.phone || ""),
          address: String(row.address || ""),
          status: String(row.status || "pending"),
          date: String(row.apply_date || "")
        };
      }).filter(
        (a) => String(a.status || "") === "approved" && String(a.studentUserId || "").trim().toUpperCase() === studentUserId
      );
      const activeYearMatch = matchingAdmissions.find((a) => activeStudentIds.has(String(a.linkedStudentId || "")));
      if (activeYearMatch) {
        admObj = activeYearMatch;
      } else if (!admObj && matchingAdmissions.length > 0) {
        matchingAdmissions.sort((a, b) => Number(b.year || 0) - Number(a.year || 0));
        admObj = matchingAdmissions[0];
      }
    }
    let matchedStudentRow;
    const admLinkedId = admObj ? String(admObj.linkedStudentId || "") : "";
    if (admLinkedId) {
      matchedStudentRow = allStudentsRes.rows.find((r) => String(r.id || "") === admLinkedId);
    }
    if (!matchedStudentRow && linkedStudentId) {
      matchedStudentRow = allStudentsRes.rows.find((r) => String(r.id || "") === linkedStudentId);
    }
    if (!matchedStudentRow && admObj) {
      matchedStudentRow = allStudentsRes.rows.find(
        (r) => String(r.name || "") === String(admObj.name || "") && String(r.cls || "") === String(admObj.cls || "") && String(r.phone || "") === String(admObj.phone || "")
      );
    }
    const sid = matchedStudentRow ? String(matchedStudentRow.id || "") : admLinkedId || linkedStudentId;
    const student = matchedStudentRow ? {
      id: sid,
      name: String(matchedStudentRow.name || ""),
      cls: String(matchedStudentRow.cls || ""),
      roll: Number(matchedStudentRow.roll || 0),
      section: String(matchedStudentRow.section || "\u0995"),
      guardian: String(matchedStudentRow.guardian || ""),
      phone: String(matchedStudentRow.phone || ""),
      payable: Number(matchedStudentRow.payable || 0),
      paid: Number(matchedStudentRow.paid || 0),
      photo: String(matchedStudentRow.photo || ""),
      admissionDate: String(matchedStudentRow.admission_date || "")
    } : null;
    const costs = sid ? costsRes.rows.filter((r) => String(r.student_id || "") === sid).map((r) => ({
      id: String(r.id || ""),
      studentId: sid,
      costTypeId: String(r.cost_type_id || ""),
      name: String(r.name || ""),
      amount: Number(r.amount || 0),
      paid: Number(r.paid || 0)
    })) : [];
    const paymentHistory = sid ? enrichPaymentHistoryWithReceipts(
      payHistRes.rows.filter((r) => String(r.student_id || "") === sid).map((r) => ({
        id: String(r.id || ""),
        studentId: sid,
        date: String(r.pay_date || ""),
        time: String(r.pay_time || ""),
        head: String(r.head || ""),
        amount: Number(r.amount || 0),
        note: String(r.note || "")
      })).reverse(),
      feeSubs
    ) : [];
    const resultRow = sid ? resultsRes.rows.find((r) => String(r.student_id || "") === sid) : void 0;
    const resolvedAdmId = admObj ? String(admObj.id || admissionId) : admissionId;
    const resolvedYear = admObj && admObj.year ? String(admObj.year) : "";
    const ownSubmissions = feeSubs.filter((f) => {
      const fYr = String(
        f.year || (typeof f.paymentDate === "string" && /^\d{4}/.test(f.paymentDate) ? f.paymentDate.slice(0, 4) : "") || (typeof f.submittedAt === "string" && /^\d{4}/.test(f.submittedAt) ? f.submittedAt.slice(0, 4) : "")
      ).trim();
      if (resolvedYear && fYr !== resolvedYear) return false;
      return Boolean(
        resolvedAdmId && f.admissionId === resolvedAdmId || studentUserId && f.studentUserId.toUpperCase() === studentUserId || sid && f.studentId === sid
      );
    });
    return {
      admission: admObj,
      student,
      costs,
      paymentHistory,
      feeSubmissions: ownSubmissions,
      results: resultRow && typeof resultRow.marks === "object" ? resultRow.marks : null
    };
  } catch {
    return null;
  }
}
var SEED_2026_MARKER_ID = "__seed_2026_full10_v1__";
var seed2026CompletedInMem = false;
var seed2026InFlight = null;
async function ensure2026TenFullInfoSeedInSupabase() {
  if (seed2026CompletedInMem) {
    return { ok: true, seeded: false, alreadySeeded: true };
  }
  if (seed2026InFlight) {
    return seed2026InFlight;
  }
  seed2026InFlight = (async () => {
    const client = getSupabaseClient();
    if (!client) {
      return { ok: false, seeded: false };
    }
    try {
      const { data: markerRow, error: markerErr } = await client.from("office_docs").select("id").eq("id", SEED_2026_MARKER_ID).maybeSingle();
      if (markerErr && isSchemaMissingError(markerErr)) {
        return { ok: false, seeded: false };
      }
      if (markerRow && markerRow.id === SEED_2026_MARKER_ID) {
        seed2026CompletedInMem = true;
        return { ok: true, seeded: false, alreadySeeded: true };
      }
      const fullSnap = await loadFullSnapshot(true);
      if (!fullSnap.ok || !fullSnap.data) {
        return { ok: false, seeded: false };
      }
      const d = fullSnap.data;
      const rawYearState = d.yearState && typeof d.yearState === "object" ? d.yearState : {};
      const activeYr = String(rawYearState.activeYear || "2026").trim() || "2026";
      const availYears = Array.isArray(rawYearState.availableYears) ? rawYearState.availableYears : ["2024", "2025", "2026", "2027", "2028"];
      const prevSnaps = rawYearState.yearSnapshots && typeof rawYearState.yearSnapshots === "object" ? { ...rawYearState.yearSnapshots } : {};
      const base2026Snap = prevSnaps["2026"] && typeof prevSnaps["2026"] === "object" ? { ...prevSnaps["2026"] } : {};
      const clsList = Array.isArray(base2026Snap.classes) && base2026Snap.classes.length ? base2026Snap.classes : Array.isArray(d.classes) && d.classes.length ? d.classes : [];
      const costTypeList = Array.isArray(base2026Snap.costTypes) && base2026Snap.costTypes.length ? base2026Snap.costTypes : Array.isArray(d.costTypes) && d.costTypes.length ? d.costTypes : [];
      if (!clsList.length) {
        return { ok: false, seeded: false };
      }
      const existing2026Students = Array.isArray(base2026Snap.students) && base2026Snap.students.length ? base2026Snap.students : activeYr === "2026" && Array.isArray(d.students) ? d.students : [];
      const existing2026Admissions = Array.isArray(base2026Snap.admissions) && base2026Snap.admissions.length ? base2026Snap.admissions : Array.isArray(d.admissions) ? d.admissions.filter(
        (a) => !a.year || String(a.year) === "2026"
      ) : [];
      const existing2026Costs = Array.isArray(base2026Snap.studentCosts) && base2026Snap.studentCosts.length ? base2026Snap.studentCosts : activeYr === "2026" && Array.isArray(d.studentCosts) ? d.studentCosts : [];
      const existing2026History = Array.isArray(base2026Snap.paymentHistory) && base2026Snap.paymentHistory.length ? base2026Snap.paymentHistory : activeYr === "2026" && Array.isArray(d.paymentHistory) ? d.paymentHistory : [];
      const checkSnap = {
        classes: clsList,
        students: existing2026Students,
        admissions: existing2026Admissions,
        seed2026Done: Boolean(base2026Snap.seed2026Done),
        _userModified2026: Boolean(base2026Snap._userModified2026)
      };
      const needsSeed = Boolean(yearSnapshotNeeds2026TenFullInfoSeed(checkSnap, clsList));
      const now = (/* @__PURE__ */ new Date()).toISOString();
      if (!needsSeed) {
        await client.from("office_docs").upsert(
          {
            id: SEED_2026_MARKER_ID,
            title: "2026 Full Info 10x Seed Marker",
            category: "__system_seed__",
            doc_date: now.slice(0, 10),
            note: JSON.stringify({ seededAt: now, count: existing2026Students.length }),
            updated_at: now
          },
          { onConflict: "id" }
        );
        seed2026CompletedInMem = true;
        return { ok: true, seeded: false, alreadySeeded: true };
      }
      const upgraded = buildTenFullInfoStudentsData({
        classes: clsList,
        costTypes: costTypeList,
        existingStudents: existing2026Students,
        existingAdmissions: existing2026Admissions,
        existingStudentCosts: existing2026Costs,
        existingPaymentHistory: existing2026History,
        targetYear: "2026",
        perSectionTarget: 10,
        useCapacity: false,
        preserveOnlyComplete: true
      });
      const next2026Snap = {
        ...base2026Snap,
        settings: base2026Snap.settings || d.settings || {},
        classes: clsList,
        costTypes: costTypeList,
        subjects: Array.isArray(base2026Snap.subjects) && base2026Snap.subjects.length ? base2026Snap.subjects : d.subjects || [],
        teachers: Array.isArray(base2026Snap.teachers) && base2026Snap.teachers.length ? base2026Snap.teachers : d.teachers || [],
        notices: Array.isArray(base2026Snap.notices) ? base2026Snap.notices : d.notices || [],
        books: Array.isArray(base2026Snap.books) ? base2026Snap.books : d.books || [],
        routes: Array.isArray(base2026Snap.routes) ? base2026Snap.routes : d.routes || [],
        routine: base2026Snap.routine || d.routine || null,
        students: upgraded.students,
        admissions: upgraded.admissions,
        studentCosts: upgraded.studentCosts,
        paymentHistory: upgraded.paymentHistory
      };
      const nextSnaps = {
        ...prevSnaps,
        "2026": next2026Snap
      };
      const nextYearState = {
        activeYear: activeYr,
        availableYears: availYears.includes("2026") ? availYears : ["2026", ...availYears],
        yearSnapshots: nextSnaps
      };
      const syncChanges = {
        admissions: upgraded.admissions,
        yearState: nextYearState
      };
      if (activeYr === "2026") {
        syncChanges.students = upgraded.students;
        syncChanges.studentCosts = upgraded.studentCosts;
        syncChanges.paymentHistory = upgraded.paymentHistory;
      }
      const syncRes = await syncSlicesToSupabase(syncChanges, {}, { isMaster: true });
      if (!syncRes.ok) {
        return { ok: false, seeded: false };
      }
      await client.from("office_docs").upsert(
        {
          id: SEED_2026_MARKER_ID,
          title: "2026 Full Info 10x Seed Marker",
          category: "__system_seed__",
          doc_date: now.slice(0, 10),
          note: JSON.stringify({ seededAt: now, count: upgraded.students.length }),
          updated_at: now
        },
        { onConflict: "id" }
      );
      seed2026CompletedInMem = true;
      return {
        ok: true,
        seeded: true,
        students: upgraded.students,
        admissions: upgraded.admissions,
        studentCosts: upgraded.studentCosts,
        paymentHistory: upgraded.paymentHistory,
        yearState: nextYearState
      };
    } catch {
      return { ok: false, seeded: false };
    } finally {
      seed2026InFlight = null;
    }
  })();
  return seed2026InFlight;
}
async function loadStaffAccountsFromSupabase() {
  const client = getSupabaseClient();
  if (!client) return { ok: false, found: false, accounts: [] };
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__staff_auth_v1__").maybeSingle();
    if (error) return { ok: false, found: false, accounts: [] };
    if (!data || String(data.category || "") !== "__system_staff_auth__") {
      return { ok: true, found: false, accounts: [] };
    }
    const parsed = JSON.parse(String(data.note || "[]"));
    return {
      ok: true,
      found: true,
      accounts: Array.isArray(parsed) ? parsed : []
    };
  } catch {
    return { ok: false, found: false, accounts: [] };
  }
}
async function saveStaffAccountsToSupabase(accounts) {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__staff_auth_v1__",
        title: "Teacher & Staff Auth Accounts",
        category: "__system_staff_auth__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify(accounts),
        updated_at: now
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}
async function uploadStaffAccountPhotoToSupabase(source) {
  const s = String(source || "").trim();
  if (!s) return { url: "", storagePath: "" };
  if (/^https?:\/\//i.test(s)) {
    try {
      const parsed = new URL(s);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return { url: parsed.toString(), storagePath: "" };
      }
    } catch {
      return { url: "", storagePath: "" };
    }
  }
  const match = s.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\r\n]+)$/i);
  if (!match) return { url: "", storagePath: "" };
  const rawMime = match[1].toLowerCase();
  const mime = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
  const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
  const buffer = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
  if (!buffer.length || buffer.length > 5 * 1024 * 1024) {
    return { url: "", storagePath: "" };
  }
  const client = getSupabaseClient();
  if (client) {
    const storagePath = `staff-accounts/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    try {
      const { error: uploadErr } = await client.storage.from(STORAGE_BUCKET).upload(storagePath, buffer, {
        contentType: mime,
        upsert: false
      });
      if (!uploadErr) {
        const { data: urlData } = client.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
        if (urlData?.publicUrl) {
          return { url: urlData.publicUrl, storagePath };
        }
      }
    } catch {
    }
  }
  return { url: s.length <= 25e5 ? s : "", storagePath: "" };
}
async function deleteStaffAccountPhotoFromSupabase(storagePath) {
  const client = getSupabaseClient();
  const p = String(storagePath || "").trim();
  if (!client || !p) return;
  await client.storage.from(STORAGE_BUCKET).remove([p]).catch(() => {
  });
}
var DEV_SETTING_KEYS = [
  "devPhoto",
  "devName",
  "devNameEn",
  "devTitleBn",
  "devTitleEn",
  "devAddress",
  "devAddressEn",
  "devMobile",
  "devEmail",
  "devFb",
  "devWa",
  "devYt",
  "devIg",
  "devTg",
  "devWeb"
];
var DEFAULT_DEV_PROFILE = {
  devPhoto: "",
  devName: "\u09AE\u09CB\u0983 \u09B8\u09BF\u099C\u09C1 \u0986\u09B9\u09AE\u09C7\u09A6",
  devNameEn: "Md. Sizu Ahmed",
  devTitleBn: "\u09AB\u09C1\u09B2-\u09B8\u09CD\u099F\u09CD\u09AF\u09BE\u0995 \u0993\u09DF\u09C7\u09AC \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0",
  devTitleEn: "Full-Stack Web Developer",
  devAddress: "\u09AE\u09BF\u09B0\u09AA\u09C1\u09B0-\u09E7\u09E6, \u09A2\u09BE\u0995\u09BE-\u09E7\u09E8\u09E7\u09EC, \u09AC\u09BE\u0982\u09B2\u09BE\u09A6\u09C7\u09B6",
  devAddressEn: "Mirpur-10, Dhaka-1216, Bangladesh",
  devMobile: "01711-000100",
  devEmail: "sizu111@gmail.com",
  devFb: "https://www.facebook.com/",
  devWa: "https://wa.me/8801711000100",
  devYt: "https://www.youtube.com/",
  devIg: "https://www.instagram.com/",
  devTg: "https://t.me/",
  devWeb: "https://github.com/"
};
function sanitizeDevHttpUrl(raw) {
  if (typeof raw !== "string") return "";
  const s = raw.trim().slice(0, 500);
  if (!s) return "";
  try {
    const parsed = new URL(s);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return "";
  }
  return "";
}
function sanitizeDevPhotoValue(raw) {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s) return "";
  if (/^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\r\n]+$/i.test(s)) {
    return s.length <= 26e5 ? s : "";
  }
  if (/^\/(?:assets|api\/media)\/[A-Za-z0-9._\-\/]+$/.test(s) && !s.includes("..")) {
    return s.slice(0, 600);
  }
  return sanitizeDevHttpUrl(s);
}
function sanitizeDeveloperProfile(raw, fallbackBase) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const fb = fallbackBase && typeof fallbackBase === "object" && !Array.isArray(fallbackBase) ? fallbackBase : DEFAULT_DEV_PROFILE;
  const pickText = (k, maxLen = 240) => {
    const val = k in src ? src[k] : fb[k];
    return typeof val === "string" ? val.trim().slice(0, maxLen) : "";
  };
  const pickUrl = (k) => {
    const val = k in src ? src[k] : fb[k];
    return sanitizeDevHttpUrl(val);
  };
  return {
    devPhoto: sanitizeDevPhotoValue("devPhoto" in src ? src.devPhoto : fb.devPhoto),
    devName: pickText("devName", 160),
    devNameEn: pickText("devNameEn", 160),
    devTitleBn: pickText("devTitleBn", 160),
    devTitleEn: pickText("devTitleEn", 160),
    devAddress: pickText("devAddress", 300),
    devAddressEn: pickText("devAddressEn", 300),
    devMobile: pickText("devMobile", 60),
    devEmail: pickText("devEmail", 160),
    devFb: pickUrl("devFb"),
    devWa: pickUrl("devWa"),
    devYt: pickUrl("devYt"),
    devIg: pickUrl("devIg"),
    devTg: pickUrl("devTg"),
    devWeb: pickUrl("devWeb")
  };
}
async function loadDeveloperProfileFromSupabase(clientArg) {
  const client = clientArg || getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__developer_profile_v1__").maybeSingle();
    if (error || !data || String(data.category || "") !== "__system_developer_profile__") {
      return null;
    }
    const parsed = JSON.parse(String(data.note || "null"));
    if (!parsed || typeof parsed !== "object") return null;
    const rawProfile = parsed.profile && typeof parsed.profile === "object" ? parsed.profile : parsed;
    return sanitizeDeveloperProfile(rawProfile, DEFAULT_DEV_PROFILE);
  } catch {
    return null;
  }
}
async function saveDeveloperProfileToSupabase(profile) {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const cleanProfile = sanitizeDeveloperProfile(profile, DEFAULT_DEV_PROFILE);
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__developer_profile_v1__",
        title: "Footer Developer Profile & Photo",
        category: "__system_developer_profile__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify({ configured: true, updatedAt: now, profile: cleanProfile }),
        updated_at: now
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}
var LEADERSHIP_PROFILE_KEYS = [
  "founderName",
  "founderPhoto",
  "founderMsg",
  "principalPhoto",
  "vicePrincipalName",
  "vicePrincipalPhoto",
  "vicePrincipalMsg"
];
var DEFAULT_LEADERSHIP_PROFILES = {
  founderName: "",
  founderPhoto: "",
  founderMsg: "",
  principalPhoto: "",
  vicePrincipalName: "",
  vicePrincipalPhoto: "",
  vicePrincipalMsg: ""
};
function sanitizeLeadershipProfiles(raw, fallbackBase) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const fb = fallbackBase && typeof fallbackBase === "object" && !Array.isArray(fallbackBase) ? fallbackBase : DEFAULT_LEADERSHIP_PROFILES;
  const pickText = (k, maxLen = 200) => {
    const val = k in src ? src[k] : fb[k];
    return typeof val === "string" ? val.trim().slice(0, maxLen) : "";
  };
  return {
    founderName: pickText("founderName", 180),
    founderPhoto: sanitizeDevPhotoValue("founderPhoto" in src ? src.founderPhoto : fb.founderPhoto),
    founderMsg: pickText("founderMsg", 2400),
    principalPhoto: sanitizeDevPhotoValue("principalPhoto" in src ? src.principalPhoto : fb.principalPhoto),
    vicePrincipalName: pickText("vicePrincipalName", 180),
    vicePrincipalPhoto: sanitizeDevPhotoValue("vicePrincipalPhoto" in src ? src.vicePrincipalPhoto : fb.vicePrincipalPhoto),
    vicePrincipalMsg: pickText("vicePrincipalMsg", 2400)
  };
}
async function loadLeadershipProfilesFromSupabase(clientArg) {
  const client = clientArg || getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__leadership_profiles_v1__").maybeSingle();
    if (error || !data || String(data.category || "") !== "__system_leadership_profiles__") {
      return null;
    }
    const parsed = JSON.parse(String(data.note || "null"));
    if (!parsed || typeof parsed !== "object") return null;
    const rawProfiles = parsed.profiles && typeof parsed.profiles === "object" ? parsed.profiles : parsed;
    return sanitizeLeadershipProfiles(rawProfiles, DEFAULT_LEADERSHIP_PROFILES);
  } catch {
    return null;
  }
}
async function saveLeadershipProfilesToSupabase(profiles, clientArg) {
  const client = clientArg || getSupabaseClient();
  if (!client) return false;
  try {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const clean = sanitizeLeadershipProfiles(profiles, DEFAULT_LEADERSHIP_PROFILES);
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__leadership_profiles_v1__",
        title: "Founder, Principal & Vice-Principal Profiles",
        category: "__system_leadership_profiles__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify({ configured: true, updatedAt: now, profiles: clean }),
        updated_at: now
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}
var SITE_BRANDING_KEYS = [
  "faviconUrl",
  "headerLogo",
  "themeHeaderColor1",
  "themeHeaderColor2",
  "themeBodyColor1",
  "themeBodyColor2",
  "themeFooterColor1",
  "themeFooterColor2",
  "themeGlassAnimSpeed"
];
var DEFAULT_SITE_BRANDING = {
  faviconUrl: "",
  headerLogo: "",
  themeHeaderColor1: "",
  themeHeaderColor2: "",
  themeBodyColor1: "",
  themeBodyColor2: "",
  themeFooterColor1: "",
  themeFooterColor2: "",
  themeGlassAnimSpeed: "normal"
};
function sanitizeThemeHexValue(raw) {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s) return "";
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
  const short = s.match(/^#([0-9a-fA-F]{3})$/);
  if (short) {
    const h = short[1];
    return `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`.toLowerCase();
  }
  return "";
}
function sanitizeThemeSpeedValue(raw) {
  const v = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  return v === "calm" || v === "vivid" ? v : "normal";
}
function sanitizeFaviconValue(raw) {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s) return "";
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=\r\n]+$/i.test(s)) {
    return s.length <= 15e5 ? s : "";
  }
  if (/^\/(?:assets|api\/media)\/[A-Za-z0-9._\-\/]+$/.test(s) && !s.includes("..")) {
    return s.slice(0, 600);
  }
  return sanitizeDevHttpUrl(s);
}
function sanitizeSiteBranding(raw, fallbackBase) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const fb = fallbackBase && typeof fallbackBase === "object" && !Array.isArray(fallbackBase) ? fallbackBase : DEFAULT_SITE_BRANDING;
  return {
    faviconUrl: sanitizeFaviconValue("faviconUrl" in src ? src.faviconUrl : fb.faviconUrl),
    headerLogo: sanitizeFaviconValue("headerLogo" in src ? src.headerLogo : fb.headerLogo),
    themeHeaderColor1: sanitizeThemeHexValue("themeHeaderColor1" in src ? src.themeHeaderColor1 : fb.themeHeaderColor1),
    themeHeaderColor2: sanitizeThemeHexValue("themeHeaderColor2" in src ? src.themeHeaderColor2 : fb.themeHeaderColor2),
    themeBodyColor1: sanitizeThemeHexValue("themeBodyColor1" in src ? src.themeBodyColor1 : fb.themeBodyColor1),
    themeBodyColor2: sanitizeThemeHexValue("themeBodyColor2" in src ? src.themeBodyColor2 : fb.themeBodyColor2),
    themeFooterColor1: sanitizeThemeHexValue("themeFooterColor1" in src ? src.themeFooterColor1 : fb.themeFooterColor1),
    themeFooterColor2: sanitizeThemeHexValue("themeFooterColor2" in src ? src.themeFooterColor2 : fb.themeFooterColor2),
    themeGlassAnimSpeed: sanitizeThemeSpeedValue("themeGlassAnimSpeed" in src ? src.themeGlassAnimSpeed : fb.themeGlassAnimSpeed)
  };
}
async function loadSiteBrandingFromSupabase(clientArg) {
  const client = clientArg || getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__site_branding_v1__").maybeSingle();
    if (error || !data || String(data.category || "") !== "__system_site_branding__") {
      return null;
    }
    const parsed = JSON.parse(String(data.note || "null"));
    if (!parsed || typeof parsed !== "object") return null;
    const rawBrand = parsed.branding && typeof parsed.branding === "object" ? parsed.branding : parsed;
    return sanitizeSiteBranding(rawBrand, DEFAULT_SITE_BRANDING);
  } catch {
    return null;
  }
}
async function saveSiteBrandingToSupabase(branding, clientArg) {
  const client = clientArg || getSupabaseClient();
  if (!client) return false;
  try {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const clean = sanitizeSiteBranding(branding, DEFAULT_SITE_BRANDING);
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__site_branding_v1__",
        title: "Website Favicon & Branding",
        category: "__system_site_branding__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify({ configured: true, updatedAt: now, branding: clean }),
        updated_at: now
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}
async function uploadFaviconToSupabase(source) {
  const s = sanitizeFaviconValue(source);
  if (!s) return { url: "", storagePath: "" };
  if (!s.startsWith("data:image/")) return { url: s, storagePath: "" };
  const match = s.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif|x-icon|vnd\.microsoft\.icon));base64,([A-Za-z0-9+/=\r\n]+)$/i);
  if (!match) return { url: "", storagePath: "" };
  const rawMime = match[1].toLowerCase();
  const mime = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
  const ext = mime === "image/x-icon" || mime === "image/vnd.microsoft.icon" ? "ico" : mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : mime === "image/gif" ? "gif" : "jpg";
  const buffer = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
  if (!buffer.length || buffer.length > 15e5) {
    return { url: "", storagePath: "" };
  }
  const client = getSupabaseClient();
  if (client) {
    const storagePath = `site-branding/favicon-${Date.now()}-${crypto.randomUUID().slice(0, 6)}.${ext}`;
    try {
      const { error: uploadErr } = await client.storage.from(STORAGE_BUCKET).upload(storagePath, buffer, {
        contentType: mime,
        upsert: false
      });
      if (!uploadErr) {
        const { data: urlData } = client.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
        if (urlData?.publicUrl) {
          return { url: urlData.publicUrl, storagePath };
        }
      }
    } catch {
    }
  }
  return { url: s, storagePath: "" };
}
async function renameStudentUserIdInSupabase(oldUserId, newUserId, admissionId) {
  const client = getSupabaseClient();
  if (!client) return;
  const oldUid = oldUserId.trim().toUpperCase();
  const newUid = newUserId.trim().toUpperCase();
  if (!oldUid || !newUid || oldUid === newUid) return;
  try {
    const admMap = await loadAdmissionDetailsMapFromSupabase(client);
    let dirty = false;
    for (const [k, v] of Object.entries(admMap)) {
      if (!v || typeof v !== "object") continue;
      if (admissionId && k === admissionId || String(v.studentUserId || "").trim().toUpperCase() === oldUid) {
        admMap[k] = { ...v, studentUserId: newUid };
        dirty = true;
      }
    }
    if (dirty) {
      await saveAdmissionDetailsMapToSupabase(client, admMap);
    }
  } catch {
  }
}
var DEFAULT_SITE_BILLING_CONTROL = {
  billingNotice: false,
  finalLock: false,
  updatedAt: "",
  updatedBy: ""
};
function sanitizeSiteBillingControl(raw, fallbackBase) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const fb = fallbackBase && typeof fallbackBase === "object" ? fallbackBase : DEFAULT_SITE_BILLING_CONTROL;
  return {
    billingNotice: "billingNotice" in src ? Boolean(src.billingNotice) : Boolean(fb.billingNotice),
    finalLock: "finalLock" in src ? Boolean(src.finalLock) : Boolean(fb.finalLock),
    updatedAt: typeof src.updatedAt === "string" ? src.updatedAt.trim().slice(0, 64) : String(fb.updatedAt || ""),
    updatedBy: typeof src.updatedBy === "string" ? src.updatedBy.trim().slice(0, 160) : String(fb.updatedBy || "")
  };
}
async function loadSiteBillingControlFromSupabase(clientArg) {
  const client = clientArg || getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__site_billing_control_v1__").maybeSingle();
    if (error || !data || String(data.category || "") !== "__system_site_billing_control__") {
      return null;
    }
    const parsed = JSON.parse(String(data.note || "null"));
    if (!parsed || typeof parsed !== "object") return null;
    const rawCtrl = parsed.control && typeof parsed.control === "object" ? parsed.control : parsed;
    return sanitizeSiteBillingControl(rawCtrl, DEFAULT_SITE_BILLING_CONTROL);
  } catch {
    return null;
  }
}
async function saveSiteBillingControlToSupabase(control, clientArg) {
  const client = clientArg || getSupabaseClient();
  if (!client) return false;
  try {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const clean = sanitizeSiteBillingControl({
      ...control,
      updatedAt: control.updatedAt || now
    });
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__site_billing_control_v1__",
        title: "Developer Website Billing & Read-Only Lock Control",
        category: "__system_site_billing_control__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify({ configured: true, updatedAt: now, control: clean }),
        updated_at: now
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}
function sanitizeAuditChangedFields(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw.slice(0, 40)) {
    if (!item || typeof item !== "object") continue;
    const obj = item;
    const field = typeof obj.field === "string" ? obj.field.trim().slice(0, 80) : "";
    if (!field) continue;
    out.push({
      field,
      label: typeof obj.label === "string" ? obj.label.trim().slice(0, 120) : field,
      before: typeof obj.before === "string" ? obj.before.slice(0, 600) : String(obj.before ?? "").slice(0, 600),
      after: typeof obj.after === "string" ? obj.after.slice(0, 600) : String(obj.after ?? "").slice(0, 600)
    });
  }
  return out;
}
function stripSensitiveAuditFields(val) {
  if (!val || typeof val !== "object") return val;
  if (Array.isArray(val)) return val.map(stripSensitiveAuditFields);
  const obj = val;
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k === "salt" || k === "hash" || k === "encPassword" || k === "passwordPlain" || k === "password") {
      continue;
    }
    out[k] = v;
  }
  return out;
}
function sanitizeAuditLogEntry(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const s = raw;
  const id = typeof s.id === "string" && s.id.trim() ? s.id.trim().slice(0, 120) : "";
  const kind = s.kind === "delete" ? "delete" : "edit";
  const collectionKey = typeof s.collectionKey === "string" ? s.collectionKey.trim().slice(0, 80) : "";
  const recordId = typeof s.recordId === "string" ? s.recordId.trim().slice(0, 180) : "";
  if (!id || !collectionKey || !recordId) return null;
  const statusRaw = String(s.status || "pending").trim();
  const status = statusRaw === "approved" || statusRaw === "disapproved" ? statusRaw : "pending";
  return {
    id,
    kind,
    moduleId: typeof s.moduleId === "string" ? s.moduleId.trim().slice(0, 80) : collectionKey,
    collectionKey,
    recordId,
    recordLabel: typeof s.recordLabel === "string" ? s.recordLabel.trim().slice(0, 220) : recordId,
    summary: typeof s.summary === "string" ? s.summary.trim().slice(0, 400) : "",
    changedFields: sanitizeAuditChangedFields(s.changedFields),
    beforeData: s.beforeData !== void 0 ? stripSensitiveAuditFields(s.beforeData) : null,
    afterData: s.afterData !== void 0 ? stripSensitiveAuditFields(s.afterData) : null,
    actorId: typeof s.actorId === "string" ? s.actorId.trim().slice(0, 160) : "",
    actorRole: typeof s.actorRole === "string" ? s.actorRole.trim().slice(0, 40) : "",
    actorName: typeof s.actorName === "string" ? s.actorName.trim().slice(0, 160) : "",
    timestamp: typeof s.timestamp === "string" && s.timestamp.trim() ? s.timestamp.trim().slice(0, 64) : (/* @__PURE__ */ new Date()).toISOString(),
    status,
    reviewedBy: typeof s.reviewedBy === "string" ? s.reviewedBy.trim().slice(0, 160) : "",
    reviewedRole: typeof s.reviewedRole === "string" ? s.reviewedRole.trim().slice(0, 40) : "",
    reviewedAt: typeof s.reviewedAt === "string" ? s.reviewedAt.trim().slice(0, 64) : "",
    signature: typeof s.signature === "string" ? s.signature.trim().slice(0, 200) : "",
    reviewNote: typeof s.reviewNote === "string" ? s.reviewNote.trim().slice(0, 400) : "",
    year: typeof s.year === "string" ? s.year.trim().slice(0, 16) : ""
  };
}
function sanitizeAuditLogs(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const item of raw) {
    const clean = sanitizeAuditLogEntry(item);
    if (!clean || seen.has(clean.id)) continue;
    seen.add(clean.id);
    out.push(clean);
    if (out.length >= 1200) break;
  }
  return out;
}
async function loadAuditLogsFromSupabase(clientArg) {
  const client = clientArg || getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", "__audit_logs_v1__").maybeSingle();
    if (error || !data || String(data.category || "") !== "__system_audit_logs__") {
      return null;
    }
    const parsed = JSON.parse(String(data.note || "null"));
    if (!parsed || typeof parsed !== "object") return [];
    const list = Array.isArray(parsed.logs) ? parsed.logs : [];
    return sanitizeAuditLogs(list);
  } catch {
    return null;
  }
}
async function saveAuditLogsToSupabase(logs, clientArg, alreadySanitized = false) {
  const client = clientArg || getSupabaseClient();
  if (!client) return false;
  try {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const clean = alreadySanitized ? logs.slice(0, 1200) : sanitizeAuditLogs(logs);
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__audit_logs_v1__",
        title: "System Edit History Logs & Recycle Bin",
        category: "__system_audit_logs__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify({ updatedAt: now, logs: clean }),
        updated_at: now
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}
var DEFAULT_LIVE_CHAT_CONFIG = {
  enabled: true,
  whatsappNumber: "",
  welcomeMsgBn: "\u0986\u09B8\u09B8\u09BE\u09B2\u09BE\u09AE\u09C1 \u0986\u09B2\u09BE\u0987\u0995\u09C1\u09AE! \u0986\u09AE\u09BE\u09A6\u09C7\u09B0 \u09B8\u09CD\u0995\u09C1\u09B2 \u09B8\u09AE\u09CD\u09AA\u09B0\u09CD\u0995\u09C7 \u09AF\u09C7\u0995\u09CB\u09A8\u09CB \u09AA\u09CD\u09B0\u09B6\u09CD\u09A8 \u098F\u0996\u09BE\u09A8\u09C7 \u09B2\u09BF\u0996\u09C1\u09A8\u2014\u0986\u09AE\u09B0\u09BE \u09A6\u09CD\u09B0\u09C1\u09A4 \u0989\u09A4\u09CD\u09A4\u09B0 \u09A6\u09C7\u09AC\u0964",
  welcomeMsgEn: "Hello! Ask anything about our school here \u2014 we will reply shortly."
};
var LIVE_CHAT_ROW_ID = "__live_chat_v1__";
var LIVE_CHAT_CATEGORY = "__system_live_chat__";
var LIVE_CHAT_MAX_THREADS = 150;
var LIVE_CHAT_MAX_MESSAGES = 100;
function clipText(raw, maxLen) {
  return String(raw ?? "").replace(/\r\n/g, "\n").trim().slice(0, maxLen);
}
function sanitizeLiveChatConfig(raw, fallback = DEFAULT_LIVE_CHAT_CONFIG) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const enabled = typeof src.enabled === "boolean" ? src.enabled : fallback.enabled;
  const rawWa = typeof src.whatsappNumber === "string" ? src.whatsappNumber : fallback.whatsappNumber;
  const waDigits = rawWa.replace(/\D+/g, "").slice(0, 18);
  const welcomeMsgBn = typeof src.welcomeMsgBn === "string" ? clipText(src.welcomeMsgBn, 300) || DEFAULT_LIVE_CHAT_CONFIG.welcomeMsgBn : fallback.welcomeMsgBn;
  const welcomeMsgEn = typeof src.welcomeMsgEn === "string" ? clipText(src.welcomeMsgEn, 300) || DEFAULT_LIVE_CHAT_CONFIG.welcomeMsgEn : fallback.welcomeMsgEn;
  return {
    enabled,
    whatsappNumber: waDigits,
    welcomeMsgBn,
    welcomeMsgEn
  };
}
function sanitizeLiveChatMessage(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const m = raw;
  const id = clipText(m.id, 64);
  const text = clipText(m.text, 1e3);
  if (!id || !text) return null;
  const sender = m.sender === "admin" ? "admin" : "visitor";
  const senderName = clipText(m.senderName, 80) || (sender === "admin" ? "\u09B8\u09CD\u0995\u09C1\u09B2 \u0995\u09B0\u09CD\u09A4\u09C3\u09AA\u0995\u09CD\u09B7" : "\u0985\u09A4\u09BF\u09A5\u09BF");
  const createdAt = typeof m.createdAt === "string" && !Number.isNaN(Date.parse(m.createdAt)) ? new Date(m.createdAt).toISOString() : (/* @__PURE__ */ new Date()).toISOString();
  return { id, sender, senderName, text, createdAt };
}
function sanitizeLiveChatThread(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const t = raw;
  const id = clipText(t.id, 64);
  const visitorToken = clipText(t.visitorToken, 128);
  if (!id || !visitorToken) return null;
  const name = clipText(t.name, 80) || "\u0985\u09A4\u09BF\u09A5\u09BF";
  const phone = clipText(t.phone, 25);
  const unreadAdmin = Math.max(0, Math.min(999, Math.floor(Number(t.unreadAdmin) || 0)));
  const unreadVisitor = Math.max(0, Math.min(999, Math.floor(Number(t.unreadVisitor) || 0)));
  const rawMsgs = Array.isArray(t.messages) ? t.messages : [];
  const messages = [];
  for (const item of rawMsgs) {
    const clean = sanitizeLiveChatMessage(item);
    if (clean) messages.push(clean);
  }
  const trimmedMsgs = messages.slice(-LIVE_CHAT_MAX_MESSAGES);
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const createdAt = typeof t.createdAt === "string" && !Number.isNaN(Date.parse(t.createdAt)) ? new Date(t.createdAt).toISOString() : nowIso;
  const updatedAt = typeof t.updatedAt === "string" && !Number.isNaN(Date.parse(t.updatedAt)) ? new Date(t.updatedAt).toISOString() : trimmedMsgs[trimmedMsgs.length - 1]?.createdAt || createdAt;
  return {
    id,
    name,
    phone,
    visitorToken,
    unreadAdmin,
    unreadVisitor,
    createdAt,
    updatedAt,
    messages: trimmedMsgs
  };
}
function sanitizeLiveChatStore(raw) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const config = sanitizeLiveChatConfig(src.config, DEFAULT_LIVE_CHAT_CONFIG);
  const rawThreads = Array.isArray(src.threads) ? src.threads : [];
  const threads = [];
  const seen = /* @__PURE__ */ new Set();
  for (const item of rawThreads) {
    const clean = sanitizeLiveChatThread(item);
    if (clean && !seen.has(clean.id)) {
      seen.add(clean.id);
      threads.push(clean);
    }
  }
  threads.sort((a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0));
  const updatedAt = typeof src.updatedAt === "string" && !Number.isNaN(Date.parse(src.updatedAt)) ? new Date(src.updatedAt).toISOString() : (/* @__PURE__ */ new Date()).toISOString();
  return {
    config,
    threads: threads.slice(0, LIVE_CHAT_MAX_THREADS),
    updatedAt
  };
}
async function loadLiveChatStoreFromSupabase(clientArg) {
  const client = clientArg || getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", LIVE_CHAT_ROW_ID).maybeSingle();
    if (error || !data || String(data.category || "") !== LIVE_CHAT_CATEGORY) {
      return null;
    }
    const parsed = JSON.parse(String(data.note || "null"));
    if (!parsed || typeof parsed !== "object") return null;
    return sanitizeLiveChatStore(parsed);
  } catch {
    return null;
  }
}
async function saveLiveChatStoreToSupabase(store, clientArg) {
  const client = clientArg || getSupabaseClient();
  if (!client) return false;
  try {
    const clean = sanitizeLiveChatStore(store);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    clean.updatedAt = now;
    const { error } = await client.from("office_docs").upsert(
      {
        id: LIVE_CHAT_ROW_ID,
        title: "Homepage Live Chat & WhatsApp Store",
        category: LIVE_CHAT_CATEGORY,
        doc_date: now.slice(0, 10),
        note: JSON.stringify(clean),
        updated_at: now
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}

// tenantStore.ts
import fs2 from "fs";
import path from "path";
import os from "os";
var DEFAULT_TENANT_ID = "default";
var TENANT_REGISTRY_ROW_ID = "__tenant_registry_v1__";
var TENANT_REGISTRY_CATEGORY = "__system_tenant_registry__";
var RESERVED_TENANT_IDS = /* @__PURE__ */ new Set([
  "api",
  "auth",
  "admin",
  "master",
  "developer",
  "platform",
  "system",
  "root",
  "super",
  "static",
  "assets",
  "public",
  "null",
  "undefined",
  "__proto__",
  "constructor",
  "prototype"
]);
var TENANT_ID_REGEX = /^[a-z0-9][a-z0-9_-]{1,39}$/;
var AUTH_DATA_DIR = process.env.VERCEL ? path.join(os.tmpdir(), ".school-management-data") : path.resolve(process.cwd(), ".data");
var TENANT_REGISTRY_FILE = path.join(AUTH_DATA_DIR, "tenant-registry.json");
var TENANTS_LOCAL_BASE_DIR = path.join(AUTH_DATA_DIR, "tenants");
function readJsonSafe(filePath, fallback) {
  try {
    if (!fs2.existsSync(filePath)) return fallback;
    const raw = fs2.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return parsed;
  } catch {
    return fallback;
  }
}
function writeJsonSafe(filePath, data) {
  try {
    const dir = path.dirname(filePath);
    if (!fs2.existsSync(dir)) {
      fs2.mkdirSync(dir, { recursive: true });
    }
    fs2.writeFileSync(filePath, JSON.stringify(data), "utf8");
  } catch {
  }
}
function normalizeTenantId(raw) {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s || s === DEFAULT_TENANT_ID) return DEFAULT_TENANT_ID;
  if (!TENANT_ID_REGEX.test(s)) return "";
  if (RESERVED_TENANT_IDS.has(s)) return "";
  return s;
}
function isValidCustomTenantId(raw) {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s || s === DEFAULT_TENANT_ID) return false;
  if (RESERVED_TENANT_IDS.has(s)) return false;
  return TENANT_ID_REGEX.test(s);
}
function isDefaultTenant(tenantId) {
  return normalizeTenantId(tenantId) === DEFAULT_TENANT_ID;
}
function sanitizePublicTenantSummary(entry) {
  return {
    id: entry.id,
    name: entry.name,
    nameEn: entry.nameEn || "",
    eiin: entry.eiin || "",
    address: entry.address || "",
    phone: entry.phone || "",
    whatsapp: entry.whatsapp || "",
    email: entry.email || "",
    status: entry.status === "suspended" ? "suspended" : "active",
    plan: entry.plan || "standard",
    note: entry.note || "",
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
    ownerEmail: entry.owner?.email || "",
    ownerName: entry.owner?.name || "",
    isDefault: entry.id === DEFAULT_TENANT_ID
  };
}
function resolveTenantLocalFile(tenantId, filename) {
  const cleanId = normalizeTenantId(tenantId);
  if (!cleanId || cleanId === DEFAULT_TENANT_ID) return null;
  const cleanFile = String(filename || "").replace(/[^a-zA-Z0-9._-]/g, "");
  if (!cleanFile) return null;
  const baseResolved = path.resolve(TENANTS_LOCAL_BASE_DIR);
  const fullResolved = path.resolve(baseResolved, cleanId, cleanFile);
  if (!fullResolved.startsWith(baseResolved + path.sep)) {
    return null;
  }
  return fullResolved;
}
function tenantRowId(tenantId, kind) {
  return `__tenant_${tenantId}__${kind}_v1__`;
}
function tenantCategory(tenantId) {
  return `__tenant_db_${tenantId}__`;
}
var registryCache = null;
var REGISTRY_CACHE_TTL_MS = 1e4;
function sanitizeRegistryStore(raw) {
  const obj = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const list = Array.isArray(obj.tenants) ? obj.tenants : [];
  const tenants = [];
  const seen = /* @__PURE__ */ new Set();
  for (const item of list) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const t = item;
    const id = String(t.id ?? "").trim().toLowerCase();
    if (!id || id === DEFAULT_TENANT_ID || !isValidCustomTenantId(id) || seen.has(id)) continue;
    seen.add(id);
    const rawOwner = t.owner && typeof t.owner === "object" && !Array.isArray(t.owner) ? t.owner : null;
    const owner = rawOwner && rawOwner.email && rawOwner.salt && rawOwner.hash ? {
      email: String(rawOwner.email).trim().toLowerCase().slice(0, 120),
      name: String(rawOwner.name || "").trim().slice(0, 100),
      salt: String(rawOwner.salt),
      hash: String(rawOwner.hash),
      updatedAt: String(rawOwner.updatedAt || (/* @__PURE__ */ new Date()).toISOString())
    } : null;
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    tenants.push({
      id,
      name: String(t.name || id).trim().slice(0, 140),
      nameEn: String(t.nameEn || "").trim().slice(0, 140),
      eiin: String(t.eiin || "").trim().slice(0, 30),
      address: String(t.address || "").trim().slice(0, 260),
      phone: String(t.phone || "").trim().slice(0, 40),
      whatsapp: String(t.whatsapp || "").replace(/\D+/g, "").slice(0, 20),
      email: String(t.email || "").trim().toLowerCase().slice(0, 120),
      status: t.status === "suspended" ? "suspended" : "active",
      plan: String(t.plan || "standard").trim().slice(0, 40),
      note: String(t.note || "").trim().slice(0, 400),
      createdAt: String(t.createdAt || nowIso),
      updatedAt: String(t.updatedAt || nowIso),
      owner
    });
  }
  return {
    tenants,
    updatedAt: String(obj.updatedAt || (/* @__PURE__ */ new Date()).toISOString())
  };
}
async function loadTenantRegistry(bypassCache = false) {
  if (!bypassCache && registryCache && Date.now() - registryCache.at < REGISTRY_CACHE_TTL_MS) {
    return registryCache.store;
  }
  if (getSupabaseConfig().configured) {
    const client = getSupabaseClient();
    if (client) {
      try {
        const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", TENANT_REGISTRY_ROW_ID).maybeSingle();
        if (!error && data && String(data.category || "") === TENANT_REGISTRY_CATEGORY) {
          const parsed = JSON.parse(String(data.note || "null"));
          const clean2 = sanitizeRegistryStore(parsed);
          registryCache = { store: clean2, at: Date.now() };
          writeJsonSafe(TENANT_REGISTRY_FILE, clean2);
          return clean2;
        }
      } catch {
      }
    }
  }
  const localRaw = readJsonSafe(TENANT_REGISTRY_FILE, {});
  const clean = sanitizeRegistryStore(localRaw);
  registryCache = { store: clean, at: Date.now() };
  return clean;
}
async function saveTenantRegistry(store) {
  const clean = sanitizeRegistryStore(store);
  clean.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  registryCache = { store: clean, at: Date.now() };
  writeJsonSafe(TENANT_REGISTRY_FILE, clean);
  if (getSupabaseConfig().configured) {
    const client = getSupabaseClient();
    if (client) {
      try {
        const now = clean.updatedAt;
        const { error } = await client.from("office_docs").upsert(
          {
            id: TENANT_REGISTRY_ROW_ID,
            title: "Platform Multi-Institution Registry",
            category: TENANT_REGISTRY_CATEGORY,
            doc_date: now.slice(0, 10),
            note: JSON.stringify(clean),
            updated_at: now
          },
          { onConflict: "id" }
        );
        return !error;
      } catch {
        return false;
      }
    }
  }
  return true;
}
async function findTenantEntry(tenantId, bypassCache = false) {
  const cleanId = normalizeTenantId(tenantId);
  if (!cleanId || cleanId === DEFAULT_TENANT_ID) return null;
  const reg = await loadTenantRegistry(bypassCache);
  return reg.tenants.find((t) => t.id === cleanId) || null;
}
var tenantDataCache = /* @__PURE__ */ new Map();
var TENANT_DATA_CACHE_TTL_MS = 1e4;
function invalidateTenantDataCache(tenantId) {
  if (!tenantId) {
    tenantDataCache.clear();
    return;
  }
  for (const key of tenantDataCache.keys()) {
    if (key.startsWith(`${tenantId}:`)) {
      tenantDataCache.delete(key);
    }
  }
}
async function readTenantRow(tenantId, kind, fallback, bypassCache = false, clientArg) {
  const cleanId = normalizeTenantId(tenantId);
  if (!cleanId || cleanId === DEFAULT_TENANT_ID) return fallback;
  const cacheKey = `${cleanId}:${kind}`;
  if (!bypassCache) {
    const cached = tenantDataCache.get(cacheKey);
    if (cached && Date.now() - cached.at < TENANT_DATA_CACHE_TTL_MS) {
      return cached.data;
    }
  }
  const localFile = resolveTenantLocalFile(cleanId, `${kind}.json`);
  const client = clientArg || getSupabaseClient();
  if (getSupabaseConfig().configured && client) {
    try {
      const { data, error } = await client.from("office_docs").select("id, category, note").eq("id", tenantRowId(cleanId, kind)).maybeSingle();
      if (!error && data && String(data.category || "") === tenantCategory(cleanId)) {
        const parsed = JSON.parse(String(data.note || "null"));
        if (parsed !== null && parsed !== void 0) {
          tenantDataCache.set(cacheKey, { data: parsed, at: Date.now() });
          if (localFile) writeJsonSafe(localFile, parsed);
          return parsed;
        }
      }
    } catch {
    }
  }
  if (localFile) {
    const localData = readJsonSafe(localFile, fallback);
    tenantDataCache.set(cacheKey, { data: localData, at: Date.now() });
    return localData;
  }
  return fallback;
}
async function writeTenantRow(tenantId, tenantName, kind, payload, clientArg) {
  const cleanId = normalizeTenantId(tenantId);
  if (!cleanId || cleanId === DEFAULT_TENANT_ID) return false;
  const cacheKey = `${cleanId}:${kind}`;
  tenantDataCache.set(cacheKey, { data: payload, at: Date.now() });
  const localFile = resolveTenantLocalFile(cleanId, `${kind}.json`);
  if (localFile) writeJsonSafe(localFile, payload);
  const client = clientArg || getSupabaseClient();
  if (getSupabaseConfig().configured && client) {
    try {
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const labelMap = {
        data: "Database",
        staff: "Staff Accounts",
        student_auth: "Student Credentials",
        live_chat: "Live Chat & WhatsApp",
        audit: "Audit Logs & Recycle Bin"
      };
      const { error } = await client.from("office_docs").upsert(
        {
          id: tenantRowId(cleanId, kind),
          title: `Tenant ${labelMap[kind]}: ${tenantName || cleanId} (${cleanId})`,
          category: tenantCategory(cleanId),
          doc_date: now.slice(0, 10),
          note: JSON.stringify(payload),
          updated_at: now
        },
        { onConflict: "id" }
      );
      return !error;
    } catch {
      return false;
    }
  }
  return true;
}
function createEmptyTenantData(entry) {
  const year = "2026";
  const settings = {
    name: entry.name || entry.id,
    nameEn: entry.nameEn || entry.name || entry.id,
    eiin: entry.eiin || "",
    address: entry.address || "",
    phone: entry.phone || "",
    whatsapp: entry.whatsapp || "",
    email: entry.email || "",
    institutionId: entry.id,
    showYearlyCostAtAdmission: true,
    estd: "",
    tagline: "\u09B6\u09BF\u0995\u09CD\u09B7\u09BE \u2022 \u09B6\u09C3\u0999\u09CD\u0996\u09B2\u09BE \u2022 \u09A8\u09C8\u09A4\u09BF\u0995\u09A4\u09BE",
    taglineEn: "Education \u2022 Discipline \u2022 Morality"
  };
  return {
    activeYear: year,
    settings,
    students: [],
    teachers: [],
    classes: [],
    attendance: {},
    attendanceTimes: {},
    attendanceLeaveTimes: {},
    results: {},
    seatPlans: [],
    questionBank: [],
    homework: [],
    routine: {},
    books: [],
    loans: [],
    notices: [],
    circulars: [],
    achievements: [],
    admissions: [],
    studentFeePayments: [],
    recruitmentApplications: [],
    employees: [],
    departments: [],
    officeAttendance: {},
    leaves: [],
    payroll: [],
    tasks: [],
    expenses: [],
    studentCosts: [],
    paymentHistory: [],
    financialAccounts: [],
    transports: [],
    officeDocs: [],
    media: [],
    yearState: {
      activeYear: year,
      availableYears: [year],
      yearSnapshots: {}
    },
    _updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
async function loadTenantData(tenantId, fallbackEntry, bypassCache = false) {
  const entry = fallbackEntry || await findTenantEntry(tenantId);
  const fallback = createEmptyTenantData(
    entry || {
      id: tenantId,
      name: tenantId,
      nameEn: tenantId,
      eiin: "",
      address: "",
      phone: "",
      whatsapp: "",
      email: ""
    }
  );
  const raw = await readTenantRow(tenantId, "data", fallback, bypassCache);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fallback;
  return {
    ...fallback,
    ...raw,
    settings: {
      ...fallback.settings,
      ...raw.settings && typeof raw.settings === "object" && !Array.isArray(raw.settings) ? raw.settings : {},
      institutionId: normalizeTenantId(tenantId)
    }
  };
}
async function saveTenantData(tenantId, tenantName, data) {
  const next = {
    ...data,
    _updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  return writeTenantRow(tenantId, tenantName, "data", next);
}
async function loadTenantStaffAccounts(tenantId, bypassCache = false) {
  const list = await readTenantRow(tenantId, "staff", [], bypassCache);
  return Array.isArray(list) ? list : [];
}
async function saveTenantStaffAccounts(tenantId, tenantName, list) {
  return writeTenantRow(tenantId, tenantName, "staff", Array.isArray(list) ? list : []);
}
async function loadTenantStudentAuthMap(tenantId, bypassCache = false) {
  const obj = await readTenantRow(tenantId, "student_auth", {}, bypassCache);
  return obj && typeof obj === "object" && !Array.isArray(obj) ? obj : {};
}
async function saveTenantStudentAuthMap(tenantId, tenantName, map) {
  return writeTenantRow(tenantId, tenantName, "student_auth", map && typeof map === "object" ? map : {});
}
async function loadTenantLiveChatStore(tenantId, bypassCache = false) {
  const fallback = {
    config: { ...DEFAULT_LIVE_CHAT_CONFIG },
    threads: [],
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  const raw = await readTenantRow(tenantId, "live_chat", fallback, bypassCache);
  return sanitizeLiveChatStore(raw);
}
async function saveTenantLiveChatStore(tenantId, tenantName, store) {
  return writeTenantRow(tenantId, tenantName, "live_chat", sanitizeLiveChatStore(store));
}
async function loadTenantAuditLogs(tenantId, bypassCache = false) {
  const raw = await readTenantRow(tenantId, "audit", [], bypassCache);
  return sanitizeAuditLogs(Array.isArray(raw) ? raw : []);
}
async function saveTenantAuditLogs(tenantId, tenantName, logs) {
  return writeTenantRow(tenantId, tenantName, "audit", sanitizeAuditLogs(logs));
}
async function deleteTenantStorage(tenantId) {
  const cleanId = normalizeTenantId(tenantId);
  if (!cleanId || cleanId === DEFAULT_TENANT_ID) return;
  invalidateTenantDataCache(cleanId);
  const client = getSupabaseClient();
  if (getSupabaseConfig().configured && client) {
    try {
      const ids = [
        tenantRowId(cleanId, "data"),
        tenantRowId(cleanId, "staff"),
        tenantRowId(cleanId, "student_auth"),
        tenantRowId(cleanId, "live_chat"),
        tenantRowId(cleanId, "audit")
      ];
      await client.from("office_docs").delete().in("id", ids);
    } catch {
    }
  }
  try {
    const baseResolved = path.resolve(TENANTS_LOCAL_BASE_DIR);
    const dirResolved = path.resolve(baseResolved, cleanId);
    if (dirResolved.startsWith(baseResolved + path.sep) && fs2.existsSync(dirResolved)) {
      fs2.rmSync(dirResolved, { recursive: true, force: true });
    }
  } catch {
  }
}
async function renameTenantStorage(oldIdRaw, newIdRaw, newName) {
  const oldId = String(oldIdRaw || "").trim().toLowerCase();
  const newId = String(newIdRaw || "").trim().toLowerCase();
  if (!isValidCustomTenantId(oldId) || !isValidCustomTenantId(newId) || oldId === newId) {
    return false;
  }
  const kinds = [
    "data",
    "staff",
    "student_auth",
    "live_chat",
    "audit"
  ];
  const client = getSupabaseClient();
  const supabaseEnabled = Boolean(getSupabaseConfig().configured && client);
  const loaded = /* @__PURE__ */ new Map();
  for (const kind of kinds) {
    const sentinel = Symbol("missing");
    const val = await readTenantRow(oldId, kind, sentinel, true, client);
    if (val !== sentinel) {
      loaded.set(kind, { exists: true, value: val });
    } else {
      loaded.set(kind, { exists: false, value: null });
    }
  }
  for (const kind of kinds) {
    const entry = loaded.get(kind);
    if (!entry || !entry.exists) continue;
    let payload = entry.value;
    if (kind === "data" && payload && typeof payload === "object" && !Array.isArray(payload)) {
      const rec = { ...payload };
      const settingsObj = rec.settings && typeof rec.settings === "object" && !Array.isArray(rec.settings) ? { ...rec.settings } : {};
      settingsObj.institutionId = newId;
      rec.settings = settingsObj;
      rec._updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      payload = rec;
    }
    const ok = await writeTenantRow(newId, newName, kind, payload, client);
    if (supabaseEnabled && !ok) {
      await deleteTenantStorage(newId);
      return false;
    }
  }
  invalidateTenantDataCache(oldId);
  invalidateTenantDataCache(newId);
  await deleteTenantStorage(oldId);
  return true;
}
function mergeArrayById(existingRaw, incomingRaw, removeIds) {
  const remSet = new Set((Array.isArray(removeIds) ? removeIds : []).map((x) => String(x || "")));
  const map = /* @__PURE__ */ new Map();
  if (Array.isArray(existingRaw)) {
    for (const item of existingRaw) {
      if (item && typeof item === "object" && !Array.isArray(item)) {
        const rec = item;
        const id = String(rec.id || "").trim();
        if (id && !remSet.has(id)) {
          map.set(id, rec);
        }
      }
    }
  }
  if (Array.isArray(incomingRaw)) {
    for (const item of incomingRaw) {
      if (item && typeof item === "object" && !Array.isArray(item)) {
        const rec = item;
        const id = String(rec.id || "").trim();
        if (id && !remSet.has(id)) {
          const prev = map.get(id) || {};
          map.set(id, { ...prev, ...rec });
        }
      }
    }
  }
  return Array.from(map.values());
}
var ARRAY_SYNC_KEYS = /* @__PURE__ */ new Set([
  "students",
  "teachers",
  "classes",
  "seatPlans",
  "questionBank",
  "homework",
  "books",
  "loans",
  "notices",
  "circulars",
  "achievements",
  "admissions",
  "studentFeePayments",
  "recruitmentApplications",
  "employees",
  "departments",
  "leaves",
  "payroll",
  "tasks",
  "expenses",
  "studentCosts",
  "paymentHistory",
  "financialAccounts",
  "transports",
  "officeDocs",
  "media"
]);
var OBJECT_MAP_SYNC_KEYS = /* @__PURE__ */ new Set([
  "attendance",
  "attendanceTimes",
  "attendanceLeaveTimes",
  "officeAttendance",
  "results",
  "routine",
  "settings",
  "yearState"
]);
function applyTenantSyncChanges(existing, changes, removals, allowedEditSlices, allowedDeleteSlices) {
  const next = { ...existing };
  const allKeys = /* @__PURE__ */ new Set([
    ...Object.keys(changes || {}),
    ...Object.keys(removals || {})
  ]);
  for (const key of allKeys) {
    if (key === "activeYear" && typeof changes.activeYear === "string") {
      next.activeYear = changes.activeYear;
      continue;
    }
    const canEdit = !allowedEditSlices || allowedEditSlices.has(key);
    const canDel = !allowedDeleteSlices || allowedDeleteSlices.has(key);
    const remList = canDel && Array.isArray(removals?.[key]) ? removals[key] : void 0;
    const hasIncoming = canEdit && changes?.[key] !== void 0;
    if (ARRAY_SYNC_KEYS.has(key)) {
      if (!hasIncoming && (!remList || remList.length === 0)) continue;
      next[key] = mergeArrayById(existing[key], hasIncoming ? changes[key] : void 0, remList);
      continue;
    }
    if (OBJECT_MAP_SYNC_KEYS.has(key)) {
      if (hasIncoming && changes[key] && typeof changes[key] === "object" && !Array.isArray(changes[key])) {
        const prevObj = existing[key] && typeof existing[key] === "object" && !Array.isArray(existing[key]) ? existing[key] : {};
        const incObj = changes[key];
        if (key === "yearState") {
          const prevSnaps = prevObj.yearSnapshots && typeof prevObj.yearSnapshots === "object" && !Array.isArray(prevObj.yearSnapshots) ? prevObj.yearSnapshots : {};
          const incSnaps = incObj.yearSnapshots && typeof incObj.yearSnapshots === "object" && !Array.isArray(incObj.yearSnapshots) ? incObj.yearSnapshots : {};
          next.yearState = {
            ...prevObj,
            ...incObj,
            yearSnapshots: { ...prevSnaps, ...incSnaps }
          };
        } else {
          next[key] = { ...prevObj, ...incObj };
        }
      }
      if (remList && remList.length > 0 && next[key] && typeof next[key] === "object" && !Array.isArray(next[key])) {
        const cloned = { ...next[key] };
        for (const rk of remList) delete cloned[String(rk)];
        next[key] = cloned;
      }
    }
  }
  next._updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  return next;
}
function buildPublicTenantSnapshot(rawData, entry) {
  const s = rawData.settings && typeof rawData.settings === "object" && !Array.isArray(rawData.settings) ? { ...rawData.settings } : {};
  delete s.studentPasswords;
  delete s.masterPassword;
  const teachersRaw = Array.isArray(rawData.teachers) ? rawData.teachers : [];
  const publicTeachers = teachersRaw.map((t) => ({
    id: t.id,
    name: t.name,
    nameEn: t.nameEn,
    designation: t.designation,
    subject: t.subject,
    subjects: t.subjects,
    qualification: t.qualification,
    photo: t.photo,
    joinDate: t.joinDate,
    bio: t.bio
  }));
  const studentsRaw = Array.isArray(rawData.students) ? rawData.students : [];
  const classesRaw = Array.isArray(rawData.classes) ? rawData.classes : [];
  const employeesRaw = Array.isArray(rawData.employees) ? rawData.employees : [];
  const loansRaw = Array.isArray(rawData.loans) ? rawData.loans : [];
  const activeLoans = loansRaw.filter((l) => l && !l.returned).length;
  return {
    activeYear: String(rawData.activeYear || "2026"),
    settings: {
      ...s,
      name: s.name || entry.name,
      nameEn: s.nameEn || entry.nameEn || entry.name,
      eiin: s.eiin || entry.eiin,
      address: s.address || entry.address,
      phone: s.phone || entry.phone,
      whatsapp: s.whatsapp || entry.whatsapp,
      email: s.email || entry.email,
      institutionId: entry.id
    },
    classes: classesRaw,
    teachers: publicTeachers,
    notices: Array.isArray(rawData.notices) ? rawData.notices : [],
    circulars: Array.isArray(rawData.circulars) ? rawData.circulars : [],
    homework: Array.isArray(rawData.homework) ? rawData.homework : [],
    achievements: Array.isArray(rawData.achievements) ? rawData.achievements : [],
    routine: rawData.routine && typeof rawData.routine === "object" ? rawData.routine : {},
    media: Array.isArray(rawData.media) ? rawData.media : [],
    books: Array.isArray(rawData.books) ? rawData.books : [],
    transports: Array.isArray(rawData.transports) ? rawData.transports : [],
    students: [],
    admissions: [],
    employees: [],
    payroll: [],
    expenses: [],
    paymentHistory: [],
    studentCosts: [],
    studentFeePayments: [],
    recruitmentApplications: [],
    officeDocs: [],
    loans: [],
    results: {},
    attendance: {},
    publicStats: {
      students: studentsRaw.length,
      teachers: publicTeachers.length,
      classes: classesRaw.length,
      employees: employeesRaw.length,
      books: Array.isArray(rawData.books) ? rawData.books.length : 0,
      activeLoans
    },
    yearState: rawData.yearState && typeof rawData.yearState === "object" ? {
      activeYear: String(rawData.yearState.activeYear || rawData.activeYear || "2026"),
      availableYears: Array.isArray(rawData.yearState.availableYears) ? rawData.yearState.availableYears : [String(rawData.activeYear || "2026")],
      yearSnapshots: {}
    } : { activeYear: String(rawData.activeYear || "2026"), availableYears: [String(rawData.activeYear || "2026")], yearSnapshots: {} }
  };
}
function computeTenantStats(rawData) {
  const arrLen = (v) => Array.isArray(v) ? v.length : 0;
  const adms = Array.isArray(rawData.admissions) ? rawData.admissions : [];
  const payHist = Array.isArray(rawData.paymentHistory) ? rawData.paymentHistory : [];
  const expenses = Array.isArray(rawData.expenses) ? rawData.expenses : [];
  return {
    students: arrLen(rawData.students),
    teachers: arrLen(rawData.teachers),
    classes: arrLen(rawData.classes),
    employees: arrLen(rawData.employees),
    admissions: adms.length,
    pendingAdmissions: adms.filter((a) => a && a.status === "pending").length,
    feesCollected: payHist.reduce((sum, p) => sum + (Number(p?.amount) || 0), 0),
    totalExpenses: expenses.reduce((sum, e) => sum + (Number(e?.amount) || 0), 0),
    notices: arrLen(rawData.notices),
    updatedAt: String(rawData._updatedAt || "")
  };
}
function buildSanitizedBackupPayload(params) {
  const safeData = { ...params.data };
  delete safeData.studentPasswords;
  const safeStaff = (params.staffAccounts || []).map((acc) => ({
    id: acc.id,
    name: acc.name,
    email: acc.email,
    designation: acc.designation,
    phone: acc.phone,
    active: acc.active !== false,
    modulePermissions: acc.modulePermissions || {},
    createdAt: acc.createdAt
  }));
  const safeStudents = Object.values(params.studentAuthMap || {}).map((st) => ({
    userId: st.userId,
    name: st.name,
    cls: st.cls,
    section: st.section,
    year: st.year,
    admissionId: st.admissionId,
    linkedStudentId: st.linkedStudentId
  }));
  const safeLiveChat = params.liveChat ? {
    config: params.liveChat.config,
    threads: (params.liveChat.threads || []).map((t) => {
      const { visitorToken: _drop, ...rest } = t;
      return rest;
    })
  } : void 0;
  return {
    backupFormat: "amar-school-multi-tenant-v1",
    exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
    institution: params.institution,
    stats: computeTenantStats(params.data),
    data: safeData,
    staffAccounts: safeStaff,
    studentLoginIds: safeStudents,
    ...safeLiveChat ? { liveChat: safeLiveChat } : {}
  };
}

// appServer.ts
loadDotEnvFile(path2.resolve(process.cwd(), ".env"));
var ALL_MODULES = [
  "dashboard",
  "students",
  "teachers",
  "classes",
  "attendance",
  "results",
  "exam-seat-plan",
  "question-bank",
  "fees",
  "notices",
  "circulars",
  "homework",
  "routine",
  "library",
  "transport",
  "admissions",
  "recruitment",
  "media",
  "achievements",
  "employees",
  "staff-ids",
  "departments",
  "office-attendance",
  "leaves",
  "payroll",
  "tasks",
  "expenses",
  "student-costs",
  "financial-accounts",
  "office-docs",
  "live-chat",
  "multi-client",
  "audit-logs",
  "settings"
];
var STAFF_ASSIGNABLE_MODULES = ALL_MODULES.filter(
  (m) => m !== "staff-ids" && m !== "audit-logs" && m !== "multi-client"
);
var STAFF_ASSIGNABLE_SET = new Set(STAFF_ASSIGNABLE_MODULES);
var VALID_PERM_LEVELS = /* @__PURE__ */ new Set([
  "view",
  "view_edit",
  "view_edit_delete"
]);
var DASHBOARD_WIDGET_IDS = [
  "stu",
  "tch",
  "col",
  "due",
  "cls",
  "emp",
  "sub",
  "adm",
  "lib",
  "exp",
  "trn",
  "chart_class",
  "gauge_fee",
  "gauge_att",
  "shortcuts"
];
var DASHBOARD_WIDGET_SET = new Set(DASHBOARD_WIDGET_IDS);
function sanitizeDashboardWidgets(raw) {
  if (!Array.isArray(raw)) return void 0;
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  for (const item of raw) {
    const id = String(item || "").trim();
    if (DASHBOARD_WIDGET_SET.has(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}
function buildRestrictedDashboardCounts(u, source) {
  if (!u || u.role === "student" || u.via !== "staff") return void 0;
  if (!u.modulePermissions || !u.modulePermissions.dashboard) return void 0;
  const widgetSet = Array.isArray(u.dashboardWidgets) ? new Set(u.dashboardWidgets) : null;
  if (!widgetSet) return void 0;
  const counts = {};
  if (widgetSet.has("emp")) {
    counts.employeeCount = Array.isArray(source.employees) ? source.employees.length : 0;
  }
  if (widgetSet.has("adm")) {
    const adms = Array.isArray(source.admissions) ? source.admissions : [];
    counts.pendingAdmissionsCount = adms.filter((a) => a && a.status === "pending").length;
  }
  if (widgetSet.has("exp")) {
    const exps = Array.isArray(source.expenses) ? source.expenses : [];
    counts.officeExpTotal = exps.reduce((sum, e) => sum + (Number(e?.amount) || 0), 0);
  }
  return Object.keys(counts).length > 0 ? counts : void 0;
}
function sanitizeModulePermissions(raw) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    const mod = String(k || "").trim();
    if (!STAFF_ASSIGNABLE_SET.has(mod)) continue;
    const lvl = String(v || "").trim();
    if (VALID_PERM_LEVELS.has(lvl)) {
      out[mod] = lvl;
    }
  }
  return out;
}
var STUDENT_MODULES = [
  "dashboard",
  "notices",
  "circulars",
  "homework",
  "routine",
  "results",
  "library",
  "transport",
  "achievements"
];
var MASTER_ADMIN_EMAIL = (process.env.MASTER_ADMIN_EMAIL || "sizu111@gmail.com").trim().toLowerCase();
var AUTH_DATA_DIR2 = process.env.VERCEL ? path2.join(os2.tmpdir(), ".school-management-data") : path2.resolve(process.cwd(), ".data");
var AUTH_STORE_FILE = path2.join(AUTH_DATA_DIR2, "master-auth.json");
var DEVELOPER_AUTH_FILE = path2.join(AUTH_DATA_DIR2, "developer-auth.json");
var STUDENT_AUTH_FILE = path2.join(AUTH_DATA_DIR2, "student-auth.json");
var STUDENT_FEE_PAYMENTS_FILE = path2.join(AUTH_DATA_DIR2, "student-fee-payments.json");
var RECRUITMENT_FILE = path2.join(AUTH_DATA_DIR2, "recruitment-applications.json");
var STAFF_AUTH_FILE = path2.join(AUTH_DATA_DIR2, "staff-auth.json");
var LOCAL_ADMISSIONS_FILE = path2.join(AUTH_DATA_DIR2, "local-admissions.json");
var DEVELOPER_PROFILE_FILE = path2.join(AUTH_DATA_DIR2, "developer-profile.json");
var LEADERSHIP_PROFILES_FILE = path2.join(AUTH_DATA_DIR2, "leadership-profiles.json");
var SITE_BRANDING_FILE = path2.join(AUTH_DATA_DIR2, "site-branding.json");
var CREDENTIAL_VAULT_FILE = path2.join(AUTH_DATA_DIR2, "credential-vault.json");
var SITE_BILLING_CONTROL_FILE = path2.join(AUTH_DATA_DIR2, "site-billing-control.json");
var AUDIT_LOGS_FILE = path2.join(AUTH_DATA_DIR2, "audit-logs.json");
var STAFF_ARCHIVE_FILE = path2.join(AUTH_DATA_DIR2, "staff-recycle-archive.json");
var LIVE_CHAT_FILE = path2.join(AUTH_DATA_DIR2, "live-chat.json");
function readAuthStore() {
  try {
    if (!fs3.existsSync(AUTH_STORE_FILE)) return {};
    const raw = fs3.readFileSync(AUTH_STORE_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}
function writeAuthStore(store) {
  fs3.mkdirSync(AUTH_DATA_DIR2, { recursive: true });
  fs3.writeFileSync(AUTH_STORE_FILE, JSON.stringify(store, null, 2), {
    encoding: "utf8",
    mode: 384
  });
}
function readJsonFile(filePath, fallback) {
  try {
    if (!fs3.existsSync(filePath)) return fallback;
    const raw = fs3.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : fallback;
  } catch {
    return fallback;
  }
}
function writeJsonFile(filePath, data) {
  try {
    fs3.mkdirSync(AUTH_DATA_DIR2, { recursive: true });
    fs3.writeFileSync(filePath, JSON.stringify(data, null, 2), {
      encoding: "utf8",
      mode: 384
    });
  } catch {
  }
}
var initialStore = readAuthStore();
var cachedSessionSecret = (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16 ? process.env.SESSION_SECRET.trim() : "") || (typeof initialStore.sessionSecret === "string" && initialStore.sessionSecret.length >= 32 ? initialStore.sessionSecret : "");
var sessionSecretPromise = null;
async function resolveSessionSecret() {
  if (cachedSessionSecret && cachedSessionSecret.length >= 16) {
    return cachedSessionSecret;
  }
  if (sessionSecretPromise) return sessionSecretPromise;
  sessionSecretPromise = (async () => {
    try {
      const store = readAuthStore();
      if (typeof store.sessionSecret === "string" && store.sessionSecret.length >= 32) {
        cachedSessionSecret = store.sessionSecret;
        return cachedSessionSecret;
      }
      if (getSupabaseConfig().configured) {
        const fromDb = await loadSessionSecretFromSupabase();
        if (fromDb && fromDb.length >= 32) {
          cachedSessionSecret = fromDb;
          try {
            writeAuthStore({
              ...store,
              sessionSecret: fromDb,
              updatedAt: (/* @__PURE__ */ new Date()).toISOString()
            });
          } catch {
          }
          return cachedSessionSecret;
        }
      }
      const generated = crypto2.randomBytes(32).toString("hex");
      cachedSessionSecret = generated;
      try {
        writeAuthStore({
          ...store,
          sessionSecret: generated,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      } catch {
      }
      if (getSupabaseConfig().configured) {
        await saveSessionSecretToSupabase(generated);
      }
      return cachedSessionSecret;
    } finally {
      sessionSecretPromise = null;
    }
  })();
  return sessionSecretPromise;
}
var TOKEN_TTL_MS = 12 * 60 * 60 * 1e3;
var claimedMaster = typeof initialStore.email === "string" && initialStore.email.trim().includes("@") && typeof initialStore.salt === "string" && typeof initialStore.hash === "string" && initialStore.salt && initialStore.hash ? {
  email: initialStore.email.trim().toLowerCase(),
  salt: initialStore.salt,
  hash: initialStore.hash
} : null;
var revokedTokens = /* @__PURE__ */ new Set();
var revokedStaffBefore = /* @__PURE__ */ new Map();
var revokedMasterBefore = 0;
var revokedDeveloperBefore = 0;
function getEnvMasterPassword() {
  return (process.env.MASTER_ADMIN_PASSWORD || "").trim();
}
function getEnvDeveloperEmail() {
  return (process.env.DEVELOPER_EMAIL || "").trim().toLowerCase();
}
function getEnvDeveloperPassword() {
  return (process.env.DEVELOPER_PASSWORD || "").trim();
}
var initialDevStore = readJsonFile(DEVELOPER_AUTH_FILE, {});
var claimedDeveloper = typeof initialDevStore.email === "string" && initialDevStore.email.trim() && typeof initialDevStore.salt === "string" && typeof initialDevStore.hash === "string" && initialDevStore.salt && initialDevStore.hash ? {
  email: initialDevStore.email.trim().toLowerCase(),
  salt: initialDevStore.salt,
  hash: initialDevStore.hash
} : null;
var developerSetupInFlight = false;
async function resolveClaimedDeveloper() {
  const envEmail = getEnvDeveloperEmail();
  if (claimedDeveloper && (!envEmail || claimedDeveloper.email === envEmail)) {
    return claimedDeveloper;
  }
  const store = readJsonFile(DEVELOPER_AUTH_FILE, {});
  if (typeof store.email === "string" && store.email.trim() && typeof store.salt === "string" && typeof store.hash === "string" && store.salt && store.hash) {
    const cleanEmail = store.email.trim().toLowerCase();
    if (!envEmail || cleanEmail === envEmail) {
      claimedDeveloper = {
        email: cleanEmail,
        salt: store.salt,
        hash: store.hash
      };
      return claimedDeveloper;
    }
  }
  const fromDb = await loadDeveloperAuthFromSupabase(envEmail);
  if (fromDb) {
    claimedDeveloper = fromDb;
    writeJsonFile(DEVELOPER_AUTH_FILE, {
      email: fromDb.email,
      salt: fromDb.salt,
      hash: fromDb.hash,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    return claimedDeveloper;
  }
  return null;
}
async function resolveClaimedMaster() {
  if (claimedMaster) return claimedMaster;
  const store = readAuthStore();
  if (typeof store.email === "string" && store.email.trim().includes("@") && typeof store.salt === "string" && typeof store.hash === "string" && store.salt && store.hash) {
    claimedMaster = {
      email: store.email.trim().toLowerCase(),
      salt: store.salt,
      hash: store.hash
    };
    return claimedMaster;
  }
  const fromDb = await loadMasterAuthFromSupabase("");
  if (fromDb) {
    claimedMaster = fromDb;
    const secret = await resolveSessionSecret();
    try {
      writeAuthStore({
        email: fromDb.email,
        salt: fromDb.salt,
        hash: fromDb.hash,
        sessionSecret: secret,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    } catch {
    }
    return claimedMaster;
  }
  return null;
}
async function resolveActiveMasterEmail() {
  const m = await resolveClaimedMaster();
  return m?.email || MASTER_ADMIN_EMAIL;
}
async function resolveCredentialVault() {
  const localVault = readJsonFile(CREDENTIAL_VAULT_FILE, {});
  if (getSupabaseConfig().configured) {
    const dbVault = await loadCredentialVaultFromSupabase();
    if (dbVault && (dbVault.masterEncPassword || dbVault.developerEncPassword)) {
      const merged = {
        masterEncPassword: dbVault.masterEncPassword || localVault.masterEncPassword || "",
        developerEncPassword: dbVault.developerEncPassword || localVault.developerEncPassword || "",
        updatedAt: dbVault.updatedAt || localVault.updatedAt || ""
      };
      writeJsonFile(CREDENTIAL_VAULT_FILE, merged);
      return merged;
    }
  }
  return localVault || {};
}
async function updateCredentialVault(patch) {
  const current = await resolveCredentialVault();
  const next = {
    masterEncPassword: patch.masterEncPassword !== void 0 ? patch.masterEncPassword : current.masterEncPassword || "",
    developerEncPassword: patch.developerEncPassword !== void 0 ? patch.developerEncPassword : current.developerEncPassword || "",
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  writeJsonFile(CREDENTIAL_VAULT_FILE, next);
  if (getSupabaseConfig().configured) {
    await saveCredentialVaultToSupabase(next);
  }
}
function hashPassword(password) {
  const salt = crypto2.randomBytes(16).toString("hex");
  const hash = crypto2.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}
function hashPasswordAsync(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto2.randomBytes(16).toString("hex");
    crypto2.scrypt(password, salt, 64, (err, derived) => {
      if (err) return reject(err);
      resolve({ salt, hash: derived.toString("hex") });
    });
  });
}
function getStudentCredCipherKey(secret) {
  return crypto2.createHash("sha256").update("stu-cred:" + secret, "utf8").digest();
}
function encryptStudentPassword(plain, secret) {
  const clean = String(plain || "");
  if (!clean) return "";
  const iv = crypto2.randomBytes(12);
  const cipher = crypto2.createCipheriv("aes-256-gcm", getStudentCredCipherKey(secret), iv);
  const encrypted = Buffer.concat([cipher.update(clean, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}
function decryptStudentPassword(encStr, secret) {
  if (!encStr || typeof encStr !== "string") return "";
  try {
    const parts = encStr.split(":");
    if (parts.length !== 3) return "";
    const [ivHex, tagHex, dataHex] = parts;
    const iv = Buffer.from(ivHex, "hex");
    const tag = Buffer.from(tagHex, "hex");
    const data = Buffer.from(dataHex, "hex");
    if (iv.length !== 12 || tag.length !== 16 || data.length === 0) return "";
    const decipher = crypto2.createDecipheriv("aes-256-gcm", getStudentCredCipherKey(secret), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}
function verifyScryptPassword(password, salt, expectedHashHex) {
  const derived = crypto2.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHashHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto2.timingSafeEqual(derived, expected);
}
function verifyConstantTimeString(candidate, expected) {
  const a = crypto2.createHash("sha256").update(candidate, "utf8").digest();
  const b = crypto2.createHash("sha256").update(expected, "utf8").digest();
  return crypto2.timingSafeEqual(a, b);
}
var CLS_CODE_MAP = {
  "\u09AA\u09CD\u09B2\u09C7": "PL",
  "\u09A8\u09BE\u09B0\u09CD\u09B8\u09BE\u09B0\u09BF": "NR",
  "\u0995\u09C7\u099C\u09BF": "KG",
  "\u09AA\u09CD\u09B0\u09A5\u09AE": "01",
  "\u09A6\u09CD\u09AC\u09BF\u09A4\u09C0\u09AF\u09BC": "02",
  "\u09A4\u09C3\u09A4\u09C0\u09AF\u09BC": "03",
  "\u099A\u09A4\u09C1\u09B0\u09CD\u09A5": "04",
  "\u09AA\u099E\u09CD\u099A\u09AE": "05",
  "\u09B7\u09B7\u09CD\u09A0": "06",
  "\u09B8\u09AA\u09CD\u09A4\u09AE": "07",
  "\u0985\u09B7\u09CD\u099F\u09AE": "08",
  "\u09A8\u09AC\u09AE": "09",
  "\u09A6\u09B6\u09AE": "10"
};
var SEC_CODE_MAP = {
  "\u0995": "A",
  "\u0996": "B",
  "\u0997": "C",
  "\u0998": "D",
  "\u0999": "E",
  "\u09AC\u09BF\u099C\u09CD\u099E\u09BE\u09A8": "SCI",
  "\u09AE\u09BE\u09A8\u09AC\u09BF\u0995": "HUM",
  "\u09AC\u09CD\u09AF\u09AC\u09B8\u09BE\u09AF\u09BC \u09B6\u09BF\u0995\u09CD\u09B7\u09BE": "BUS"
};
function normalizeAsciiYearServer(y) {
  const bnDigits = "\u09E6\u09E7\u09E8\u09E9\u09EA\u09EB\u09EC\u09ED\u09EE\u09EF";
  return String(y || "2026").replace(/[০-৯]/g, (ch) => String(bnDigits.indexOf(ch))).replace(/\D/g, "").slice(0, 4) || "2026";
}
function generateUniqueStudentUserId(requestedId, year, cls, section, existingMap) {
  const cleanReq = requestedId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (cleanReq && !existingMap[cleanReq]) {
    return cleanReq;
  }
  const yrShort = normalizeAsciiYearServer(year).slice(-2);
  const clsCode = CLS_CODE_MAP[cls.trim()] || cls.trim().replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 3) || "ST";
  const secCode = SEC_CODE_MAP[section.trim()] || section.trim().replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 3) || "A";
  for (let i = 0; i < 30; i++) {
    const rnd = String(1e3 + crypto2.randomInt(0, 9e3));
    const candidate = `${yrShort}-${clsCode}${secCode}-${rnd}`;
    if (!existingMap[candidate]) return candidate;
  }
  return `${yrShort}-${clsCode}${secCode}-${crypto2.randomUUID().slice(0, 5).toUpperCase()}`;
}
async function resolveStudentAuthMap() {
  const localMap = readJsonFile(STUDENT_AUTH_FILE, {});
  if (getSupabaseConfig().configured) {
    const dbMap = await loadStudentAuthMapFromSupabase();
    return { ...localMap, ...dbMap };
  }
  return localMap;
}
async function persistStudentAuthMap(authMap) {
  writeJsonFile(STUDENT_AUTH_FILE, authMap);
  if (getSupabaseConfig().configured) {
    await saveStudentAuthMapToSupabase(authMap);
  }
}
var seededStudentAuthPromise = null;
async function ensureSeededStudentAuthEntriesOnce(seedSource) {
  if (seededStudentAuthPromise) {
    await seededStudentAuthPromise;
    return;
  }
  seededStudentAuthPromise = (async () => {
    try {
      const localStore = readLocalSchoolStore();
      const rawAdms = Array.isArray(seedSource?.admissions) ? seedSource.admissions : localStore.admissions;
      const rawStus = Array.isArray(seedSource?.students) ? seedSource.students : localStore.students;
      const rawYs = seedSource?.yearState && typeof seedSource.yearState === "object" ? seedSource.yearState : localStore.yearState && typeof localStore.yearState === "object" ? localStore.yearState : {};
      const yearSnaps = rawYs.yearSnapshots && typeof rawYs.yearSnapshots === "object" ? rawYs.yearSnapshots : {};
      const candidateByUid = /* @__PURE__ */ new Map();
      const collectList = (list, fallbackYear) => {
        if (!Array.isArray(list)) return;
        for (const item of list) {
          if (!item || typeof item !== "object") continue;
          const suid = String(item.studentUserId || "").trim().toUpperCase();
          if (!suid) continue;
          const isStu = item.roll !== void 0 && item.admissionId !== void 0;
          const prev = candidateByUid.get(suid);
          const admissionId = String(
            isStu ? item.admissionId || "" : item.id || prev?.admissionId || ""
          );
          const linkedStudentId = String(
            isStu ? item.id || "" : item.linkedStudentId || prev?.linkedStudentId || ""
          );
          candidateByUid.set(suid, {
            userId: suid,
            admissionId: admissionId || prev?.admissionId || "",
            linkedStudentId: linkedStudentId || prev?.linkedStudentId || "",
            name: String(item.name || prev?.name || ""),
            cls: String(item.cls || prev?.cls || ""),
            section: String(item.section || prev?.section || "\u0995"),
            year: String(item.year || prev?.year || fallbackYear)
          });
        }
      };
      collectList(rawAdms, "2026");
      collectList(rawStus, "2026");
      for (const [yrKey, snapObj] of Object.entries(yearSnaps)) {
        if (!snapObj || typeof snapObj !== "object") continue;
        collectList(snapObj.admissions, yrKey);
        collectList(snapObj.students, yrKey);
      }
      if (candidateByUid.size === 0) return;
      const authMap = await resolveStudentAuthMap();
      const missing = [];
      for (const rec of candidateByUid.values()) {
        if (!authMap[rec.userId]) {
          const tail = rec.userId.split("-").pop() || "1001";
          missing.push({ ...rec, password: `stu${tail}` });
        }
      }
      if (missing.length === 0) return;
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const sessionSecret = await resolveSessionSecret();
      const BATCH_SIZE = 16;
      for (let i = 0; i < missing.length; i += BATCH_SIZE) {
        const chunk = missing.slice(i, i + BATCH_SIZE);
        const hashedChunk = await Promise.all(
          chunk.map(async (m) => {
            const { salt, hash } = await hashPasswordAsync(m.password);
            return {
              userId: m.userId,
              salt,
              hash,
              encPassword: encryptStudentPassword(m.password, sessionSecret),
              admissionId: m.admissionId,
              linkedStudentId: m.linkedStudentId,
              name: m.name,
              cls: m.cls,
              section: m.section,
              year: m.year,
              createdAt: nowIso
            };
          })
        );
        for (const entry of hashedChunk) {
          authMap[entry.userId] = entry;
        }
      }
      await persistStudentAuthMap(authMap);
    } catch {
    } finally {
      seededStudentAuthPromise = null;
    }
  })();
  await seededStudentAuthPromise;
}
function buildAdminStudentPasswordsMap(authMap, secret) {
  const out = {};
  for (const [uid, entry] of Object.entries(authMap)) {
    if (!entry || typeof entry.encPassword !== "string" || !entry.encPassword) continue;
    const dec = decryptStudentPassword(entry.encPassword, secret);
    if (dec) {
      out[uid.trim().toUpperCase()] = dec;
    }
  }
  return out;
}
function readLocalSchoolStore() {
  return readJsonFile(LOCAL_ADMISSIONS_FILE, {
    settings: {},
    admissions: [],
    students: [],
    studentCosts: [],
    paymentHistory: [],
    financialAccounts: [],
    results: {}
  });
}
function writeLocalSchoolStore(store) {
  writeJsonFile(LOCAL_ADMISSIONS_FILE, store);
}
var server2026SeedDone = false;
var server2026SeedPromise = null;
async function ensureServer2026StudentsSeededOnce() {
  if (server2026SeedDone) return;
  if (server2026SeedPromise) {
    await server2026SeedPromise;
    return;
  }
  server2026SeedPromise = (async () => {
    try {
      const sbCfg = getSupabaseConfig();
      if (sbCfg.configured) {
        const seedRes = await ensure2026TenFullInfoSeedInSupabase();
        if (!seedRes.ok) {
          return;
        }
        const localStore2 = readLocalSchoolStore();
        const localYs = localStore2.yearState && typeof localStore2.yearState === "object" ? localStore2.yearState : {};
        const localActiveYr = String(localYs.activeYear || "2026").trim() || "2026";
        const localSnaps = localYs.yearSnapshots && typeof localYs.yearSnapshots === "object" ? localYs.yearSnapshots : {};
        const local2026Students = Array.isArray(localSnaps["2026"]?.students) ? localSnaps["2026"].students : [];
        if (seedRes.seeded && seedRes.yearState) {
          const ys2 = seedRes.yearState;
          const activeYr2 = String(ys2.activeYear || "2026").trim() || "2026";
          const nextAdms = Array.isArray(seedRes.admissions) ? seedRes.admissions : [];
          const nextAdmIds = new Set(nextAdms.map((a) => String(a.id || "")));
          const otherAdms = localStore2.admissions.filter((a) => {
            const yr = String(a.year || "2026");
            return yr !== "2026" && !nextAdmIds.has(String(a.id || ""));
          });
          localStore2.admissions = [...otherAdms, ...nextAdms];
          localStore2.yearState = ys2;
          if (activeYr2 === "2026") {
            if (Array.isArray(seedRes.students)) localStore2.students = seedRes.students;
            if (Array.isArray(seedRes.studentCosts)) localStore2.studentCosts = seedRes.studentCosts;
            if (Array.isArray(seedRes.paymentHistory)) localStore2.paymentHistory = seedRes.paymentHistory;
          }
          writeLocalSchoolStore(localStore2);
          server2026SeedDone = true;
          return;
        }
        if (seedRes.alreadySeeded && (localActiveYr === "2026" && localStore2.students.length === 0 || local2026Students.length === 0)) {
          const snap = await loadFullSnapshot(true);
          if (snap.ok && snap.data) {
            const d = snap.data;
            if (Array.isArray(d.admissions)) localStore2.admissions = d.admissions;
            if (Array.isArray(d.students)) localStore2.students = d.students;
            if (Array.isArray(d.studentCosts)) localStore2.studentCosts = d.studentCosts;
            if (Array.isArray(d.paymentHistory)) localStore2.paymentHistory = d.paymentHistory;
            if (d.yearState && typeof d.yearState === "object") {
              localStore2.yearState = d.yearState;
            }
            writeLocalSchoolStore(localStore2);
          }
        }
        server2026SeedDone = true;
        return;
      }
      const localStore = readLocalSchoolStore();
      const ys = localStore.yearState && typeof localStore.yearState === "object" ? { ...localStore.yearState } : {};
      const activeYr = String(ys.activeYear || "2026").trim() || "2026";
      const availYears = Array.isArray(ys.availableYears) ? ys.availableYears : ["2024", "2025", "2026", "2027", "2028"];
      const prevSnaps = ys.yearSnapshots && typeof ys.yearSnapshots === "object" ? { ...ys.yearSnapshots } : {};
      const base2026Snap = prevSnaps["2026"] && typeof prevSnaps["2026"] === "object" ? { ...prevSnaps["2026"] } : {};
      if (localStore.seed2026Done || base2026Snap.seed2026Done === true || base2026Snap._userModified2026 === true) {
        server2026SeedDone = true;
        return;
      }
      let clsList = Array.isArray(base2026Snap.classes) ? base2026Snap.classes : [];
      let costTypeList = Array.isArray(base2026Snap.costTypes) ? base2026Snap.costTypes : [];
      if (!clsList.length) {
        for (const snapVal of Object.values(prevSnaps)) {
          if (snapVal && Array.isArray(snapVal.classes) && snapVal.classes.length) {
            clsList = snapVal.classes;
            if (!costTypeList.length && Array.isArray(snapVal.costTypes)) {
              costTypeList = snapVal.costTypes;
            }
            break;
          }
        }
      }
      if (clsList.length) {
        const existing2026Students = Array.isArray(base2026Snap.students) && base2026Snap.students.length ? base2026Snap.students : activeYr === "2026" ? localStore.students : [];
        const existing2026Admissions = Array.isArray(base2026Snap.admissions) && base2026Snap.admissions.length ? base2026Snap.admissions : localStore.admissions.filter((a) => !a.year || String(a.year) === "2026");
        const existing2026Costs = Array.isArray(base2026Snap.studentCosts) && base2026Snap.studentCosts.length ? base2026Snap.studentCosts : activeYr === "2026" ? localStore.studentCosts : [];
        const existing2026History = Array.isArray(base2026Snap.paymentHistory) && base2026Snap.paymentHistory.length ? base2026Snap.paymentHistory : activeYr === "2026" ? localStore.paymentHistory : [];
        const needsSeed = Boolean(
          yearSnapshotNeeds2026TenFullInfoSeed(
            {
              classes: clsList,
              students: existing2026Students,
              admissions: existing2026Admissions,
              seed2026Done: Boolean(base2026Snap.seed2026Done),
              _userModified2026: Boolean(base2026Snap._userModified2026)
            },
            clsList
          )
        );
        if (needsSeed) {
          const upgraded = buildTenFullInfoStudentsData({
            classes: clsList,
            costTypes: costTypeList,
            existingStudents: existing2026Students,
            existingAdmissions: existing2026Admissions,
            existingStudentCosts: existing2026Costs,
            existingPaymentHistory: existing2026History,
            targetYear: "2026",
            perSectionTarget: 10,
            useCapacity: false,
            preserveOnlyComplete: true
          });
          prevSnaps["2026"] = {
            ...base2026Snap,
            classes: clsList,
            costTypes: costTypeList,
            students: upgraded.students,
            admissions: upgraded.admissions,
            studentCosts: upgraded.studentCosts,
            paymentHistory: upgraded.paymentHistory,
            seed2026Done: true
          };
          localStore.yearState = {
            activeYear: activeYr,
            availableYears: availYears.includes("2026") ? availYears : ["2026", ...availYears],
            yearSnapshots: prevSnaps
          };
          const otherAdms = localStore.admissions.filter(
            (a) => a.year && String(a.year) !== "2026"
          );
          localStore.admissions = [...otherAdms, ...upgraded.admissions];
          if (activeYr === "2026") {
            localStore.students = upgraded.students;
            localStore.studentCosts = upgraded.studentCosts;
            localStore.paymentHistory = upgraded.paymentHistory;
          }
          localStore.seed2026Done = true;
          writeLocalSchoolStore(localStore);
        } else {
          localStore.seed2026Done = true;
          writeLocalSchoolStore(localStore);
        }
      }
      server2026SeedDone = true;
    } catch {
    } finally {
      server2026SeedPromise = null;
    }
  })();
  await server2026SeedPromise;
}
async function resolveStudentFeePayments() {
  const localList = readJsonFile(STUDENT_FEE_PAYMENTS_FILE, []);
  if (getSupabaseConfig().configured) {
    const dbList = await loadStudentFeePaymentsFromSupabase();
    if (dbList.length > 0) return dbList;
  }
  return Array.isArray(localList) ? localList : [];
}
async function persistStudentFeePayments(list) {
  writeJsonFile(STUDENT_FEE_PAYMENTS_FILE, list);
  if (getSupabaseConfig().configured) {
    await saveStudentFeePaymentsToSupabase(list);
  }
}
async function resolveRecruitmentApplications() {
  const localList = readJsonFile(RECRUITMENT_FILE, []);
  if (getSupabaseConfig().configured) {
    const dbList = await loadRecruitmentApplicationsFromSupabase();
    if (dbList.length > 0) return dbList;
  }
  return Array.isArray(localList) ? localList : [];
}
async function persistRecruitmentApplications(list) {
  writeJsonFile(RECRUITMENT_FILE, list);
  if (getSupabaseConfig().configured) {
    await saveRecruitmentApplicationsToSupabase(list);
  }
}
async function resolveDeveloperProfile() {
  if (getSupabaseConfig().configured) {
    const dbProfile = await loadDeveloperProfileFromSupabase();
    if (dbProfile) {
      try {
        writeJsonFile(DEVELOPER_PROFILE_FILE, {
          configured: true,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
          profile: dbProfile
        });
      } catch {
      }
      return dbProfile;
    }
  }
  const localFile = readJsonFile(DEVELOPER_PROFILE_FILE, {});
  if (localFile && localFile.configured && localFile.profile && typeof localFile.profile === "object") {
    return sanitizeDeveloperProfile(localFile.profile, DEFAULT_DEV_PROFILE);
  }
  return null;
}
async function persistDeveloperProfile(profileInput) {
  const cleanProfile = sanitizeDeveloperProfile(profileInput, DEFAULT_DEV_PROFILE);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  try {
    writeJsonFile(DEVELOPER_PROFILE_FILE, {
      configured: true,
      updatedAt: now,
      profile: cleanProfile
    });
  } catch {
  }
  try {
    const localStore = readLocalSchoolStore();
    if (localStore.yearState && typeof localStore.yearState === "object") {
      const ys = { ...localStore.yearState };
      if (ys.yearSnapshots && typeof ys.yearSnapshots === "object" && !Array.isArray(ys.yearSnapshots)) {
        const nextSnaps = { ...ys.yearSnapshots };
        for (const [yr, snap] of Object.entries(nextSnaps)) {
          if (snap && typeof snap === "object" && !Array.isArray(snap)) {
            const sr = snap;
            const prevSet = sr.settings && typeof sr.settings === "object" && !Array.isArray(sr.settings) ? sr.settings : {};
            nextSnaps[yr] = { ...sr, settings: { ...prevSet, ...cleanProfile } };
          }
        }
        ys.yearSnapshots = nextSnaps;
        localStore.yearState = ys;
        writeLocalSchoolStore(localStore);
      }
    }
  } catch {
  }
  if (getSupabaseConfig().configured) {
    await saveDeveloperProfileToSupabase(cleanProfile);
  }
  broadcastSchoolUpdate("developer-profile", ["settings"]);
  return cleanProfile;
}
function mergeDeveloperProfileIntoSettings(settingsObj, devProfile) {
  if (!devProfile) return settingsObj;
  const base = settingsObj && typeof settingsObj === "object" && !Array.isArray(settingsObj) ? settingsObj : {};
  return { ...base, ...devProfile };
}
async function resolveLeadershipProfiles() {
  if (getSupabaseConfig().configured) {
    const dbProfiles = await loadLeadershipProfilesFromSupabase();
    if (dbProfiles) {
      try {
        writeJsonFile(LEADERSHIP_PROFILES_FILE, {
          configured: true,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
          profiles: dbProfiles
        });
      } catch {
      }
      return dbProfiles;
    }
  }
  const localFile = readJsonFile(LEADERSHIP_PROFILES_FILE, {});
  if (localFile && localFile.configured && localFile.profiles && typeof localFile.profiles === "object") {
    return sanitizeLeadershipProfiles(localFile.profiles, DEFAULT_LEADERSHIP_PROFILES);
  }
  return null;
}
async function persistLeadershipProfiles(profilesInput, fallbackBase) {
  const cleanProfiles = sanitizeLeadershipProfiles(profilesInput, fallbackBase || DEFAULT_LEADERSHIP_PROFILES);
  for (const photoKey of ["founderPhoto", "principalPhoto", "vicePrincipalPhoto"]) {
    if (cleanProfiles[photoKey] && cleanProfiles[photoKey].startsWith("data:image/")) {
      try {
        const uploaded = await uploadStaffAccountPhotoToSupabase(cleanProfiles[photoKey]);
        if (uploaded.url) cleanProfiles[photoKey] = uploaded.url;
      } catch {
      }
    }
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  try {
    writeJsonFile(LEADERSHIP_PROFILES_FILE, {
      configured: true,
      updatedAt: now,
      profiles: cleanProfiles
    });
  } catch {
  }
  try {
    const localStore = readLocalSchoolStore();
    localStore.settings = {
      ...localStore.settings && typeof localStore.settings === "object" ? localStore.settings : {},
      ...cleanProfiles
    };
    if (localStore.yearState && typeof localStore.yearState === "object") {
      const ys = { ...localStore.yearState };
      if (ys.yearSnapshots && typeof ys.yearSnapshots === "object" && !Array.isArray(ys.yearSnapshots)) {
        const nextSnaps = { ...ys.yearSnapshots };
        for (const [yr, snap] of Object.entries(nextSnaps)) {
          if (snap && typeof snap === "object" && !Array.isArray(snap)) {
            const sr = snap;
            const prevSet = sr.settings && typeof sr.settings === "object" && !Array.isArray(sr.settings) ? sr.settings : {};
            nextSnaps[yr] = { ...sr, settings: { ...prevSet, ...cleanProfiles } };
          }
        }
        ys.yearSnapshots = nextSnaps;
        localStore.yearState = ys;
      }
    }
    writeLocalSchoolStore(localStore);
  } catch {
  }
  if (getSupabaseConfig().configured) {
    await saveLeadershipProfilesToSupabase(cleanProfiles);
  }
  return cleanProfiles;
}
function mergeLeadershipIntoSettings(settingsObj, leadershipProfiles) {
  if (!leadershipProfiles) return settingsObj;
  const base = settingsObj && typeof settingsObj === "object" && !Array.isArray(settingsObj) ? settingsObj : {};
  return { ...base, ...leadershipProfiles };
}
async function resolveSiteBranding() {
  if (getSupabaseConfig().configured) {
    const dbBrand = await loadSiteBrandingFromSupabase();
    if (dbBrand) {
      try {
        writeJsonFile(SITE_BRANDING_FILE, {
          configured: true,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
          branding: dbBrand
        });
      } catch {
      }
      return dbBrand;
    }
  }
  const localFile = readJsonFile(SITE_BRANDING_FILE, {});
  if (localFile && localFile.configured && localFile.branding && typeof localFile.branding === "object") {
    return sanitizeSiteBranding(localFile.branding, DEFAULT_SITE_BRANDING);
  }
  return null;
}
async function persistSiteBranding(brandingInput, fallbackBase) {
  const clean = sanitizeSiteBranding(brandingInput, fallbackBase || DEFAULT_SITE_BRANDING);
  if (clean.faviconUrl && clean.faviconUrl.startsWith("data:image/")) {
    try {
      const uploaded = await uploadFaviconToSupabase(clean.faviconUrl);
      if (uploaded.url) clean.faviconUrl = uploaded.url;
    } catch {
    }
  }
  if (clean.headerLogo && clean.headerLogo.startsWith("data:image/")) {
    try {
      const uploaded = await uploadFaviconToSupabase(clean.headerLogo);
      if (uploaded.url) clean.headerLogo = uploaded.url;
    } catch {
    }
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  try {
    writeJsonFile(SITE_BRANDING_FILE, {
      configured: true,
      updatedAt: now,
      branding: clean
    });
  } catch {
  }
  try {
    const localStore = readLocalSchoolStore();
    localStore.settings = {
      ...localStore.settings && typeof localStore.settings === "object" ? localStore.settings : {},
      ...clean
    };
    if (localStore.yearState && typeof localStore.yearState === "object") {
      const ys = { ...localStore.yearState };
      if (ys.yearSnapshots && typeof ys.yearSnapshots === "object" && !Array.isArray(ys.yearSnapshots)) {
        const nextSnaps = { ...ys.yearSnapshots };
        for (const [yr, snap] of Object.entries(nextSnaps)) {
          if (snap && typeof snap === "object" && !Array.isArray(snap)) {
            const sr = snap;
            const prevSet = sr.settings && typeof sr.settings === "object" && !Array.isArray(sr.settings) ? sr.settings : {};
            nextSnaps[yr] = { ...sr, settings: { ...prevSet, ...clean } };
          }
        }
        ys.yearSnapshots = nextSnaps;
        localStore.yearState = ys;
      }
    }
    writeLocalSchoolStore(localStore);
  } catch {
  }
  if (getSupabaseConfig().configured) {
    await saveSiteBrandingToSupabase(clean);
  }
  broadcastSchoolUpdate("site-branding", ["settings"]);
  return clean;
}
function mergeSiteBrandingIntoSettings(settingsObj, branding) {
  if (!branding) return settingsObj;
  const base = settingsObj && typeof settingsObj === "object" && !Array.isArray(settingsObj) ? settingsObj : {};
  return { ...base, ...branding };
}
function findUnauthorizedDevKeyChange(settingsCandidate, baselineDev) {
  if (!settingsCandidate || typeof settingsCandidate !== "object" || Array.isArray(settingsCandidate)) {
    return null;
  }
  const s = settingsCandidate;
  for (const k of DEV_SETTING_KEYS) {
    if (!(k in s)) continue;
    const incomingVal = typeof s[k] === "string" ? s[k].trim() : String(s[k] ?? "").trim();
    const expectedVal = String(baselineDev[k] ?? "").trim();
    if (incomingVal !== expectedVal) {
      return k;
    }
  }
  return null;
}
function enforceDevProfileOnYearState(ysRaw, devProfile) {
  if (!devProfile || !ysRaw || typeof ysRaw !== "object" || Array.isArray(ysRaw)) return ysRaw;
  const ys = { ...ysRaw };
  if (ys.yearSnapshots && typeof ys.yearSnapshots === "object" && !Array.isArray(ys.yearSnapshots)) {
    const nextSnaps = { ...ys.yearSnapshots };
    for (const [yr, snap] of Object.entries(nextSnaps)) {
      if (snap && typeof snap === "object" && !Array.isArray(snap)) {
        const sr = snap;
        if (sr.settings && typeof sr.settings === "object") {
          nextSnaps[yr] = {
            ...sr,
            settings: mergeDeveloperProfileIntoSettings(sr.settings, devProfile)
          };
        }
      }
    }
    ys.yearSnapshots = nextSnaps;
  }
  return ys;
}
function isMasterAdminUser(u) {
  return Boolean(
    u && u.role !== "student" && (u.isMasterAdmin || u.role === "master" || u.role === "developer")
  );
}
function getStaffModulePerm(u, modId) {
  if (!u || u.role === "student") return null;
  if (isMasterAdminUser(u)) return "view_edit_delete";
  if (u.via === "staff") {
    const p = u.modulePermissions && u.modulePermissions[modId];
    return p && VALID_PERM_LEVELS.has(p) ? p : null;
  }
  return Array.isArray(u.allowedModules) && u.allowedModules.includes(modId) ? "view_edit_delete" : null;
}
function canViewAnyModule(u, mods) {
  if (!u || u.role === "student") return false;
  if (isMasterAdminUser(u)) return true;
  return mods.some((m) => Boolean(getStaffModulePerm(u, m)));
}
function canEditAnyModule(u, mods) {
  if (!u || u.role === "student") return false;
  if (isMasterAdminUser(u)) return true;
  return mods.some((m) => {
    const p = getStaffModulePerm(u, m);
    return p === "view_edit" || p === "view_edit_delete";
  });
}
function canDeleteAnyModule(u, mods) {
  if (!u || u.role === "student") return false;
  if (isMasterAdminUser(u)) return true;
  return mods.some((m) => getStaffModulePerm(u, m) === "view_edit_delete");
}
var SYNC_SLICE_TO_MODULES = {
  settings: ["settings"],
  costTypes: ["student-costs", "fees", "settings"],
  classes: ["classes"],
  subjects: ["classes", "routine"],
  students: ["students", "admissions", "fees", "student-costs"],
  studentCosts: ["student-costs", "students", "fees", "admissions"],
  paymentHistory: ["fees", "students", "student-costs"],
  studentFeePayments: ["fees", "students", "student-costs"],
  teachers: ["teachers", "routine", "recruitment"],
  notices: ["notices"],
  circulars: ["circulars"],
  homework: ["homework"],
  achievements: ["achievements"],
  questionBank: ["question-bank"],
  routine: ["routine"],
  examSeatPlans: ["exam-seat-plan"],
  books: ["library"],
  loans: ["library"],
  routes: ["transport"],
  media: ["media"],
  attendance: ["attendance"],
  attendanceTimes: ["attendance"],
  attendanceLeaveTimes: ["attendance"],
  results: ["results"],
  admissions: ["admissions", "students"],
  recruitmentApplications: ["recruitment"],
  departments: ["departments"],
  employees: ["employees", "recruitment"],
  officeAttendance: ["office-attendance"],
  officeAttendanceTimes: ["office-attendance"],
  officeAttendanceLeaveTimes: ["office-attendance"],
  leaves: ["leaves"],
  payroll: ["payroll"],
  salaryAdvances: ["payroll"],
  tasks: ["tasks"],
  expenses: ["expenses"],
  financialAccounts: ["financial-accounts"],
  officeDocs: ["office-docs"],
  yearState: ["settings", "students", "classes", "teachers", "results", "fees", "admissions"]
};
function computeStaffAllowedSyncSlices(u) {
  const allowedEditSlices = /* @__PURE__ */ new Set();
  const allowedDeleteSlices = /* @__PURE__ */ new Set();
  for (const [sliceKey, mods] of Object.entries(SYNC_SLICE_TO_MODULES)) {
    if (canEditAnyModule(u, mods)) allowedEditSlices.add(sliceKey);
    if (canDeleteAnyModule(u, mods)) allowedDeleteSlices.add(sliceKey);
  }
  return { allowedEditSlices, allowedDeleteSlices };
}
function scrubSettingsForRestricted(settingsRaw) {
  if (!settingsRaw || typeof settingsRaw !== "object" || Array.isArray(settingsRaw)) {
    return settingsRaw;
  }
  const s = { ...settingsRaw };
  if ("yearSnapshots" in s) delete s.yearSnapshots;
  return s;
}
function filterYearStateForUser(yearStateRaw, u) {
  if (!yearStateRaw || typeof yearStateRaw !== "object" || Array.isArray(yearStateRaw)) {
    return yearStateRaw;
  }
  if (isMasterAdminUser(u)) return yearStateRaw;
  const ys = { ...yearStateRaw };
  const rawSnaps = ys.yearSnapshots && typeof ys.yearSnapshots === "object" && !Array.isArray(ys.yearSnapshots) ? ys.yearSnapshots : null;
  if (!rawSnaps) return ys;
  if (u.role === "student") {
    ys.yearSnapshots = {};
    return ys;
  }
  const allowStudents = canViewAnyModule(u, [
    "students",
    "attendance",
    "results",
    "exam-seat-plan",
    "fees",
    "library",
    "transport",
    "student-costs",
    "financial-accounts",
    "dashboard"
  ]);
  const allowFeesAndCosts = canViewAnyModule(u, ["students", "fees", "student-costs", "financial-accounts", "dashboard"]);
  const allowAdmissions = canViewAnyModule(u, ["admissions", "students"]);
  const allowEmployees = canViewAnyModule(u, [
    "employees",
    "office-attendance",
    "leaves",
    "payroll",
    "tasks",
    "recruitment",
    "financial-accounts"
  ]);
  const allowLoans = canViewAnyModule(u, ["library"]);
  const allowAttendance = canViewAnyModule(u, ["attendance", "dashboard"]);
  const allowResults = canViewAnyModule(u, ["results", "dashboard"]);
  const allowDepartments = canViewAnyModule(u, ["departments", "employees"]);
  const allowOfficeAtt = canViewAnyModule(u, ["office-attendance"]);
  const allowLeaves = canViewAnyModule(u, ["leaves"]);
  const allowPayroll = canViewAnyModule(u, ["payroll", "financial-accounts"]);
  const allowTasks = canViewAnyModule(u, ["tasks"]);
  const allowExpenses = canViewAnyModule(u, ["expenses", "financial-accounts", "dashboard"]);
  const allowFinancialAccounts = canViewAnyModule(u, ["financial-accounts"]);
  const allowOfficeDocs = canViewAnyModule(u, ["office-docs"]);
  const filteredSnaps = {};
  for (const [yrKey, yrVal] of Object.entries(rawSnaps)) {
    if (!yrVal || typeof yrVal !== "object" || Array.isArray(yrVal)) {
      filteredSnaps[yrKey] = yrVal;
      continue;
    }
    const snap = { ...yrVal };
    if (!allowStudents) snap.students = [];
    if (!allowFeesAndCosts) {
      snap.studentCosts = [];
      snap.paymentHistory = [];
    }
    if (!allowAdmissions) snap.admissions = [];
    if (!allowLoans) snap.loans = [];
    if (!allowAttendance) {
      snap.attendance = {};
      snap.attendanceTimes = {};
      snap.attendanceLeaveTimes = {};
    }
    if (!allowResults) snap.results = {};
    if (!allowDepartments) snap.departments = [];
    if (!allowEmployees) snap.employees = [];
    if (!allowOfficeAtt) {
      snap.officeAttendance = {};
      snap.officeAttendanceTimes = {};
      snap.officeAttendanceLeaveTimes = {};
    }
    if (!allowLeaves) snap.leaves = [];
    if (!allowPayroll) {
      snap.payroll = [];
      snap.salaryAdvances = [];
    }
    if (!allowTasks) snap.tasks = [];
    if (!allowExpenses) snap.expenses = [];
    if (!allowFinancialAccounts) snap.financialAccounts = [];
    if (!allowOfficeDocs) snap.officeDocs = [];
    if (snap.settings) snap.settings = scrubSettingsForRestricted(snap.settings);
    filteredSnaps[yrKey] = snap;
  }
  ys.yearSnapshots = filteredSnaps;
  return ys;
}
function normalizeStaffEmail(raw) {
  return typeof raw === "string" ? raw.trim().toLowerCase().slice(0, 160) : "";
}
function isValidEmailFormat(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}
function safeStaffPhotoInput(raw) {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) {
    try {
      const parsed = new URL(s);
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString().slice(0, 1500) : "";
    } catch {
      return "";
    }
  }
  if (/^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\r\n]+$/i.test(s)) {
    return s;
  }
  return "";
}
function sanitizeStaffAccount(acc) {
  return {
    id: acc.id,
    name: acc.name,
    designation: acc.designation,
    email: acc.email,
    phone: acc.phone,
    photoUrl: acc.photoUrl || "",
    active: acc.active !== false,
    modulePermissions: sanitizeModulePermissions(acc.modulePermissions),
    ...Array.isArray(acc.dashboardWidgets) ? { dashboardWidgets: sanitizeDashboardWidgets(acc.dashboardWidgets) || [] } : {},
    createdAt: acc.createdAt,
    updatedAt: acc.updatedAt
  };
}
function sanitizeStaffAccountForCaller(acc, caller, sessionSecret) {
  const base = sanitizeStaffAccount(acc);
  if (caller && isMasterAdminUser(caller) && sessionSecret) {
    return {
      ...base,
      passwordPlain: decryptStudentPassword(acc.encPassword, sessionSecret)
    };
  }
  return base;
}
async function resolveStaffAccounts() {
  const localList = readJsonFile(STAFF_AUTH_FILE, []);
  const safeLocal = Array.isArray(localList) ? localList : [];
  if (getSupabaseConfig().configured) {
    const dbRes = await loadStaffAccountsFromSupabase();
    if (dbRes.ok && dbRes.found) {
      return dbRes.accounts;
    }
  }
  return safeLocal;
}
async function persistStaffAccounts(list) {
  let savedLocal = false;
  try {
    writeJsonFile(STAFF_AUTH_FILE, list);
    savedLocal = true;
  } catch {
    savedLocal = false;
  }
  let savedDb = false;
  if (getSupabaseConfig().configured) {
    savedDb = await saveStaffAccountsToSupabase(list);
  }
  return savedLocal || savedDb;
}
function safeRecruitmentUrl(raw) {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) {
    try {
      const u = new URL(s);
      return u.protocol === "https:" || u.protocol === "http:" ? u.toString().slice(0, 1500) : "";
    } catch {
      return "";
    }
  }
  if (/^data:(?:image\/(?:jpeg|jpg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/=\r\n]+$/i.test(s)) {
    return s;
  }
  return "";
}
function collectRecruitmentStoragePaths(app2) {
  const paths = [];
  if (app2.photoStoragePath) paths.push(app2.photoStoragePath);
  if (app2.signatureStoragePath) paths.push(app2.signatureStoragePath);
  if (Array.isArray(app2.educations)) {
    for (const ed of app2.educations) {
      if (ed?.certificateStoragePath) paths.push(ed.certificateStoragePath);
    }
  }
  return Array.from(new Set(paths.filter(Boolean)));
}
function signToken(user, secret) {
  const revokedBefore = user.via === "staff" ? revokedStaffBefore.get(String(user.id || "").trim().toLowerCase()) || 0 : user.role === "master" ? revokedMasterBefore : user.role === "developer" ? revokedDeveloperBefore : 0;
  const now = Math.max(Date.now(), revokedBefore + 1);
  const payload = {
    ...user,
    jti: crypto2.randomUUID(),
    iat: now,
    exp: now + TOKEN_TTL_MS
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto2.createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}
function verifyToken(token, secret) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto2.createHmac("sha256", secret).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto2.timingSafeEqual(sigBuf, expectedBuf)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    );
    if (!parsed || typeof parsed.exp !== "number" || Date.now() > parsed.exp) {
      return null;
    }
    if (!parsed.jti || revokedTokens.has(parsed.jti)) {
      return null;
    }
    if (parsed.via === "staff") {
      const staffEmail = String(parsed.id || "").trim().toLowerCase();
      const revokedAt = revokedStaffBefore.get(staffEmail);
      const issuedAt = typeof parsed.iat === "number" ? parsed.iat : 0;
      if (revokedAt && issuedAt <= revokedAt) {
        return null;
      }
    }
    if (parsed.role === "master" && revokedMasterBefore && Number(parsed.iat || 0) <= revokedMasterBefore) {
      return null;
    }
    if (parsed.role === "developer" && revokedDeveloperBefore && Number(parsed.iat || 0) <= revokedDeveloperBefore) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
function extractBearerToken(req) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return "";
  return header.slice(7).trim();
}
async function resolveSiteBillingControl() {
  if (getSupabaseConfig().configured) {
    const dbCtrl = await loadSiteBillingControlFromSupabase();
    if (dbCtrl) {
      try {
        writeJsonFile(SITE_BILLING_CONTROL_FILE, dbCtrl);
      } catch {
      }
      return dbCtrl;
    }
  }
  const localCtrl = readJsonFile(
    SITE_BILLING_CONTROL_FILE,
    DEFAULT_SITE_BILLING_CONTROL
  );
  return sanitizeSiteBillingControl(localCtrl, DEFAULT_SITE_BILLING_CONTROL);
}
async function persistSiteBillingControl(input, actorId = "") {
  const current = await resolveSiteBillingControl();
  const next = sanitizeSiteBillingControl(
    {
      ...current,
      ...input,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      updatedBy: actorId || current.updatedBy || ""
    },
    current
  );
  writeJsonFile(SITE_BILLING_CONTROL_FILE, next);
  if (getSupabaseConfig().configured) {
    await saveSiteBillingControlToSupabase(next);
  }
  broadcastSchoolUpdate("site-billing-control", ["settings"]);
  return next;
}
var auditLogWriteQueue = Promise.resolve();
var auditLogsCache = null;
var AUDIT_LOGS_CACHE_TTL_MS = 15e3;
function queueAuditMutation(fn) {
  const next = auditLogWriteQueue.catch(() => void 0).then(fn);
  auditLogWriteQueue = next.catch(() => void 0);
  return next;
}
async function resolveAuditLogs(forceRemote = false) {
  if (!forceRemote && auditLogsCache && Date.now() - auditLogsCache.loadedAt < AUDIT_LOGS_CACHE_TTL_MS) {
    return auditLogsCache.logs;
  }
  if (getSupabaseConfig().configured) {
    const dbLogs = await loadAuditLogsFromSupabase();
    if (Array.isArray(dbLogs)) {
      auditLogsCache = { logs: dbLogs, loadedAt: Date.now() };
      writeJsonFile(AUDIT_LOGS_FILE, { logs: dbLogs, updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
      return dbLogs;
    }
  }
  const localObj = readJsonFile(AUDIT_LOGS_FILE, { logs: [] });
  const localLogs = sanitizeAuditLogs(localObj?.logs);
  auditLogsCache = { logs: localLogs, loadedAt: Date.now() };
  return localLogs;
}
async function persistAuditLogs(logs, alreadySanitized = false) {
  const clean = (alreadySanitized ? logs : sanitizeAuditLogs(logs)).slice(0, 1200);
  auditLogsCache = { logs: clean, loadedAt: Date.now() };
  writeJsonFile(AUDIT_LOGS_FILE, { logs: clean, updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
  if (getSupabaseConfig().configured) {
    await saveAuditLogsToSupabase(clean, void 0, true);
  }
  return clean;
}
function readStaffArchiveMap() {
  return readJsonFile(STAFF_ARCHIVE_FILE, {});
}
function writeStaffArchiveMap(map) {
  writeJsonFile(STAFF_ARCHIVE_FILE, map);
}
async function getOptionalAuthUser(req) {
  const token = extractBearerToken(req);
  if (!token) return null;
  const secret = await resolveSessionSecret();
  return verifyToken(token, secret);
}
async function rejectIfSiteLocked(req, res, existingUser) {
  const ctrl = await resolveSiteBillingControl();
  if (!ctrl.finalLock) return false;
  const u = existingUser !== void 0 ? existingUser : await getOptionalAuthUser(req);
  if (u && u.role === "developer") return false;
  res.status(403).json({
    ok: false,
    error: "SITE_LOCKED",
    message: "\u09AE\u09BE\u09B8\u09BF\u0995 \u09AE\u09C7\u0987\u09A8\u099F\u09C7\u0987\u09A8\u09C7\u09B8 \u09AC\u09BF\u09B2 \u09AA\u09B0\u09BF\u09B6\u09CB\u09A7 \u0995\u09B0\u09C1\u09A8 \u2014 \u09AC\u09B0\u09CD\u09A4\u09AE\u09BE\u09A8\u09C7 \u0993\u09AF\u09BC\u09C7\u09AC\u09B8\u09BE\u0987\u099F\u09C7 \u09A8\u09A4\u09C1\u09A8 \u09A4\u09A5\u09CD\u09AF \u0987\u09A8\u09AA\u09C1\u099F \u0993 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8 \u09B8\u09BE\u09AE\u09AF\u09BC\u09BF\u0995\u09AD\u09BE\u09AC\u09C7 \u09AC\u09A8\u09CD\u09A7 \u09B0\u09AF\u09BC\u09C7\u099B\u09C7\u0964"
  });
  return true;
}
async function requireAuth(req, res, next) {
  const token = extractBearerToken(req);
  const secret = await resolveSessionSecret();
  const payload = verifyToken(token, secret);
  if (!payload) {
    return res.status(401).json({
      error: "UNAUTHORIZED",
      message: "\u0985\u09A8\u09C1\u0997\u09CD\u09B0\u09B9 \u0995\u09B0\u09C7 \u09AA\u09C1\u09A8\u09B0\u09BE\u09AF\u09BC \u09B2\u0997\u0987\u09A8 \u0995\u09B0\u09C1\u09A8\u0964"
    });
  }
  req.authUser = payload;
  next();
}
function getAuthTenantId(u) {
  const clean = normalizeTenantId(u?.tenantId);
  return clean || DEFAULT_TENANT_ID;
}
function getRequestTenantId(req) {
  const bodyObj = req.body && typeof req.body === "object" ? req.body : {};
  const raw = req.query?.tenant ?? req.query?.school ?? req.query?.inst ?? req.headers["x-tenant-id"] ?? bodyObj.tenantId ?? bodyObj.institutionId ?? "";
  return normalizeTenantId(raw);
}
function isPlatformOwnerUser(u) {
  return Boolean(u && (u.role === "developer" || u.isPlatformOwner === true));
}
function isDefaultMasterOrPlatform(u) {
  return isPlatformOwnerUser(u) || isMasterAdminUser(u) && isDefaultTenant(getAuthTenantId(u));
}
function requirePlatformOwner(req, res, next) {
  if (!isPlatformOwnerUser(req.authUser)) {
    return res.status(403).json({
      ok: false,
      error: "PLATFORM_OWNER_ONLY",
      message: "\u098F\u0987 \u09B8\u09C1\u09AC\u09BF\u09A7\u09BE\u099F\u09BF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u0993\u09AF\u09BC\u09C7\u09AC\u09B8\u09BE\u0987\u099F\u09C7\u09B0 \u09AE\u09BE\u09B2\u09BF\u0995\u09C7\u09B0 (\u09AA\u09CD\u09B2\u09CD\u09AF\u09BE\u099F\u09AB\u09B0\u09CD\u09AE \u0993\u09A8\u09BE\u09B0) \u099C\u09A8\u09CD\u09AF \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09BF\u09A4\u0964"
    });
  }
  next();
}
async function resolveTenantName(tenantId) {
  if (isDefaultTenant(tenantId)) return "\u09AA\u09CD\u09B0\u09A7\u09BE\u09A8 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8";
  const entry = await findTenantEntry(tenantId);
  return entry?.name || tenantId;
}
async function resolveStaffAccountsForTenant(tenantId) {
  if (isDefaultTenant(tenantId)) return resolveStaffAccounts();
  return loadTenantStaffAccounts(tenantId);
}
async function persistStaffAccountsForTenant(tenantId, list) {
  if (isDefaultTenant(tenantId)) return persistStaffAccounts(list);
  const name = await resolveTenantName(tenantId);
  return saveTenantStaffAccounts(tenantId, name, list);
}
async function resolveStudentAuthMapForTenant(tenantId) {
  if (isDefaultTenant(tenantId)) return resolveStudentAuthMap();
  return loadTenantStudentAuthMap(tenantId);
}
async function persistStudentAuthMapForTenant(tenantId, map) {
  if (isDefaultTenant(tenantId)) {
    await persistStudentAuthMap(map);
    return;
  }
  const name = await resolveTenantName(tenantId);
  await saveTenantStudentAuthMap(tenantId, name, map);
}
async function resolveAuditLogsForTenant(tenantId, forceRemote = false) {
  if (isDefaultTenant(tenantId)) return resolveAuditLogs(forceRemote);
  return loadTenantAuditLogs(tenantId, forceRemote);
}
async function persistAuditLogsForTenant(tenantId, logs, alreadySanitized = false) {
  if (isDefaultTenant(tenantId)) return persistAuditLogs(logs, alreadySanitized);
  const name = await resolveTenantName(tenantId);
  const clean = (alreadySanitized ? logs : sanitizeAuditLogs(logs)).slice(0, 1200);
  await saveTenantAuditLogs(tenantId, name, clean);
  return clean;
}
function createApiApp() {
  const app2 = express();
  const smallJsonParser = express.json({ limit: "256kb" });
  app2.use((req, res, next) => {
    const reqWithFlag = req;
    if (req.body && typeof req.body === "object" && Object.keys(req.body).length > 0) {
      reqWithFlag._body = true;
    }
    if (req.path === "/api/school/sync" || req.path === "/api/media/upload" || req.path === "/api/school/scan-birth-certificate" || req.path === "/api/school/admissions" || req.path === "/api/student/payments" || req.path.startsWith("/api/school/admin-payments") || req.path === "/api/developer/profile" || req.path === "/api/school/favicon" || req.path === "/api/school/header-logo" || req.path.startsWith("/api/school/staff-accounts")) {
      return next();
    }
    return smallJsonParser(req, res, next);
  });
  app2.get("/api/health", (_req, res) => {
    res.json({ ok: true, ts: Date.now() });
  });
  app2.get("/api/auth/status", async (req, res) => {
    const envPw = getEnvMasterPassword();
    const resolvedMaster = await resolveClaimedMaster();
    const activeMasterEmail = resolvedMaster?.email || MASTER_ADMIN_EMAIL;
    const masterConfigured = Boolean(envPw || resolvedMaster);
    const needsMasterSetup = !masterConfigured;
    const token = extractBearerToken(req);
    const secret = await resolveSessionSecret();
    const user = token ? verifyToken(token, secret) : null;
    res.json({
      masterAdminEmail: activeMasterEmail,
      masterConfigured,
      needsMasterSetup,
      authenticated: Boolean(user),
      user: user ? {
        id: user.id,
        role: user.role,
        year: user.year,
        name: user.name,
        designation: user.designation,
        phone: user.phone,
        photoUrl: user.photoUrl,
        admissionId: user.admissionId,
        linkedStudentId: user.linkedStudentId,
        cls: user.cls,
        section: user.section,
        isSuper: user.isSuper,
        isMasterAdmin: user.isMasterAdmin,
        allowedModules: user.allowedModules,
        ...user.modulePermissions ? { modulePermissions: user.modulePermissions } : {},
        via: user.via
      } : null
    });
  });
  app2.post("/api/auth/setup-master", async (req, res) => {
    const envPw = getEnvMasterPassword();
    const existingMaster = envPw ? null : await resolveClaimedMaster();
    if (envPw || existingMaster) {
      return res.status(409).json({
        error: "ALREADY_CONFIGURED",
        message: "\u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0987\u09A4\u09BF\u09AE\u09A7\u09CD\u09AF\u09C7\u0987 \u09B8\u09C7\u099F \u0995\u09B0\u09BE \u0986\u099B\u09C7\u0964"
      });
    }
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!email || !isValidEmailFormat(email)) {
      return res.status(400).json({
        error: "INVALID_MASTER_ID",
        message: `\u09B8\u09A0\u09BF\u0995 \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u0987\u09AE\u09C7\u0987\u09B2 \u09A6\u09BF\u09A8 (\u09A1\u09BF\u09AB\u09B2\u09CD\u099F: ${MASTER_ADMIN_EMAIL})\u0964`
      });
    }
    if (email !== MASTER_ADMIN_EMAIL) {
      return res.status(400).json({
        error: "INVALID_MASTER_ID",
        message: `\u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u0986\u0987\u09A1\u09BF \u0985\u09AC\u09B6\u09CD\u09AF\u0987 ${MASTER_ADMIN_EMAIL} \u09B9\u09A4\u09C7 \u09B9\u09AC\u09C7\u0964`
      });
    }
    if (password.length < 6) {
      return res.status(400).json({
        error: "WEAK_PASSWORD",
        message: "\u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0995\u09AE\u09AA\u0995\u09CD\u09B7\u09C7 \u09EC \u0985\u0995\u09CD\u09B7\u09B0\u09C7\u09B0 \u09B9\u09A4\u09C7 \u09B9\u09AC\u09C7\u0964"
      });
    }
    const { salt, hash } = hashPassword(password);
    const nextMaster = { email: MASTER_ADMIN_EMAIL, salt, hash };
    claimedMaster = nextMaster;
    let savedLocal = false;
    const secret = await resolveSessionSecret();
    try {
      writeAuthStore({
        email: MASTER_ADMIN_EMAIL,
        salt,
        hash,
        sessionSecret: secret,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      savedLocal = true;
    } catch {
    }
    const savedDb = await saveMasterAuthToSupabase(nextMaster);
    if (!savedLocal && !savedDb) {
      claimedMaster = null;
      return res.status(500).json({
        error: "PERSISTENCE_ERROR",
        message: "\u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF\u0964 Supabase \u0993 Environment Variables \u09AF\u09BE\u099A\u09BE\u0987 \u0995\u09B0\u09C1\u09A8\u0964"
      });
    }
    await updateCredentialVault({ masterEncPassword: encryptStudentPassword(password, secret) });
    const user = {
      id: MASTER_ADMIN_EMAIL,
      role: "master",
      isSuper: true,
      isMasterAdmin: true,
      allowedModules: ALL_MODULES,
      via: "master"
    };
    const token = signToken(user, secret);
    return res.json({ token, user });
  });
  async function verifyMasterCredential(candidateRaw) {
    const cand = String(candidateRaw || "");
    if (!cand) return false;
    const envPw = getEnvMasterPassword();
    if (envPw) return verifyConstantTimeString(cand, envPw);
    const resolvedMaster = await resolveClaimedMaster();
    if (!resolvedMaster) return false;
    return verifyScryptPassword(cand, resolvedMaster.salt, resolvedMaster.hash);
  }
  app2.post("/api/auth/setup-developer", async (req, res) => {
    const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown").split(",")[0].trim() || "unknown";
    const now = Date.now();
    const recent = (recoverAttempts.get(ip) || []).filter((ts) => now - ts < RECOVER_WINDOW_MS);
    if (recent.length >= RECOVER_MAX_ATTEMPTS) {
      return res.status(429).json({
        error: "TOO_MANY_ATTEMPTS",
        message: "\u0985\u09A8\u09C7\u0995\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09BE \u09B9\u09DF\u09C7\u099B\u09C7 \u2014 \u09E7\u09EB \u09AE\u09BF\u09A8\u09BF\u099F \u09AA\u09B0 \u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8\u0964"
      });
    }
    recent.push(now);
    recoverAttempts.set(ip, recent);
    if (developerSetupInFlight) {
      return res.status(409).json({
        error: "SETUP_IN_PROGRESS",
        message: "\u0985\u09CD\u09AF\u09BE\u0995\u09BE\u0989\u09A8\u09CD\u099F \u09B8\u09C7\u099F\u0986\u09AA \u099A\u09B2\u099B\u09C7 \u2014 \u0995\u09BF\u099B\u09C1\u0995\u09CD\u09B7\u09A3 \u09AA\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8\u0964"
      });
    }
    developerSetupInFlight = true;
    try {
      const envDevPw = getEnvDeveloperPassword();
      const existingDev = envDevPw ? null : await resolveClaimedDeveloper();
      if (envDevPw || existingDev) {
        return res.status(409).json({
          error: "ALREADY_CONFIGURED",
          message: "\u0985\u09CD\u09AF\u09BE\u0995\u09BE\u0989\u09A8\u09CD\u099F\u099F\u09BF \u0987\u09A4\u09BF\u09AE\u09A7\u09CD\u09AF\u09C7\u0987 \u09B8\u09C7\u099F \u0995\u09B0\u09BE \u0986\u099B\u09C7\u0964"
        });
      }
      const verificationKey = typeof req.body?.verificationKey === "string" ? req.body.verificationKey : "";
      const authorized = verifyServerRecoveryKey(verificationKey) || await verifyMasterCredential(verificationKey);
      if (!authorized) {
        return res.status(403).json({
          error: "INVALID_RECOVERY_KEY",
          message: "\u09B8\u09A0\u09BF\u0995 \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0985\u09A5\u09AC\u09BE Recovery Key / Supabase Key \u09A6\u09BF\u09A8\u0964"
        });
      }
      const envDevEmail = getEnvDeveloperEmail();
      const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      const year = typeof req.body?.year === "string" ? req.body.year.trim() : "\u09E8\u09E6\u09E8\u09EC";
      const activeMasterEmail = await resolveActiveMasterEmail();
      if (!email || !isValidEmailFormat(email) || email === activeMasterEmail) {
        return res.status(400).json({
          error: "INVALID_DEVELOPER_EMAIL",
          message: "\u09B8\u09A0\u09BF\u0995 \u0987\u09AE\u09C7\u0987\u09B2 (User ID) \u09A6\u09BF\u09A8\u0964"
        });
      }
      if (envDevEmail && email !== envDevEmail) {
        return res.status(400).json({
          error: "INVALID_DEVELOPER_EMAIL",
          message: "\u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0\u09C7 \u09A8\u09BF\u09B0\u09CD\u09A7\u09BE\u09B0\u09BF\u09A4 DEVELOPER_EMAIL-\u098F\u09B0 \u09B8\u09BE\u09A5\u09C7 \u0987\u09AE\u09C7\u0987\u09B2 \u09AE\u09C7\u09B2\u09C7\u09A8\u09BF\u0964"
        });
      }
      if (password.length < 6 || password.length > 128) {
        return res.status(400).json({
          error: "WEAK_PASSWORD",
          message: "\u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0995\u09AE\u09AA\u0995\u09CD\u09B7\u09C7 \u09EC \u0985\u0995\u09CD\u09B7\u09B0\u09C7\u09B0 \u09B9\u09A4\u09C7 \u09B9\u09AC\u09C7\u0964"
        });
      }
      const { salt, hash } = await hashPasswordAsync(password);
      const nextDev = { email, salt, hash };
      claimedDeveloper = nextDev;
      let savedLocal = false;
      try {
        writeJsonFile(DEVELOPER_AUTH_FILE, {
          email,
          salt,
          hash,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        });
        savedLocal = true;
      } catch {
      }
      const savedDb = await saveDeveloperAuthToSupabase(nextDev);
      if (!savedLocal && !savedDb) {
        claimedDeveloper = null;
        return res.status(500).json({
          error: "PERSISTENCE_ERROR",
          message: "\u0985\u09CD\u09AF\u09BE\u0995\u09BE\u0989\u09A8\u09CD\u099F \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF\u0964 Supabase \u0993 Environment Variables \u09AF\u09BE\u099A\u09BE\u0987 \u0995\u09B0\u09C1\u09A8\u0964"
        });
      }
      const secret = await resolveSessionSecret();
      await updateCredentialVault({ developerEncPassword: encryptStudentPassword(password, secret) });
      const user = {
        id: email,
        role: "developer",
        year,
        isSuper: true,
        isMasterAdmin: true,
        allowedModules: ALL_MODULES,
        via: "developer"
      };
      const token = signToken(user, secret);
      return res.json({ token, user });
    } finally {
      developerSetupInFlight = false;
    }
  });
  app2.post("/api/auth/login", async (req, res) => {
    const rawRole = typeof req.body?.role === "string" ? req.body.role.trim() : "";
    const rawId = typeof req.body?.id === "string" ? req.body.id.trim() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const year = typeof req.body?.year === "string" ? req.body.year.trim() : "\u09E8\u09E6\u09E8\u09EC";
    const rawTenantInput = typeof req.body?.tenantId === "string" ? req.body.tenantId : typeof req.body?.institutionId === "string" ? req.body.institutionId : "";
    const requestedTenantId = normalizeTenantId(rawTenantInput);
    if (!requestedTenantId) {
      return res.status(400).json({
        error: "INVALID_TENANT_ID",
        message: "\u09B8\u09A0\u09BF\u0995 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8 \u0986\u0987\u09A1\u09BF \u09A6\u09BF\u09A8 (\u099B\u09CB\u099F \u09B9\u09BE\u09A4\u09C7\u09B0 \u0987\u0982\u09B0\u09C7\u099C\u09BF \u0985\u0995\u09CD\u09B7\u09B0, \u09B8\u0982\u0996\u09CD\u09AF\u09BE, - \u09AC\u09BE _)\u0964"
      });
    }
    if (!rawId || !password) {
      return res.status(400).json({
        error: "MISSING_FIELDS",
        message: "\u0987\u0989\u099C\u09BE\u09B0 \u0986\u0987\u09A1\u09BF \u0993 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0989\u09AD\u09AF\u09BC\u0987 \u09A6\u09BF\u09A8\u0964"
      });
    }
    const normalizedId = rawId.toLowerCase();
    const resolvedMasterForLogin = await resolveClaimedMaster();
    const activeMasterEmail = resolvedMasterForLogin?.email || MASTER_ADMIN_EMAIL;
    if (rawRole === "master" || rawRole === "developer") {
      const envDevEmail = getEnvDeveloperEmail();
      const envDevPw = getEnvDeveloperPassword();
      const resolvedDev = envDevPw ? null : await resolveClaimedDeveloper();
      const expectedDevEmail = envDevEmail || resolvedDev?.email || "";
      if (requestedTenantId === DEFAULT_TENANT_ID && normalizedId !== activeMasterEmail && !envDevPw && !resolvedDev && isValidEmailFormat(normalizedId) && (!envDevEmail || normalizedId === envDevEmail)) {
        return res.status(409).json({
          error: "DEVELOPER_SETUP_REQUIRED",
          needsDeveloperSetup: true,
          message: "\u098F\u0987 \u0985\u09CD\u09AF\u09BE\u0995\u09BE\u0989\u09A8\u09CD\u099F\u099F\u09BF \u09AA\u09CD\u09B0\u09A5\u09AE\u09AC\u09BE\u09B0 \u09B8\u0995\u09CD\u09B0\u09BF\u09DF \u0995\u09B0\u09A4\u09C7 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09A8\u09BF\u09B6\u09CD\u099A\u09BF\u09A4 \u0995\u09B0\u09C1\u09A8 \u098F\u09AC\u0982 \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0985\u09A5\u09AC\u09BE Recovery Key \u09A6\u09BF\u09A8\u0964"
        });
      }
      if (normalizedId !== activeMasterEmail && expectedDevEmail && normalizedId === expectedDevEmail) {
        if (!envDevPw && !resolvedDev) {
          return res.status(409).json({
            error: "DEVELOPER_SETUP_REQUIRED",
            message: "\u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u09C7\u099F \u0995\u09B0\u09BE \u09A8\u09C7\u0987 \u2014 Settings \u2192 Secrets-\u098F DEVELOPER_PASSWORD \u09A6\u09BF\u09A8 \u0985\u09A5\u09AC\u09BE '\u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09AD\u09C1\u09B2\u09C7 \u0997\u09C7\u099B\u09C7\u09A8?' \u09A5\u09C7\u0995\u09C7 Recovery Key \u09A6\u09BF\u09DF\u09C7 \u09B8\u09C7\u099F \u0995\u09B0\u09C1\u09A8\u0964"
          });
        }
        const isValidDev = envDevPw ? verifyConstantTimeString(password, envDevPw) : verifyScryptPassword(
          password,
          resolvedDev.salt,
          resolvedDev.hash
        );
        if (!isValidDev) {
          return res.status(401).json({
            error: "INVALID_CREDENTIALS",
            message: "\u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u0986\u0987\u09A1\u09BF \u09AC\u09BE \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u09A0\u09BF\u0995 \u09A8\u09AF\u09BC\u0964"
          });
        }
        let targetTenantId = DEFAULT_TENANT_ID;
        let targetTenantName = "\u09AA\u09CD\u09B0\u09A7\u09BE\u09A8 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8";
        if (requestedTenantId !== DEFAULT_TENANT_ID) {
          const tEntry = await findTenantEntry(requestedTenantId);
          if (tEntry) {
            targetTenantId = tEntry.id;
            targetTenantName = tEntry.name;
          }
        }
        const user = {
          id: expectedDevEmail,
          role: "developer",
          year,
          isSuper: true,
          isMasterAdmin: true,
          isPlatformOwner: true,
          tenantId: targetTenantId,
          tenantName: targetTenantName,
          allowedModules: ALL_MODULES,
          via: "developer"
        };
        const secret = await resolveSessionSecret();
        if (!envDevPw) {
          try {
            const vault = await resolveCredentialVault();
            if (decryptStudentPassword(vault.developerEncPassword, secret) !== password) {
              await updateCredentialVault({
                developerEncPassword: encryptStudentPassword(password, secret)
              });
            }
          } catch {
          }
        }
        const token = signToken(user, secret);
        return res.json({ token, user });
      }
    }
    if (requestedTenantId !== DEFAULT_TENANT_ID) {
      const tenantEntry = await findTenantEntry(requestedTenantId, true);
      if (!tenantEntry) {
        return res.status(404).json({
          error: "TENANT_NOT_FOUND",
          message: "\u098F\u0987 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8 \u0986\u0987\u09A1\u09BF\u099F\u09BF \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964 \u09B8\u09A0\u09BF\u0995 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8 \u0986\u0987\u09A1\u09BF \u09AF\u09BE\u099A\u09BE\u0987 \u0995\u09B0\u09C1\u09A8\u0964"
        });
      }
      if (tenantEntry.status === "suspended") {
        return res.status(403).json({
          error: "TENANT_SUSPENDED",
          message: "\u098F\u0987 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u099F\u09BF\u09B0 \u0985\u09CD\u09AF\u09BE\u0995\u09BE\u0989\u09A8\u09CD\u099F\u099F\u09BF \u09B8\u09BE\u09AE\u09DF\u09BF\u0995\u09AD\u09BE\u09AC\u09C7 \u09B8\u09CD\u09A5\u0997\u09BF\u09A4 \u09B0\u09DF\u09C7\u099B\u09C7\u0964 \u0993\u09DF\u09C7\u09AC\u09B8\u09BE\u0987\u099F\u09C7\u09B0 \u09AE\u09BE\u09B2\u09BF\u0995\u09C7\u09B0 \u09B8\u09BE\u09A5\u09C7 \u09AF\u09CB\u0997\u09BE\u09AF\u09CB\u0997 \u0995\u09B0\u09C1\u09A8\u0964"
        });
      }
      const secret = await resolveSessionSecret();
      if (rawRole === "master") {
        const owner = tenantEntry.owner;
        if (!owner || owner.email.trim().toLowerCase() !== normalizedId || !verifyScryptPassword(password, owner.salt, owner.hash)) {
          return res.status(401).json({
            error: "INVALID_CREDENTIALS",
            message: "\u098F\u0987 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u09C7\u09B0 \u09AE\u09BE\u09B2\u09BF\u0995 \u0986\u0987\u09A1\u09BF \u09AC\u09BE \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u09A0\u09BF\u0995 \u09A8\u09AF\u09BC\u0964"
          });
        }
        const user = {
          id: owner.email,
          name: owner.name || tenantEntry.name,
          role: "master",
          year,
          isSuper: true,
          isMasterAdmin: true,
          isPlatformOwner: false,
          tenantId: tenantEntry.id,
          tenantName: tenantEntry.name,
          allowedModules: ALL_MODULES,
          via: "tenant-owner"
        };
        const token = signToken(user, secret);
        return res.json({ token, user });
      }
      if (rawRole === "admin") {
        const staffList = await loadTenantStaffAccounts(tenantEntry.id, true);
        const matched = staffList.find(
          (acc) => acc && acc.email && acc.email.trim().toLowerCase() === normalizedId
        );
        if (!matched || !matched.salt || !matched.hash || !verifyScryptPassword(password, matched.salt, matched.hash)) {
          return res.status(401).json({
            error: "INVALID_CREDENTIALS",
            message: "\u098F\u0987 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u09C7\u09B0 \u09B6\u09BF\u0995\u09CD\u09B7\u0995/\u0995\u09B0\u09CD\u09AE\u099A\u09BE\u09B0\u09C0 \u0986\u0987\u09A1\u09BF \u09AC\u09BE \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u09A0\u09BF\u0995 \u09A8\u09AF\u09BC\u0964"
          });
        }
        if (matched.active === false) {
          return res.status(403).json({
            error: "ACCOUNT_DISABLED",
            message: "\u098F\u0987 \u0986\u0987\u09A1\u09BF\u099F\u09BF \u09AC\u09B0\u09CD\u09A4\u09AE\u09BE\u09A8\u09C7 \u09A8\u09BF\u09B7\u09CD\u0995\u09CD\u09B0\u09BF\u09AF\u09BC \u0995\u09B0\u09BE \u09B9\u09AF\u09BC\u09C7\u099B\u09C7\u0964"
          });
        }
        const modulePermissions = sanitizeModulePermissions(matched.modulePermissions);
        const dashboardWidgets = sanitizeDashboardWidgets(matched.dashboardWidgets);
        const user = {
          id: matched.email,
          role: "admin",
          year,
          name: matched.name,
          designation: matched.designation,
          phone: matched.phone,
          photoUrl: matched.photoUrl || "",
          isSuper: false,
          isMasterAdmin: false,
          isPlatformOwner: false,
          tenantId: tenantEntry.id,
          tenantName: tenantEntry.name,
          allowedModules: Object.keys(modulePermissions),
          modulePermissions,
          ...dashboardWidgets !== void 0 ? { dashboardWidgets } : {},
          via: "staff"
        };
        const token = signToken(user, secret);
        return res.json({ token, user });
      }
      if (rawRole === "student") {
        const studentUid = rawId.trim().toUpperCase();
        const authMap = await loadTenantStudentAuthMap(tenantEntry.id, true);
        const cred = authMap[studentUid];
        if (!cred || !verifyScryptPassword(password, cred.salt, cred.hash)) {
          return res.status(401).json({
            error: "INVALID_CREDENTIALS",
            message: "\u098F\u0987 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u09C7\u09B0 \u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u0987\u0989\u099C\u09BE\u09B0 \u0986\u0987\u09A1\u09BF \u09AC\u09BE \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u09A0\u09BF\u0995 \u09A8\u09AF\u09BC\u0964"
          });
        }
        const user = {
          id: cred.userId,
          role: "student",
          year: String(cred.year || year || "2026"),
          name: cred.name || cred.userId,
          admissionId: String(cred.admissionId || ""),
          linkedStudentId: String(cred.linkedStudentId || ""),
          cls: String(cred.cls || ""),
          section: String(cred.section || "\u0995"),
          isSuper: false,
          isMasterAdmin: false,
          isPlatformOwner: false,
          tenantId: tenantEntry.id,
          tenantName: tenantEntry.name,
          allowedModules: STUDENT_MODULES,
          via: "student"
        };
        const token = signToken(user, secret);
        return res.json({ token, user });
      }
      return res.status(400).json({
        error: "INVALID_ROLE",
        message: "\u0985\u09AC\u09C8\u09A7 \u09AD\u09C2\u09AE\u09BF\u0995\u09BE \u09A8\u09BF\u09B0\u09CD\u09AC\u09BE\u099A\u09A8 \u0995\u09B0\u09BE \u09B9\u09AF\u09BC\u09C7\u099B\u09C7\u0964"
      });
    }
    const isMasterAttempt = rawRole === "master" || normalizedId === activeMasterEmail;
    if (isMasterAttempt) {
      if (normalizedId !== activeMasterEmail) {
        return res.status(401).json({
          error: "INVALID_CREDENTIALS",
          message: "\u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u0986\u0987\u09A1\u09BF \u09AC\u09BE \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u09A0\u09BF\u0995 \u09A8\u09AF\u09BC\u0964"
        });
      }
      const envPw = getEnvMasterPassword();
      const resolvedMaster = resolvedMasterForLogin;
      if (!envPw && !resolvedMaster) {
        return res.status(409).json({
          error: "MASTER_SETUP_REQUIRED",
          needsMasterSetup: true,
          message: "\u09AA\u09CD\u09B0\u09A5\u09AE\u09C7 \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u09C7\u099F\u0986\u09AA \u0995\u09B0\u09C1\u09A8\u0964"
        });
      }
      const isValid = envPw ? verifyConstantTimeString(password, envPw) : verifyScryptPassword(
        password,
        resolvedMaster.salt,
        resolvedMaster.hash
      );
      if (!isValid) {
        return res.status(401).json({
          error: "INVALID_CREDENTIALS",
          message: "\u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u0986\u0987\u09A1\u09BF \u09AC\u09BE \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u09A0\u09BF\u0995 \u09A8\u09AF\u09BC\u0964"
        });
      }
      const user = {
        id: activeMasterEmail,
        role: "master",
        year,
        isSuper: true,
        isMasterAdmin: true,
        allowedModules: ALL_MODULES,
        via: "master"
      };
      const secret = await resolveSessionSecret();
      if (!envPw) {
        try {
          const vault = await resolveCredentialVault();
          if (decryptStudentPassword(vault.masterEncPassword, secret) !== password) {
            await updateCredentialVault({
              masterEncPassword: encryptStudentPassword(password, secret)
            });
          }
        } catch {
        }
      }
      const token = signToken(user, secret);
      return res.json({ token, user });
    }
    if (rawRole === "admin") {
      const staffAccounts = await resolveStaffAccounts();
      const matched = staffAccounts.find(
        (acc) => acc && acc.email && acc.email.trim().toLowerCase() === normalizedId
      );
      if (!matched || !matched.salt || !matched.hash || !verifyScryptPassword(password, matched.salt, matched.hash)) {
        return res.status(401).json({
          error: "INVALID_CREDENTIALS",
          message: "\u09B6\u09BF\u0995\u09CD\u09B7\u0995/\u0995\u09B0\u09CD\u09AE\u099A\u09BE\u09B0\u09C0 \u0987\u09AE\u09C7\u0987\u09B2 (\u0987\u0989\u099C\u09BE\u09B0 \u0986\u0987\u09A1\u09BF) \u09AC\u09BE \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u09A0\u09BF\u0995 \u09A8\u09AF\u09BC\u0964"
        });
      }
      if (matched.active === false) {
        return res.status(403).json({
          error: "ACCOUNT_DISABLED",
          message: "\u098F\u0987 \u09B6\u09BF\u0995\u09CD\u09B7\u0995/\u0995\u09B0\u09CD\u09AE\u099A\u09BE\u09B0\u09C0 \u0986\u0987\u09A1\u09BF\u099F\u09BF \u09AC\u09B0\u09CD\u09A4\u09AE\u09BE\u09A8\u09C7 \u09A8\u09BF\u09B7\u09CD\u0995\u09CD\u09B0\u09BF\u09AF\u09BC \u0995\u09B0\u09BE \u09B9\u09AF\u09BC\u09C7\u099B\u09C7\u0964 \u0985\u09A8\u09C1\u0997\u09CD\u09B0\u09B9 \u0995\u09B0\u09C7 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8\u09C7\u09B0 \u09B8\u09BE\u09A5\u09C7 \u09AF\u09CB\u0997\u09BE\u09AF\u09CB\u0997 \u0995\u09B0\u09C1\u09A8\u0964"
        });
      }
      const secret = await resolveSessionSecret();
      try {
        if (decryptStudentPassword(matched.encPassword, secret) !== password) {
          const nextStaff = staffAccounts.map(
            (acc) => acc.id === matched.id ? { ...acc, encPassword: encryptStudentPassword(password, secret) } : acc
          );
          await persistStaffAccounts(nextStaff);
        }
      } catch {
      }
      const modulePermissions = sanitizeModulePermissions(matched.modulePermissions);
      const dashboardWidgets = sanitizeDashboardWidgets(matched.dashboardWidgets);
      const user = {
        id: matched.email,
        role: "admin",
        year,
        name: matched.name,
        designation: matched.designation,
        phone: matched.phone,
        photoUrl: matched.photoUrl || "",
        isSuper: false,
        isMasterAdmin: false,
        allowedModules: Object.keys(modulePermissions),
        modulePermissions,
        ...dashboardWidgets !== void 0 ? { dashboardWidgets } : {},
        via: "staff"
      };
      const token = signToken(user, secret);
      return res.json({ token, user });
    }
    if (rawRole === "student") {
      const studentUid = rawId.trim().toUpperCase();
      let authMap = await resolveStudentAuthMap();
      if (!authMap[studentUid]) {
        await ensureSeededStudentAuthEntriesOnce();
        authMap = await resolveStudentAuthMap();
        if (!authMap[studentUid] && getSupabaseConfig().configured) {
          const snap = await loadFullSnapshot(true);
          if (snap.ok && snap.data) {
            const d = snap.data;
            await ensureSeededStudentAuthEntriesOnce({
              admissions: d.admissions,
              students: d.students,
              yearState: d.yearState
            });
            authMap = await resolveStudentAuthMap();
          }
        }
      }
      const cred = authMap[studentUid];
      if (!cred || !verifyScryptPassword(password, cred.salt, cred.hash)) {
        return res.status(401).json({
          error: "INVALID_CREDENTIALS",
          message: "\u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u0987\u0989\u099C\u09BE\u09B0 \u0986\u0987\u09A1\u09BF \u09AC\u09BE \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u09A0\u09BF\u0995 \u09A8\u09AF\u09BC\u0964"
        });
      }
      let admRecord = null;
      if (getSupabaseConfig().configured && cred.admissionId) {
        admRecord = await loadAdmissionByIdFromSupabase(cred.admissionId);
      }
      if (!admRecord) {
        const localStore = readLocalSchoolStore();
        admRecord = localStore.admissions.find(
          (x) => cred.admissionId && String(x.id || "") === cred.admissionId || String(x.studentUserId || "").trim().toUpperCase() === studentUid
        ) || null;
      }
      if (!admRecord) {
        if (cred.directActive) {
          const user2 = {
            id: cred.userId,
            role: "student",
            year: String(cred.year || year || "2026"),
            name: cred.name || cred.userId,
            admissionId: String(cred.admissionId || ""),
            linkedStudentId: String(cred.linkedStudentId || ""),
            cls: String(cred.cls || ""),
            section: String(cred.section || "\u0995"),
            isSuper: false,
            isMasterAdmin: false,
            allowedModules: STUDENT_MODULES,
            via: "student"
          };
          const secret2 = await resolveSessionSecret();
          const token2 = signToken(user2, secret2);
          return res.json({ token: token2, user: user2 });
        }
        return res.status(403).json({
          error: "ADMISSION_NOT_FOUND",
          message: "\u098F\u0987 \u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u0986\u0987\u09A1\u09BF\u09B0 \u0995\u09CB\u09A8\u09CB \u09AD\u09B0\u09CD\u09A4\u09BF \u0986\u09AC\u09C7\u09A6\u09A8 \u0996\u09C1\u0981\u099C\u09C7 \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF \u09AC\u09BE \u09A4\u09BE \u098F\u0996\u09A8\u09CB \u09B8\u09BF\u0999\u09CD\u0995 \u09B9\u09AF\u09BC\u09A8\u09BF\u0964"
        });
      }
      const admStatus = String(admRecord.status || "pending");
      if (admStatus === "pending") {
        return res.status(403).json({
          error: "ADMISSION_PENDING",
          message: "\u0986\u09AA\u09A8\u09BE\u09B0 \u09AD\u09B0\u09CD\u09A4\u09BF \u0986\u09AC\u09C7\u09A6\u09A8\u099F\u09BF \u098F\u0996\u09A8\u09CB \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u0985\u09A8\u09C1\u09AE\u09CB\u09A6\u09A8\u09C7\u09B0 \u0985\u09AA\u09C7\u0995\u09CD\u09B7\u09BE\u09AF\u09BC \u0986\u099B\u09C7\u0964 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u0985\u09CD\u09AF\u09BE\u09AA\u09CD\u09B0\u09C1\u09AD \u0995\u09B0\u09BE\u09B0 \u09AA\u09B0 \u09B2\u0997\u0987\u09A8 \u0995\u09B0\u09A4\u09C7 \u09AA\u09BE\u09B0\u09AC\u09C7\u09A8\u0964"
        });
      }
      if (admStatus !== "approved") {
        return res.status(403).json({
          error: "ADMISSION_NOT_APPROVED",
          message: "\u0986\u09AA\u09A8\u09BE\u09B0 \u09AD\u09B0\u09CD\u09A4\u09BF \u0986\u09AC\u09C7\u09A6\u09A8\u099F\u09BF \u0985\u09A8\u09C1\u09AE\u09CB\u09A6\u09BF\u09A4 \u09B9\u09AF\u09BC\u09A8\u09BF\u0964 \u0985\u09A8\u09C1\u0997\u09CD\u09B0\u09B9 \u0995\u09B0\u09C7 \u09B8\u09CD\u0995\u09C1\u09B2 \u0985\u09AB\u09BF\u09B8\u09C7 \u09AF\u09CB\u0997\u09BE\u09AF\u09CB\u0997 \u0995\u09B0\u09C1\u09A8\u0964"
        });
      }
      const admYear = String(admRecord.year || cred.year || year || "2026");
      const user = {
        id: cred.userId,
        role: "student",
        year: admYear,
        admissionId: String(admRecord.id || cred.admissionId || ""),
        linkedStudentId: String(admRecord.linkedStudentId || cred.linkedStudentId || ""),
        cls: String(admRecord.cls || cred.cls || ""),
        section: String(admRecord.section || cred.section || "\u0995"),
        isSuper: false,
        isMasterAdmin: false,
        allowedModules: STUDENT_MODULES,
        via: "student"
      };
      const secret = await resolveSessionSecret();
      const token = signToken(user, secret);
      return res.json({ token, user });
    }
    return res.status(400).json({
      error: "INVALID_ROLE",
      message: "\u0985\u09AC\u09C8\u09A7 \u09AD\u09C2\u09AE\u09BF\u0995\u09BE \u09A8\u09BF\u09B0\u09CD\u09AC\u09BE\u099A\u09A8 \u0995\u09B0\u09BE \u09B9\u09AF\u09BC\u09C7\u099B\u09C7\u0964"
    });
  });
  app2.get("/api/auth/me", requireAuth, (req, res) => {
    const u = req.authUser;
    res.json({
      user: {
        id: u.id,
        role: u.role,
        year: u.year,
        name: u.name,
        designation: u.designation,
        phone: u.phone,
        photoUrl: u.photoUrl,
        admissionId: u.admissionId,
        linkedStudentId: u.linkedStudentId,
        cls: u.cls,
        section: u.section,
        isSuper: u.isSuper,
        isMasterAdmin: u.isMasterAdmin,
        isPlatformOwner: isPlatformOwnerUser(u),
        tenantId: getAuthTenantId(u),
        tenantName: u.tenantName || (isDefaultTenant(u.tenantId) ? "\u09AA\u09CD\u09B0\u09A7\u09BE\u09A8 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8" : u.tenantId || ""),
        allowedModules: u.allowedModules,
        ...u.modulePermissions ? { modulePermissions: u.modulePermissions } : {},
        via: u.via
      }
    });
  });
  app2.post("/api/auth/logout", async (req, res) => {
    const token = extractBearerToken(req);
    const secret = await resolveSessionSecret();
    const payload = token ? verifyToken(token, secret) : null;
    if (payload?.jti) {
      revokedTokens.add(payload.jti);
    }
    res.json({ ok: true });
  });
  const recoverAttempts = /* @__PURE__ */ new Map();
  const RECOVER_WINDOW_MS = 15 * 60 * 1e3;
  const RECOVER_MAX_ATTEMPTS = 10;
  function normalizePhoneDigits(raw) {
    const bnMap = {
      "\u09E6": "0",
      "\u09E7": "1",
      "\u09E8": "2",
      "\u09E9": "3",
      "\u09EA": "4",
      "\u09EB": "5",
      "\u09EC": "6",
      "\u09ED": "7",
      "\u09EE": "8",
      "\u09EF": "9"
    };
    const ascii = String(raw || "").replace(/[০-৯]/g, (c) => bnMap[c] ?? c);
    return ascii.replace(/\D/g, "");
  }
  function phonesMatch(aRaw, bRaw) {
    const a = normalizePhoneDigits(aRaw);
    const b = normalizePhoneDigits(bRaw);
    if (a.length < 6 || b.length < 6) return false;
    if (a === b) return true;
    const ta = a.length >= 10 ? a.slice(-10) : a;
    const tb = b.length >= 10 ? b.slice(-10) : b;
    return ta === tb;
  }
  function verifyServerRecoveryKey(candidateRaw) {
    const cand = String(candidateRaw || "").trim();
    if (!cand || cand.length < 6) return false;
    const highPriv = [
      process.env.MASTER_RECOVERY_KEY,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    ].map((k) => String(k || "").trim()).filter((k) => k.length >= 6);
    const validKeys = highPriv.length > 0 ? highPriv : [process.env.SUPABASE_PUBLISHABLE_KEY].map((k) => String(k || "").trim()).filter((k) => k.length >= 6);
    for (const expected of validKeys) {
      if (verifyConstantTimeString(cand, expected)) return true;
    }
    return false;
  }
  app2.post("/api/auth/recover-password", async (req, res) => {
    const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown").split(",")[0].trim() || "unknown";
    const now = Date.now();
    const recent = (recoverAttempts.get(ip) || []).filter((ts) => now - ts < RECOVER_WINDOW_MS);
    if (recent.length >= RECOVER_MAX_ATTEMPTS) {
      return res.status(429).json({
        ok: false,
        error: "TOO_MANY_ATTEMPTS",
        message: "\u0985\u09A8\u09C7\u0995\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09BE \u09B9\u09DF\u09C7\u099B\u09C7 \u2014 \u09E7\u09EB \u09AE\u09BF\u09A8\u09BF\u099F \u09AA\u09B0 \u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8\u0964"
      });
    }
    recent.push(now);
    recoverAttempts.set(ip, recent);
    const b = req.body || {};
    const role = typeof b.role === "string" ? b.role.trim() : "";
    const rawId = typeof b.id === "string" ? b.id.trim() : "";
    const newPassword = typeof b.newPassword === "string" ? b.newPassword : "";
    const verificationKey = typeof b.verificationKey === "string" ? b.verificationKey.trim() : "";
    const phone = typeof b.phone === "string" ? b.phone.trim() : "";
    const dobOrBirthReg = typeof b.dobOrBirthReg === "string" ? b.dobOrBirthReg.trim() : "";
    if (!rawId || !newPassword) {
      return res.status(400).json({
        ok: false,
        error: "MISSING_FIELDS",
        message: "\u0987\u0989\u099C\u09BE\u09B0 \u0986\u0987\u09A1\u09BF \u0993 \u09A8\u09A4\u09C1\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09A6\u09BF\u09A8\u0964"
      });
    }
    const sessionSecret = await resolveSessionSecret();
    if (role === "master" || role === "developer") {
      const normalizedEmail = rawId.toLowerCase();
      const activeMasterEmail = await resolveActiveMasterEmail();
      if (role === "master" && normalizedEmail === activeMasterEmail) {
        if (getEnvMasterPassword()) {
          return res.status(409).json({
            ok: false,
            error: "ENV_PASSWORD_MANAGED",
            message: "\u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0 Environment (MASTER_ADMIN_PASSWORD) \u09A5\u09C7\u0995\u09C7 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09A8\u09BF\u09B0\u09CD\u09A7\u09BE\u09B0\u09BF\u09A4 \u0986\u099B\u09C7; \u09B8\u09C7\u0996\u09BE\u09A8 \u09A5\u09C7\u0995\u09C7 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8 \u0995\u09B0\u09C1\u09A8\u0964"
          });
        }
        if (!verifyServerRecoveryKey(verificationKey)) {
          return res.status(403).json({
            ok: false,
            error: "INVALID_RECOVERY_KEY",
            message: "\u09B0\u09BF\u0995\u09AD\u09BE\u09B0\u09BF \u0995\u09C0 / Supabase API Key \u09B8\u09A0\u09BF\u0995 \u09A8\u09DF\u0964"
          });
        }
        if (newPassword.length < 6 || newPassword.length > 128) {
          return res.status(400).json({
            ok: false,
            error: "WEAK_PASSWORD",
            message: "\u09A8\u09A4\u09C1\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0995\u09AE\u09AA\u0995\u09CD\u09B7\u09C7 \u09EC \u0985\u0995\u09CD\u09B7\u09B0\u09C7\u09B0 \u09B9\u09A4\u09C7 \u09B9\u09AC\u09C7\u0964"
          });
        }
        const { salt: salt2, hash: hash2 } = await hashPasswordAsync(newPassword);
        const nextMaster = { email: activeMasterEmail, salt: salt2, hash: hash2 };
        claimedMaster = nextMaster;
        let savedLocal2 = false;
        try {
          writeAuthStore({
            email: activeMasterEmail,
            salt: salt2,
            hash: hash2,
            sessionSecret,
            updatedAt: (/* @__PURE__ */ new Date()).toISOString()
          });
          savedLocal2 = true;
        } catch {
        }
        const savedDb2 = await saveMasterAuthToSupabase(nextMaster);
        if (!savedLocal2 && !savedDb2) {
          return res.status(500).json({
            ok: false,
            error: "PERSISTENCE_ERROR",
            message: "\u09A8\u09A4\u09C1\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF\u0964"
          });
        }
        await updateCredentialVault({ masterEncPassword: encryptStudentPassword(newPassword, sessionSecret) });
        return res.json({
          ok: true,
          message: "\u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u09AB\u09B2\u09AD\u09BE\u09AC\u09C7 \u09B0\u09BF\u09B8\u09C7\u099F \u09B9\u09DF\u09C7\u099B\u09C7\u0964 \u098F\u0996\u09A8 \u09B2\u0997\u0987\u09A8 \u0995\u09B0\u09C1\u09A8\u0964"
        });
      }
      const authorized = verifyServerRecoveryKey(verificationKey) || await verifyMasterCredential(verificationKey);
      if (!authorized) {
        return res.status(403).json({
          ok: false,
          error: "INVALID_RECOVERY_KEY",
          message: "\u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0985\u09A5\u09AC\u09BE Recovery Key / Supabase Key \u09B8\u09A0\u09BF\u0995 \u09A8\u09DF\u0964"
        });
      }
      if (getEnvDeveloperPassword()) {
        return res.status(409).json({
          ok: false,
          error: "ENV_PASSWORD_MANAGED",
          message: "\u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0 Environment (DEVELOPER_PASSWORD) \u09A5\u09C7\u0995\u09C7 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09A8\u09BF\u09B0\u09CD\u09A7\u09BE\u09B0\u09BF\u09A4 \u0986\u099B\u09C7; \u09B8\u09C7\u0996\u09BE\u09A8 \u09A5\u09C7\u0995\u09C7 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8 \u0995\u09B0\u09C1\u09A8\u0964"
        });
      }
      const existingDev = await resolveClaimedDeveloper();
      const envDevEmail = getEnvDeveloperEmail();
      const expectedEmail = envDevEmail || existingDev?.email || "";
      if (expectedEmail && normalizedEmail !== expectedEmail) {
        return res.status(400).json({
          ok: false,
          error: "INVALID_MASTER_ID",
          message: "\u0987\u0989\u099C\u09BE\u09B0 \u0986\u0987\u09A1\u09BF \u09B8\u09A0\u09BF\u0995 \u09A8\u09AF\u09BC\u0964"
        });
      }
      if (!isValidEmailFormat(normalizedEmail) || normalizedEmail === activeMasterEmail) {
        return res.status(400).json({
          ok: false,
          error: "INVALID_MASTER_ID",
          message: "\u09B8\u09A0\u09BF\u0995 \u0987\u09AE\u09C7\u0987\u09B2 (User ID) \u09A6\u09BF\u09A8\u0964"
        });
      }
      if (newPassword.length < 6 || newPassword.length > 128) {
        return res.status(400).json({
          ok: false,
          error: "WEAK_PASSWORD",
          message: "\u09A8\u09A4\u09C1\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0995\u09AE\u09AA\u0995\u09CD\u09B7\u09C7 \u09EC \u0985\u0995\u09CD\u09B7\u09B0\u09C7\u09B0 \u09B9\u09A4\u09C7 \u09B9\u09AC\u09C7\u0964"
        });
      }
      const { salt, hash } = await hashPasswordAsync(newPassword);
      const nextDev = { email: normalizedEmail, salt, hash };
      claimedDeveloper = nextDev;
      let savedLocal = false;
      try {
        writeJsonFile(DEVELOPER_AUTH_FILE, {
          email: normalizedEmail,
          salt,
          hash,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        });
        savedLocal = true;
      } catch {
      }
      const savedDb = await saveDeveloperAuthToSupabase(nextDev);
      if (!savedLocal && !savedDb) {
        return res.status(500).json({
          ok: false,
          error: "PERSISTENCE_ERROR",
          message: "\u09A8\u09A4\u09C1\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF\u0964"
        });
      }
      await updateCredentialVault({ developerEncPassword: encryptStudentPassword(newPassword, sessionSecret) });
      return res.json({
        ok: true,
        message: "\u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u09AB\u09B2\u09AD\u09BE\u09AC\u09C7 \u09B8\u09C7\u099F/\u09B0\u09BF\u09B8\u09C7\u099F \u09B9\u09AF\u09BC\u09C7\u099B\u09C7\u0964 \u098F\u0996\u09A8 Master Admin \u099F\u09CD\u09AF\u09BE\u09AC \u09A5\u09C7\u0995\u09C7 \u09B2\u0997\u0987\u09A8 \u0995\u09B0\u09C1\u09A8\u0964"
      });
    }
    if (role === "admin") {
      const normalizedEmail = rawId.toLowerCase();
      if (!phone || !verificationKey) {
        return res.status(400).json({
          ok: false,
          error: "MISSING_FIELDS",
          message: "\u0987\u09AE\u09C7\u0987\u09B2, \u09AE\u09CB\u09AC\u09BE\u0987\u09B2 \u09A8\u09AE\u09CD\u09AC\u09B0 \u0993 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09B0\u09BF\u0995\u09AD\u09BE\u09B0\u09BF \u0995\u09C0 \u09A6\u09BF\u09A8\u0964"
        });
      }
      if (!verifyServerRecoveryKey(verificationKey)) {
        return res.status(403).json({
          ok: false,
          error: "INVALID_RECOVERY_KEY",
          message: "\u09B0\u09BF\u0995\u09AD\u09BE\u09B0\u09BF \u0995\u09C0 \u09B8\u09A0\u09BF\u0995 \u09A8\u09DF \u2014 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09A5\u09C7\u0995\u09C7 \u09A8\u09A4\u09C1\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09AC\u09BE \u09B0\u09BF\u0995\u09AD\u09BE\u09B0\u09BF \u0995\u09C0 \u09A8\u09BF\u09A8\u0964"
        });
      }
      if (newPassword.length < 6 || newPassword.length > 128) {
        return res.status(400).json({
          ok: false,
          error: "WEAK_PASSWORD",
          message: "\u09A8\u09A4\u09C1\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0995\u09AE\u09AA\u0995\u09CD\u09B7\u09C7 \u09EC \u0985\u0995\u09CD\u09B7\u09B0\u09C7\u09B0 \u09B9\u09A4\u09C7 \u09B9\u09AC\u09C7\u0964"
        });
      }
      const staffList = await resolveStaffAccounts();
      const idx = staffList.findIndex(
        (acc) => acc && acc.email && acc.email.trim().toLowerCase() === normalizedEmail
      );
      const target = idx >= 0 ? staffList[idx] : null;
      if (!target || target.active === false || !phonesMatch(target.phone, phone)) {
        return res.status(403).json({
          ok: false,
          error: "VERIFICATION_FAILED",
          message: "\u09AA\u09CD\u09B0\u09A6\u09A4\u09CD\u09A4 \u0987\u09AE\u09C7\u0987\u09B2 \u0993 \u09A8\u09BF\u09AC\u09A8\u09CD\u09A7\u09BF\u09A4 \u09AE\u09CB\u09AC\u09BE\u0987\u09B2 \u09A8\u09AE\u09CD\u09AC\u09B0 \u09AE\u09C7\u09B2\u09C7\u09A8\u09BF\u0964"
        });
      }
      const { salt, hash } = await hashPasswordAsync(newPassword);
      staffList[idx] = {
        ...target,
        salt,
        hash,
        encPassword: encryptStudentPassword(newPassword, sessionSecret),
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      await persistStaffAccounts(staffList);
      revokedStaffBefore.set(normalizedEmail, Date.now());
      return res.json({
        ok: true,
        message: "\u09B6\u09BF\u0995\u09CD\u09B7\u0995/\u0995\u09B0\u09CD\u09AE\u099A\u09BE\u09B0\u09C0 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u09AB\u09B2\u09AD\u09BE\u09AC\u09C7 \u09B0\u09BF\u09B8\u09C7\u099F \u09B9\u09DF\u09C7\u099B\u09C7\u0964 \u098F\u0996\u09A8 \u09B2\u0997\u0987\u09A8 \u0995\u09B0\u09C1\u09A8\u0964"
      });
    }
    if (role === "student") {
      const studentUid = rawId.toUpperCase();
      if (!phone || !dobOrBirthReg) {
        return res.status(400).json({
          ok: false,
          error: "MISSING_FIELDS",
          message: "\u09A8\u09BF\u09AC\u09A8\u09CD\u09A7\u09BF\u09A4 \u09AE\u09CB\u09AC\u09BE\u0987\u09B2 \u09A8\u09AE\u09CD\u09AC\u09B0 \u0993 \u099C\u09A8\u09CD\u09AE \u09A4\u09BE\u09B0\u09BF\u0996 / \u099C\u09A8\u09CD\u09AE \u09A8\u09BF\u09AC\u09A8\u09CD\u09A7\u09A8 \u09A8\u09AE\u09CD\u09AC\u09B0 \u09A6\u09BF\u09A8\u0964"
        });
      }
      if (newPassword.length < 4 || newPassword.length > 128) {
        return res.status(400).json({
          ok: false,
          error: "WEAK_PASSWORD",
          message: "\u09A8\u09A4\u09C1\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0995\u09AE\u09AA\u0995\u09CD\u09B7\u09C7 \u09EA \u0985\u0995\u09CD\u09B7\u09B0\u09C7\u09B0 \u09B9\u09A4\u09C7 \u09B9\u09AC\u09C7\u0964"
        });
      }
      let authMap = await resolveStudentAuthMap();
      if (!authMap[studentUid]) {
        await ensureSeededStudentAuthEntriesOnce();
        authMap = await resolveStudentAuthMap();
      }
      const cred = authMap[studentUid];
      if (!cred) {
        return res.status(403).json({
          ok: false,
          error: "VERIFICATION_FAILED",
          message: "\u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u0986\u0987\u09A1\u09BF \u09AC\u09BE \u09A4\u09A5\u09CD\u09AF \u09B8\u09A0\u09BF\u0995 \u09A8\u09DF\u0964"
        });
      }
      let admRecord = null;
      if (getSupabaseConfig().configured && cred.admissionId) {
        admRecord = await loadAdmissionByIdFromSupabase(cred.admissionId);
      }
      if (!admRecord) {
        const localStore = readLocalSchoolStore();
        admRecord = localStore.admissions.find(
          (x) => cred.admissionId && String(x.id || "") === cred.admissionId || String(x.studentUserId || "").trim().toUpperCase() === studentUid
        ) || null;
      }
      if (!admRecord) {
        return res.status(403).json({
          ok: false,
          error: "VERIFICATION_FAILED",
          message: "\u09AD\u09B0\u09CD\u09A4\u09BF \u0986\u09AC\u09C7\u09A6\u09A8 \u09A4\u09A5\u09CD\u09AF \u0996\u09C1\u0981\u099C\u09C7 \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964"
        });
      }
      const phoneOk = phonesMatch(admRecord.phone, phone) || phonesMatch(admRecord.guardianPhone, phone);
      const cleanVerify = normalizePhoneDigits(dobOrBirthReg);
      const admDobDigits = normalizePhoneDigits(admRecord.dob || "");
      const admBirthDigits = normalizePhoneDigits(admRecord.birthReg || "");
      const admDobStr = String(admRecord.dob || "").trim();
      const dobOrRegOk = admDobStr && admDobStr === dobOrBirthReg || admDobDigits.length >= 6 && admDobDigits === cleanVerify || admBirthDigits.length >= 6 && admBirthDigits === cleanVerify || !admDobStr && !admBirthDigits && String(admRecord.guardian || "").trim().toLowerCase() === dobOrBirthReg.toLowerCase();
      if (!phoneOk || !dobOrRegOk) {
        return res.status(403).json({
          ok: false,
          error: "VERIFICATION_FAILED",
          message: "\u09A8\u09BF\u09AC\u09A8\u09CD\u09A7\u09BF\u09A4 \u09AE\u09CB\u09AC\u09BE\u0987\u09B2 \u09A8\u09AE\u09CD\u09AC\u09B0 \u09AC\u09BE \u099C\u09A8\u09CD\u09AE \u09A4\u09BE\u09B0\u09BF\u0996/\u099C\u09A8\u09CD\u09AE \u09A8\u09BF\u09AC\u09A8\u09CD\u09A7\u09A8 \u09A8\u09AE\u09CD\u09AC\u09B0 \u09AE\u09C7\u09B2\u09C7\u09A8\u09BF\u0964"
        });
      }
      const { salt, hash } = await hashPasswordAsync(newPassword);
      authMap[studentUid] = {
        ...cred,
        salt,
        hash,
        encPassword: encryptStudentPassword(newPassword, sessionSecret)
      };
      await persistStudentAuthMap(authMap);
      return res.json({
        ok: true,
        message: "\u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u09AB\u09B2\u09AD\u09BE\u09AC\u09C7 \u09B0\u09BF\u09B8\u09C7\u099F \u09B9\u09DF\u09C7\u099B\u09C7\u0964 \u098F\u0996\u09A8 \u09B2\u0997\u0987\u09A8 \u0995\u09B0\u09C1\u09A8\u0964"
      });
    }
    return res.status(400).json({
      ok: false,
      error: "INVALID_ROLE",
      message: "\u09B8\u09A0\u09BF\u0995 \u09AD\u09C2\u09AE\u09BF\u0995\u09BE \u09A8\u09BF\u09B0\u09CD\u09AC\u09BE\u099A\u09A8 \u0995\u09B0\u09C1\u09A8\u0964"
    });
  });
  app2.get("/api/console/access", requireAuth, (req, res) => {
    const u = req.authUser;
    res.json({
      isMasterAdmin: u.isMasterAdmin,
      allowedModules: u.allowedModules,
      modulePermissions: u.modulePermissions || (u.isMasterAdmin ? void 0 : {})
    });
  });
  let statusCache = null;
  let statusInflight = null;
  app2.get("/api/school/status", async (_req, res) => {
    try {
      const now = Date.now();
      if (statusCache && statusCache.expiresAt > now) {
        res.setHeader("Cache-Control", "public, max-age=10, s-maxage=30, stale-while-revalidate=60");
        res.setHeader("X-Status-Cache", "HIT");
        return res.json(statusCache.body);
      }
      if (!statusInflight) {
        statusInflight = Promise.race([
          getSupabaseStatus(),
          new Promise(
            (resolve) => setTimeout(
              () => resolve({
                configured: getSupabaseConfig().configured,
                schemaReady: false,
                storageReady: false,
                message: "Connecting to database\u2026"
              }),
              4500
            )
          )
        ]).then((s) => {
          const obj = s;
          if (obj.schemaReady === true) {
            statusCache = { body: obj, expiresAt: Date.now() + 45e3 };
          }
          return obj;
        }).finally(() => {
          statusInflight = null;
        });
      }
      const status = await statusInflight;
      res.setHeader("Cache-Control", "public, max-age=10, s-maxage=30, stale-while-revalidate=60");
      res.setHeader("X-Status-Cache", "MISS");
      res.json(status);
    } catch {
      res.json({
        configured: getSupabaseConfig().configured,
        schemaReady: false,
        storageReady: false,
        message: "Status unavailable"
      });
    }
  });
  let publicPayloadCache = null;
  let publicPayloadInflight = null;
  registerPublicCacheInvalidator(() => {
    publicPayloadCache = null;
    statusCache = null;
  });
  app2.get("/api/school/public", async (req, res) => {
    const reqTenantId = getRequestTenantId(req);
    if (reqTenantId && reqTenantId !== DEFAULT_TENANT_ID) {
      try {
        const tenantEntry = await findTenantEntry(reqTenantId);
        if (!tenantEntry) {
          return res.status(404).json({
            ok: false,
            error: "TENANT_NOT_FOUND",
            message: "\u098F\u0987 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u099F\u09BF \u0996\u09C1\u0981\u099C\u09C7 \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964"
          });
        }
        const tenantData = await loadTenantData(tenantEntry.id, tenantEntry);
        const pubData = buildPublicTenantSnapshot(tenantData, tenantEntry);
        return res.json({
          ok: true,
          tenant: sanitizePublicTenantSummary(tenantEntry),
          data: pubData
        });
      } catch {
        return res.status(500).json({ ok: false, message: "\u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u09C7\u09B0 \u09A4\u09A5\u09CD\u09AF \u09B2\u09CB\u09A1 \u0995\u09B0\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
      }
    }
    try {
      const now = Date.now();
      if (publicPayloadCache && publicPayloadCache.expiresAt > now) {
        res.setHeader("Cache-Control", "public, max-age=5, s-maxage=60, stale-while-revalidate=300");
        res.setHeader("X-Public-Cache", "HIT");
        return res.json(publicPayloadCache.body);
      }
      if (!publicPayloadInflight) {
        publicPayloadInflight = (async () => {
          const [snap2, devProf2, leaderProf2, siteBrand2, siteCtrl2] = await Promise.all([
            loadPublicSnapshot(),
            resolveDeveloperProfile(),
            resolveLeadershipProfiles(),
            resolveSiteBranding(),
            resolveSiteBillingControl()
          ]);
          if (snap2.ok && snap2.data) {
            const d = snap2.data;
            const withBrand = mergeSiteBrandingIntoSettings(
              mergeLeadershipIntoSettings(d.settings, leaderProf2),
              siteBrand2
            );
            const body = {
              ...snap2,
              ...devProf2 ? { developerProfile: devProf2 } : {},
              ...leaderProf2 ? { leadershipProfiles: leaderProf2 } : {},
              ...siteBrand2 ? { siteBranding: siteBrand2 } : {},
              siteBillingControl: siteCtrl2,
              data: {
                ...d,
                ...devProf2 ? { developerProfile: devProf2 } : {},
                ...leaderProf2 ? { leadershipProfiles: leaderProf2 } : {},
                ...siteBrand2 ? { siteBranding: siteBrand2 } : {},
                siteBillingControl: siteCtrl2,
                settings: mergeDeveloperProfileIntoSettings(withBrand, devProf2)
              }
            };
            publicPayloadCache = { body, expiresAt: Date.now() + 6e4 };
            return { body, cacheable: true };
          }
          return {
            body: { snap: snap2, devProf: devProf2, leaderProf: leaderProf2, siteBrand: siteBrand2, siteCtrl: siteCtrl2 },
            cacheable: false
          };
        })().finally(() => {
          publicPayloadInflight = null;
        });
      }
      const result = await publicPayloadInflight;
      if (result.cacheable) {
        res.setHeader("Cache-Control", "public, max-age=5, s-maxage=60, stale-while-revalidate=300");
        res.setHeader("X-Public-Cache", "MISS");
        return res.json(result.body);
      }
      const { snap, devProf, leaderProf, siteBrand, siteCtrl } = result.body;
      const localStore = readLocalSchoolStore();
      const offlineSettingsBase = localStore.settings && typeof localStore.settings === "object" && Object.keys(localStore.settings).length > 0 ? scrubSettingsForRestricted(localStore.settings) : void 0;
      const offlineSettingsMerged = offlineSettingsBase || devProf || leaderProf || siteBrand ? mergeDeveloperProfileIntoSettings(
        mergeSiteBrandingIntoSettings(
          mergeLeadershipIntoSettings(offlineSettingsBase || {}, leaderProf),
          siteBrand
        ),
        devProf
      ) : void 0;
      const offlineHasData = Boolean(
        Array.isArray(localStore.classes) || Array.isArray(localStore.subjects) || localStore.yearState
      );
      const offlineHiddenSet = /* @__PURE__ */ new Set();
      const offlineHiddenSecSet = /* @__PURE__ */ new Set();
      for (const c of Array.isArray(localStore.classes) ? localStore.classes : []) {
        if (!c || typeof c !== "object") continue;
        const cr = c;
        const cname = String(cr.name || "").trim().replace(/\s+/g, " ");
        if (!cname) continue;
        const sd = Array.isArray(cr.sectionDetails) ? cr.sectionDetails : [];
        const allSecsHidden = sd.length > 0 && sd.every((sec) => Boolean(sec && sec.hidden));
        if (Boolean(cr.hidden) || allSecsHidden) {
          offlineHiddenSet.add(cname);
        }
        for (const sec of sd) {
          const sn = String(sec?.name || "").trim().replace(/\s+/g, " ");
          if (sn && (offlineHiddenSet.has(cname) || Boolean(sec?.hidden))) {
            offlineHiddenSecSet.add(`${cname}::${sn}`);
          }
        }
      }
      const offlineClassCounts = {};
      let offlineVisibleStuCount = 0;
      for (const s of Array.isArray(localStore.students) ? localStore.students : []) {
        const sr = s || {};
        const cn = String(sr.cls || "").trim().replace(/\s+/g, " ");
        const sn = String(sr.section || "\u0995").trim().replace(/\s+/g, " ") || "\u0995";
        if (cn && (offlineHiddenSet.has(cn) || offlineHiddenSecSet.has(`${cn}::${sn}`))) continue;
        if (cn) offlineClassCounts[cn] = (offlineClassCounts[cn] || 0) + 1;
        offlineVisibleStuCount += 1;
      }
      const offlineData = offlineHasData ? {
        ...offlineSettingsMerged ? { settings: offlineSettingsMerged } : {},
        ...Array.isArray(localStore.classes) ? { classes: localStore.classes } : {},
        ...Array.isArray(localStore.subjects) ? { subjects: localStore.subjects } : {},
        ...Array.isArray(localStore.teachers) ? { teachers: localStore.teachers } : {},
        ...Array.isArray(localStore.notices) ? { notices: localStore.notices } : {},
        ...Array.isArray(localStore.books) ? { books: localStore.books } : {},
        ...Array.isArray(localStore.routes) ? { routes: localStore.routes } : {},
        ...Array.isArray(localStore.costTypes) ? { costTypes: localStore.costTypes } : {},
        ...Array.isArray(localStore.media) ? { media: localStore.media } : {},
        ...Array.isArray(localStore.homework) ? { homework: localStore.homework } : {},
        ...Array.isArray(localStore.circulars) ? { circulars: localStore.circulars } : {},
        ...Array.isArray(localStore.achievements) ? { achievements: localStore.achievements } : {},
        ...localStore.routine ? { routine: localStore.routine } : {},
        ...localStore.yearState ? { yearState: sanitizePublicYearState(localStore.yearState) } : {},
        siteBillingControl: siteCtrl,
        studentCount: offlineVisibleStuCount,
        classStudentCounts: offlineClassCounts
      } : null;
      res.json({
        ...snap,
        ...offlineData ? { data: offlineData } : {},
        ...devProf ? { developerProfile: devProf } : {},
        ...leaderProf ? { leadershipProfiles: leaderProf } : {},
        ...siteBrand ? { siteBranding: siteBrand } : {},
        siteBillingControl: siteCtrl,
        ...offlineSettingsMerged ? { settings: offlineSettingsMerged } : {}
      });
    } catch {
      res.status(500).json({ ok: false, configured: getSupabaseConfig().configured, schemaReady: false, data: null });
    }
  });
  const OFFICIAL_NOTICE_SOURCES = [
    {
      id: "rajshahi",
      nameBn: "\u09B0\u09BE\u099C\u09B6\u09BE\u09B9\u09C0 \u09B6\u09BF\u0995\u09CD\u09B7\u09BE \u09AC\u09CB\u09B0\u09CD\u09A1",
      nameEn: "Rajshahi Education Board",
      domain: "rajshahieducationboard.gov.bd",
      noticesUrl: "https://rajshahieducationboard.gov.bd/site/view/notices",
      baseUrl: "https://rajshahieducationboard.gov.bd"
    },
    {
      id: "dme",
      nameBn: "\u09AE\u09BE\u09A6\u09B0\u09BE\u09B8\u09BE \u09B6\u09BF\u0995\u09CD\u09B7\u09BE \u0985\u09A7\u09BF\u09A6\u09AA\u09CD\u09A4\u09B0",
      nameEn: "Directorate of Madrasah Education",
      domain: "dme.gov.bd",
      noticesUrl: "https://dme.gov.bd/site/view/notices",
      baseUrl: "https://dme.gov.bd"
    },
    {
      id: "dshe",
      nameBn: "\u09AE\u09BE\u0989\u09B6\u09BF (\u09AE\u09BE\u09A7\u09CD\u09AF\u09AE\u09BF\u0995 \u0993 \u0989\u099A\u09CD\u099A\u09B6\u09BF\u0995\u09CD\u09B7\u09BE \u0985\u09A7\u09BF\u09A6\u09AA\u09CD\u09A4\u09B0)",
      nameEn: "DSHE (Secondary & Higher Education)",
      domain: "dshe.gov.bd",
      noticesUrl: "https://dshe.gov.bd/site/view/notices",
      baseUrl: "https://dshe.gov.bd"
    }
  ];
  const BN_DIGIT_TO_EN = {
    "\u09E6": "0",
    "\u09E7": "1",
    "\u09E8": "2",
    "\u09E9": "3",
    "\u09EA": "4",
    "\u09EB": "5",
    "\u09EC": "6",
    "\u09ED": "7",
    "\u09EE": "8",
    "\u09EF": "9"
  };
  function toAsciiDigits(input) {
    return input.replace(/[০-৯]/g, (ch) => BN_DIGIT_TO_EN[ch] ?? ch);
  }
  function decodeHtmlEntities(input) {
    return input.replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 && code < 1114111 ? String.fromCodePoint(code) : "";
    }).replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 1114111 ? String.fromCodePoint(code) : "";
    }).replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'");
  }
  function stripHtmlToText(html) {
    return decodeHtmlEntities(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  }
  function sanitizeExternalUrl(rawHref, baseUrl) {
    if (!rawHref) return "";
    const trimmed = decodeHtmlEntities(rawHref).trim();
    if (!trimmed || trimmed.startsWith("#")) return "";
    try {
      const parsed = new URL(trimmed, baseUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return "";
      }
      return parsed.toString();
    } catch {
      return "";
    }
  }
  function parsePortalDateToIso(rawText) {
    const normalized = toAsciiDigits(rawText).trim();
    const dmy = normalized.match(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{4})\b/);
    if (dmy) {
      const a = Number(dmy[1]);
      const b = Number(dmy[2]);
      const y = Number(dmy[3]);
      const isSlash = normalized.includes("/");
      const day = isSlash && b > 12 ? b : isSlash && a <= 12 && !normalized.includes("-") ? b : a;
      const month = isSlash && b > 12 ? a : isSlash && a <= 12 && !normalized.includes("-") ? a : b;
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return `${String(y).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      }
    }
    const ymd = normalized.match(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/);
    if (ymd) {
      return `${ymd[1]}-${String(Number(ymd[2])).padStart(2, "0")}-${String(Number(ymd[3])).padStart(2, "0")}`;
    }
    return (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  }
  function parseNationalPortalNotices(html, src) {
    const items = [];
    const seen = /* @__PURE__ */ new Set();
    const trMatches = html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi);
    for (const trMatch of trMatches) {
      const rowHtml = trMatch[1];
      if (!/data-column=["']title["']/i.test(rowHtml)) continue;
      const titleCell = rowHtml.match(
        /<td\b[^>]*data-column=["']title["'][^>]*>([\s\S]*?)<\/td>/i
      );
      if (!titleCell) continue;
      const title = stripHtmlToText(titleCell[1]);
      if (!title || title.length < 4) continue;
      const dateCell = rowHtml.match(
        /<td\b[^>]*data-column=["']publish_date["'][^>]*>([\s\S]*?)<\/td>/i
      );
      const commentDate = rowHtml.match(
        /<!--\s*<td[^>]*>\s*([0-9০-৯]{1,2}\/[0-9০-৯]{1,2}\/[0-9০-৯]{4})\s*<\/td>\s*-->/i
      );
      const rawDateText = dateCell ? stripHtmlToText(dateCell[1]) : commentDate ? commentDate[1] : "";
      const dateIso = parsePortalDateToIso(rawDateText);
      const filesCell = rowHtml.match(
        /<td\b[^>]*data-column=["']files["'][^>]*>([\s\S]*?)<\/td>/i
      );
      const fileHrefMatch = filesCell?.[1].match(/href=["']([^"']+)["']/i);
      const fileUrl = fileHrefMatch ? sanitizeExternalUrl(fileHrefMatch[1], src.baseUrl) : "";
      const pageHrefMatch = rowHtml.match(
        /href=["']([^"']*\/pages\/notices\/[^"']+)["']/i
      );
      const detailUrl = pageHrefMatch ? sanitizeExternalUrl(pageHrefMatch[1], src.baseUrl) : "";
      const resolvedUrl = fileUrl || detailUrl || src.noticesUrl;
      const dedupeKey = `${src.id}::${title}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      items.push({
        id: `${src.id}-${items.length + 1}-${crypto2.createHash("sha1").update(dedupeKey).digest("hex").slice(0, 8)}`,
        sourceId: src.id,
        sourceNameBn: src.nameBn,
        sourceNameEn: src.nameEn,
        sourceDomain: src.domain,
        title,
        dateIso,
        url: resolvedUrl,
        fileUrl
      });
      if (items.length >= 10) break;
    }
    return items;
  }
  let officialNoticesCache = null;
  const OFFICIAL_CACHE_TTL_MS = 15 * 60 * 1e3;
  const OFFICIAL_REFRESH_COOLDOWN_MS = 60 * 1e3;
  async function fetchOfficialNoticesFromPortals(forceRefresh) {
    const now = Date.now();
    if (officialNoticesCache && (!forceRefresh || now - officialNoticesCache.fetchedAt < OFFICIAL_REFRESH_COOLDOWN_MS) && now - officialNoticesCache.fetchedAt < OFFICIAL_CACHE_TTL_MS) {
      return officialNoticesCache;
    }
    const prevItemsBySource = /* @__PURE__ */ new Map();
    if (officialNoticesCache) {
      for (const item of officialNoticesCache.items) {
        const list = prevItemsBySource.get(item.sourceId) || [];
        list.push(item);
        prevItemsBySource.set(item.sourceId, list);
      }
    }
    const settled = await Promise.allSettled(
      OFFICIAL_NOTICE_SOURCES.map(async (src) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8e3);
        try {
          const resp = await fetch(src.noticesUrl, {
            signal: controller.signal,
            headers: {
              "User-Agent": "Mozilla/5.0 (compatible; SchoolNoticeAggregator/1.0)",
              Accept: "text/html,application/xhtml+xml"
            }
          });
          if (!resp.ok) {
            throw new Error(`HTTP ${resp.status}`);
          }
          const html = await resp.text();
          const parsed = parseNationalPortalNotices(html, src);
          return { src, items: parsed, ok: parsed.length > 0 };
        } finally {
          clearTimeout(timer);
        }
      })
    );
    const allItems = [];
    const sourceMeta = [];
    settled.forEach((res, idx) => {
      const src = OFFICIAL_NOTICE_SOURCES[idx];
      if (res.status === "fulfilled" && res.value.items.length > 0) {
        allItems.push(...res.value.items);
        sourceMeta.push({
          id: src.id,
          nameBn: src.nameBn,
          nameEn: src.nameEn,
          domain: src.domain,
          noticesUrl: src.noticesUrl,
          ok: true,
          count: res.value.items.length
        });
      } else {
        const cachedFallback = prevItemsBySource.get(src.id) || [];
        allItems.push(...cachedFallback);
        sourceMeta.push({
          id: src.id,
          nameBn: src.nameBn,
          nameEn: src.nameEn,
          domain: src.domain,
          noticesUrl: src.noticesUrl,
          ok: cachedFallback.length > 0,
          count: cachedFallback.length
        });
      }
    });
    allItems.sort((a, b) => b.dateIso.localeCompare(a.dateIso));
    officialNoticesCache = {
      fetchedAt: now,
      items: allItems,
      sources: sourceMeta
    };
    return officialNoticesCache;
  }
  app2.get("/api/school/official-notices", async (req, res) => {
    try {
      const force = req.query.refresh === "1" || req.query.refresh === "true";
      const result = await fetchOfficialNoticesFromPortals(force);
      res.json({
        ok: true,
        fetchedAt: result.fetchedAt,
        items: result.items,
        sources: result.sources
      });
    } catch {
      res.status(502).json({
        ok: false,
        items: officialNoticesCache?.items || [],
        sources: officialNoticesCache?.sources || []
      });
    }
  });
  app2.post(
    "/api/school/scan-birth-certificate",
    express.json({ limit: "15mb" }),
    async (req, res) => {
      const apiKey = (process.env.GEMINI_API_KEY || "").trim();
      if (!apiKey) {
        return res.status(503).json({
          ok: false,
          error: "\u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0\u09C7 GEMINI_API_KEY \u0995\u09A8\u09AB\u09BF\u0997\u09BE\u09B0 \u0995\u09B0\u09BE \u09A8\u09C7\u0987 \u2014 \u0985\u09A8\u09C1\u0997\u09CD\u09B0\u09B9 \u0995\u09B0\u09C7 \u09A4\u09A5\u09CD\u09AF \u09B9\u09BE\u09A4\u09C7 \u09AA\u09C2\u09B0\u09A3 \u0995\u09B0\u09C1\u09A8\u0964"
        });
      }
      const b = req.body || {};
      const rawDataUrl = typeof b.imageDataUrl === "string" ? b.imageDataUrl.trim() : "";
      let mime = typeof b.mimeType === "string" ? b.mimeType.trim().toLowerCase() : "";
      let base64Payload = rawDataUrl;
      if (rawDataUrl.startsWith("data:")) {
        const commaIdx = rawDataUrl.indexOf(",");
        if (commaIdx <= 0) {
          return res.status(400).json({ ok: false, error: "\u0985\u09AC\u09C8\u09A7 \u099B\u09AC\u09BF \u09A1\u09C7\u099F\u09BE\u0964" });
        }
        const header = rawDataUrl.slice(5, commaIdx);
        const semiIdx = header.indexOf(";");
        const detected = (semiIdx > 0 ? header.slice(0, semiIdx) : header).trim().toLowerCase();
        if (!mime) mime = detected;
        base64Payload = rawDataUrl.slice(commaIdx + 1).replace(/\s+/g, "");
      }
      if (mime === "image/jpg") mime = "image/jpeg";
      const ALLOWED_SCAN_MIMES = /* @__PURE__ */ new Set(["image/jpeg", "image/png", "image/webp"]);
      if (!ALLOWED_SCAN_MIMES.has(mime) || !base64Payload) {
        return res.status(400).json({
          ok: false,
          error: "\u0985\u09A8\u09C1\u0997\u09CD\u09B0\u09B9 \u0995\u09B0\u09C7 \u099C\u09A8\u09CD\u09AE \u09A8\u09BF\u09AC\u09A8\u09CD\u09A7\u09A8\u09C7\u09B0 JPG, PNG \u0985\u09A5\u09AC\u09BE WebP \u099B\u09AC\u09BF \u0986\u09AA\u09B2\u09CB\u09A1 \u0995\u09B0\u09C1\u09A8\u0964"
        });
      }
      const imgBuf = Buffer.from(base64Payload, "base64");
      if (!imgBuf.length || imgBuf.length > 10 * 1024 * 1024) {
        return res.status(400).json({
          ok: false,
          error: "\u099B\u09AC\u09BF\u09B0 \u0986\u0995\u09BE\u09B0 \u09B6\u09C2\u09A8\u09CD\u09AF \u0985\u09A5\u09AC\u09BE \u09E7\u09E6MB-\u098F\u09B0 \u09AC\u09C7\u09B6\u09BF \u09B9\u09A4\u09C7 \u09AA\u09BE\u09B0\u09AC\u09C7 \u09A8\u09BE\u0964"
        });
      }
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build"
          }
        }
      });
      const promptText = [
        "You are reading an official Bangladesh Birth Registration Certificate (\u09AC\u09BE\u0982\u09B2\u09BE\u09A6\u09C7\u09B6 \u099C\u09A8\u09CD\u09AE \u09A8\u09BF\u09AC\u09A8\u09CD\u09A7\u09A8 \u09B8\u09A8\u09A6) image.",
        "Ignore any circular background watermark seal text (such as '\u09B0\u09C7\u099C\u09BF\u09B8\u09CD\u099F\u09CD\u09B0\u09BE\u09B0 \u099C\u09C7\u09A8\u09BE\u09B0\u09C7\u09B2\u09C7\u09B0 \u0995\u09BE\u09B0\u09CD\u09AF\u09BE\u09B2\u09AF\u09BC').",
        "Extract ONLY the exact printed field values cleanly in both Bengali (Unicode Bengali) and English as shown on the certificate:",
        "1. Date of Birth (both DD/MM/YYYY as printed in dateOfBirthRaw and normalized YYYY-MM-DD in dateOfBirthIso)",
        "2. In Word (dateOfBirthInWords)",
        "3. Sex (Male, Female, or Other)",
        "4. \u09A8\u09BE\u09AE (nameBn \u2014 exact Bengali name printed on the left side after '\u09A8\u09BE\u09AE :', e.g. '\u09AE\u09CB\u0983 \u09B8\u09BF\u09B0\u09BE\u099C\u09C1\u09B2 \u0987\u09B8\u09B2\u09BE\u09AE'; NEVER put English text in nameBn) and Name (nameEn \u2014 exact English name printed on the right side after 'Name :')",
        "5. \u09AE\u09BE\u09A4\u09BE (motherNameBn) and Mother (motherNameEn)",
        "6. \u09AE\u09BE\u09A4\u09BE\u09B0 \u099C\u09BE\u09A4\u09C0\u09AF\u09BC\u09A4\u09BE (motherNationalityBn) and Mother's Nationality (motherNationalityEn)",
        "7. \u09AA\u09BF\u09A4\u09BE (fatherNameBn) and Father (fatherNameEn)",
        "8. \u09AA\u09BF\u09A4\u09BE\u09B0 \u099C\u09BE\u09A4\u09C0\u09AF\u09BC\u09A4\u09BE (fatherNationalityBn) and Father's Nationality (fatherNationalityEn)",
        "9. \u099C\u09A8\u09CD\u09AE\u09B8\u09CD\u09A5\u09BE\u09A8 (placeOfBirthBn) and Place of Birth (placeOfBirthEn)",
        "10. \u09B8\u09CD\u09A5\u09BE\u09AF\u09BC\u09C0 \u09A0\u09BF\u0995\u09BE\u09A8\u09BE (permanentAddressBn, join wrapped lines cleanly with a single space) and Permanent Address (permanentAddressEn, join wrapped lines cleanly with a single space). Exclude any bottom signature/seal/QR footer text such as 'Seal & Signature', 'Assistant to Registrar', 'Registrar', or 'please scan'.",
        "Do NOT invent or guess values. If any field is not present or unreadable, return an empty string."
      ].join("\n");
      const callScan = async () => {
        return ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: mime,
                  data: base64Payload
                }
              },
              { text: promptText }
            ]
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                dateOfBirthIso: { type: Type.STRING, description: "Normalized YYYY-MM-DD date of birth." },
                dateOfBirthRaw: { type: Type.STRING, description: "Exact Date of Birth text printed on the certificate." },
                dateOfBirthInWords: { type: Type.STRING, description: "Exact Date of Birth In Word text." },
                sex: { type: Type.STRING, description: "Sex / Gender: Male, Female, or Other." },
                nameBn: { type: Type.STRING, description: "Child's full name in Bengali script as printed after '\u09A8\u09BE\u09AE :' on the left side of the certificate (never English)." },
                nameEn: { type: Type.STRING, description: "Child's name in English after Name." },
                motherNameBn: { type: Type.STRING, description: "Mother's name in Bengali after \u09AE\u09BE\u09A4\u09BE." },
                motherNameEn: { type: Type.STRING, description: "Mother's name in English after Mother." },
                motherNationalityBn: { type: Type.STRING, description: "Mother's nationality in Bengali after \u09AE\u09BE\u09A4\u09BE\u09B0 \u099C\u09BE\u09A4\u09C0\u09AF\u09BC\u09A4\u09BE." },
                motherNationalityEn: { type: Type.STRING, description: "Mother's nationality in English." },
                fatherNameBn: { type: Type.STRING, description: "Father's name in Bengali after \u09AA\u09BF\u09A4\u09BE." },
                fatherNameEn: { type: Type.STRING, description: "Father's name in English after Father." },
                fatherNationalityBn: { type: Type.STRING, description: "Father's nationality in Bengali after \u09AA\u09BF\u09A4\u09BE\u09B0 \u099C\u09BE\u09A4\u09C0\u09AF\u09BC\u09A4\u09BE." },
                fatherNationalityEn: { type: Type.STRING, description: "Father's nationality in English." },
                placeOfBirthBn: { type: Type.STRING, description: "Place of birth in Bengali after \u099C\u09A8\u09CD\u09AE\u09B8\u09CD\u09A5\u09BE\u09A8." },
                placeOfBirthEn: { type: Type.STRING, description: "Place of birth in English after Place of Birth." },
                permanentAddressBn: { type: Type.STRING, description: "Permanent address in Bengali after \u09B8\u09CD\u09A5\u09BE\u09AF\u09BC\u09C0 \u09A0\u09BF\u0995\u09BE\u09A8\u09BE." },
                permanentAddressEn: { type: Type.STRING, description: "Permanent address in English after Permanent Address." }
              }
            }
          }
        });
      };
      try {
        let response;
        try {
          response = await callScan();
        } catch (firstErr) {
          const status = Number(firstErr?.status || 0);
          if (status >= 500 || status === 429) {
            await new Promise((r) => setTimeout(r, 700));
            response = await callScan();
          } else {
            throw firstErr;
          }
        }
        const rawJson = (response.text || "{}").trim();
        const parsed = JSON.parse(rawJson);
        const cleanStr = (v) => typeof v === "string" ? v.replace(/^[:;ঃ\-–—.\s|]+/, "").replace(/\s+/g, " ").trim() : "";
        const normalizeDobIso = (isoCand, rawCand) => {
          const c1 = isoCand.trim();
          if (/^\d{4}-\d{2}-\d{2}$/.test(c1)) return c1;
          const dmy = rawCand.trim().match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
          if (dmy) {
            const dd = dmy[1].padStart(2, "0");
            const mm = dmy[2].padStart(2, "0");
            const yyyy = dmy[3];
            return `${yyyy}-${mm}-${dd}`;
          }
          const ymd = rawCand.trim().match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/);
          if (ymd) {
            return `${ymd[1]}-${ymd[2].padStart(2, "0")}-${ymd[3].padStart(2, "0")}`;
          }
          return "";
        };
        const normalizeSex = (s) => {
          const low = s.trim().toLowerCase();
          if (!low) return "";
          if (low.includes("female") || low.includes("\u09AE\u09B9\u09BF\u09B2\u09BE") || low.includes("\u09AE\u09C7\u09AF\u09BC\u09C7") || low.includes("\u09A8\u09BE\u09B0\u09C0") || low === "f") {
            return "Female";
          }
          if (low.includes("male") || low.includes("\u09AA\u09C1\u09B0\u09C1\u09B7") || low.includes("\u099B\u09C7\u09B2\u09C7") || low === "m") {
            return "Male";
          }
          return "Other";
        };
        const joinNat = (bn, en) => {
          if (bn && en && bn.toLowerCase() !== en.toLowerCase()) return `${bn} (${en})`;
          return bn || en || "";
        };
        const dobRaw = cleanStr(parsed.dateOfBirthRaw);
        const dobIso = normalizeDobIso(cleanStr(parsed.dateOfBirthIso), dobRaw);
        const motherNatBn = cleanStr(parsed.motherNationalityBn);
        const motherNatEn = cleanStr(parsed.motherNationalityEn);
        const fatherNatBn = cleanStr(parsed.fatherNationalityBn);
        const fatherNatEn = cleanStr(parsed.fatherNationalityEn);
        return res.json({
          ok: true,
          fields: {
            dob: dobIso || dobRaw,
            dobRaw,
            dobInWords: cleanStr(parsed.dateOfBirthInWords),
            gender: normalizeSex(cleanStr(parsed.sex)),
            nameBn: cleanStr(parsed.nameBn),
            nameEn: cleanStr(parsed.nameEn),
            motherNameBn: cleanStr(parsed.motherNameBn),
            motherNameEn: cleanStr(parsed.motherNameEn),
            motherNationality: joinNat(motherNatBn, motherNatEn),
            fatherNameBn: cleanStr(parsed.fatherNameBn),
            fatherNameEn: cleanStr(parsed.fatherNameEn),
            fatherNationality: joinNat(fatherNatBn, fatherNatEn),
            birthPlaceBn: cleanStr(parsed.placeOfBirthBn),
            birthPlaceEn: cleanStr(parsed.placeOfBirthEn),
            permanentAddressBn: cleanStr(parsed.permanentAddressBn),
            permanentAddressEn: cleanStr(parsed.permanentAddressEn)
          }
        });
      } catch (err) {
        const errObj = err;
        const status = Number(errObj?.status || 0);
        const msg = String(errObj?.message || "");
        console.error("[scan-birth-certificate] status=", status, "msg=", msg.slice(0, 300));
        const isKeyErr = msg.includes("API_KEY") || msg.includes("API key") || msg.includes("PERMISSION_DENIED") || status === 400 || status === 403;
        const isQuotaErr = msg.includes("RESOURCE_EXHAUSTED") || status === 429;
        return res.status(422).json({
          ok: false,
          error: isKeyErr ? "\u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0\u09C7 \u09AC\u09C8\u09A7 Gemini API Key \u09B8\u09C7\u099F \u0995\u09B0\u09BE \u09A8\u09C7\u0987 \u2014 Settings > Secrets \u09AA\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2\u09C7 GEMINI_API_KEY \u09AF\u09CB\u0997/\u09AF\u09BE\u099A\u09BE\u0987 \u0995\u09B0\u09C1\u09A8 \u0985\u09A5\u09AC\u09BE \u09A8\u09BF\u099A\u09C7\u09B0 \u0998\u09B0\u0997\u09C1\u09B2\u09CB \u09B9\u09BE\u09A4\u09C7 \u09AA\u09C2\u09B0\u09A3 \u0995\u09B0\u09C1\u09A8\u0964" : isQuotaErr ? "\u09B8\u09CD\u0995\u09CD\u09AF\u09BE\u09A8 \u0995\u09CB\u099F\u09BE \u09B8\u09BE\u09AE\u09AF\u09BC\u09BF\u0995\u09AD\u09BE\u09AC\u09C7 \u09AA\u09C2\u09B0\u09CD\u09A3 \u09B9\u09AF\u09BC\u09C7\u099B\u09C7 \u2014 \u0995\u09BF\u099B\u09C1\u0995\u09CD\u09B7\u09A3 \u09AA\u09B0 \u09AA\u09C1\u09A8\u09B0\u09BE\u09AF\u09BC \u09B8\u09CD\u0995\u09CD\u09AF\u09BE\u09A8 \u0995\u09B0\u09C1\u09A8 \u0985\u09A5\u09AC\u09BE \u09A8\u09BF\u099A\u09C7\u09B0 \u0998\u09B0\u0997\u09C1\u09B2\u09CB \u09B9\u09BE\u09A4\u09C7 \u09AA\u09C2\u09B0\u09A3 \u0995\u09B0\u09C1\u09A8\u0964" : "\u099C\u09A8\u09CD\u09AE \u09A8\u09BF\u09AC\u09A8\u09CD\u09A7\u09A8 \u09B8\u09A0\u09BF\u0995\u09AD\u09BE\u09AC\u09C7 \u09B8\u09CD\u0995\u09CD\u09AF\u09BE\u09A8 \u0995\u09B0\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF \u2014 \u09AA\u09B0\u09BF\u09B7\u09CD\u0995\u09BE\u09B0 \u099B\u09AC\u09BF \u09A6\u09BF\u09A8 \u0985\u09A5\u09AC\u09BE \u09A8\u09BF\u099A\u09C7\u09B0 \u0998\u09B0\u0997\u09C1\u09B2\u09CB \u09B9\u09BE\u09A4\u09C7 \u09AA\u09C2\u09B0\u09A3 \u0995\u09B0\u09C1\u09A8\u0964"
        });
      }
    }
  );
  app2.post(
    "/api/school/admissions",
    express.json({ limit: "15mb" }),
    async (req, res) => {
      if (await rejectIfSiteLocked(req, res)) return;
      const b = req.body || {};
      const name = typeof b.name === "string" ? b.name.trim() : "";
      const cls = typeof b.cls === "string" ? b.cls.trim() : "";
      const section = typeof b.section === "string" && b.section.trim() ? b.section.trim() : "\u0995";
      const admYear = typeof b.year === "string" && b.year.trim() ? b.year.trim() : "2026";
      const studentPassword = typeof b.studentPassword === "string" ? b.studentPassword : "";
      const requestedUserId = typeof b.studentUserId === "string" ? b.studentUserId : "";
      const guardian = typeof b.guardian === "string" && b.guardian.trim() ? b.guardian.trim() : typeof b.fatherName === "string" && b.fatherName.trim() ? b.fatherName.trim() : typeof b.motherName === "string" ? b.motherName.trim() : "";
      const phone = typeof b.phone === "string" ? b.phone.trim() : "";
      if (!name || !cls) {
        return res.status(400).json({
          ok: false,
          message: "\u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0\u09B0 \u09A8\u09BE\u09AE \u0993 \u09B6\u09CD\u09B0\u09C7\u09A3\u09BF \u0986\u09AC\u09B6\u09CD\u09AF\u0995\u0964"
        });
      }
      if (!studentPassword || studentPassword.length < 4) {
        return res.status(400).json({
          ok: false,
          message: "\u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u09AA\u09CB\u09B0\u09CD\u099F\u09BE\u09B2\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF \u0995\u09AE\u09AA\u0995\u09CD\u09B7\u09C7 \u09EA \u0985\u0995\u09CD\u09B7\u09B0\u09C7\u09B0 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09A6\u09BF\u09A8\u0964"
        });
      }
      const admTenantId = getRequestTenantId(req);
      if (admTenantId && admTenantId !== DEFAULT_TENANT_ID) {
        const tEntry = await findTenantEntry(admTenantId);
        if (!tEntry) {
          return res.status(404).json({ ok: false, message: "\u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u099F\u09BF \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
        }
        if (tEntry.status === "suspended") {
          return res.status(403).json({ ok: false, message: "\u098F\u0987 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u09C7\u09B0 \u09AD\u09B0\u09CD\u09A4\u09BF \u0995\u09BE\u09B0\u09CD\u09AF\u0995\u09CD\u09B0\u09AE \u09B8\u09BE\u09AE\u09DF\u09BF\u0995\u09AD\u09BE\u09AC\u09C7 \u09AC\u09A8\u09CD\u09A7 \u0986\u099B\u09C7\u0964" });
        }
        const tAuthMap = await loadTenantStudentAuthMap(tEntry.id, true);
        const finalUid = generateUniqueStudentUserId(requestedUserId, admYear, cls, section, tAuthMap);
        const { salt: tSalt, hash: tHash } = hashPassword(studentPassword);
        const {
          studentPassword: _tsp,
          confirmStudentPassword: _tcsp,
          password: _tpw,
          salt: _ts,
          hash: _th,
          ...tSanitized
        } = b;
        const admRecord = {
          ...tSanitized,
          id: typeof b.id === "string" ? b.id : `adm-${Date.now()}-${crypto2.randomUUID().slice(0, 6)}`,
          year: admYear,
          studentUserId: finalUid,
          name,
          cls,
          section,
          guardian,
          phone,
          address: typeof b.address === "string" ? b.address.trim() : "",
          date: typeof b.date === "string" ? b.date : (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
          status: "pending"
        };
        const tData = await loadTenantData(tEntry.id, tEntry, true);
        const existingAdms = Array.isArray(tData.admissions) ? tData.admissions : [];
        await saveTenantData(tEntry.id, tEntry.name, {
          ...tData,
          admissions: [...existingAdms.filter((x) => x.id !== admRecord.id), admRecord]
        });
        const tSecret = await resolveSessionSecret();
        tAuthMap[finalUid] = {
          userId: finalUid,
          salt: tSalt,
          hash: tHash,
          encPassword: encryptStudentPassword(studentPassword, tSecret),
          admissionId: String(admRecord.id),
          linkedStudentId: "",
          name,
          cls,
          section,
          year: admYear,
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        await saveTenantStudentAuthMap(tEntry.id, tEntry.name, tAuthMap);
        return res.status(201).json({
          ok: true,
          admission: admRecord,
          studentUserId: finalUid
        });
      }
      const existingAuthMap = await resolveStudentAuthMap();
      const finalStudentUserId = generateUniqueStudentUserId(
        requestedUserId,
        admYear,
        cls,
        section,
        existingAuthMap
      );
      const { salt, hash } = hashPassword(studentPassword);
      const {
        studentPassword: _sp,
        confirmStudentPassword: _csp,
        password: _pw,
        salt: _s,
        hash: _h,
        ...sanitizedBody
      } = b;
      const preparedRecord = {
        ...sanitizedBody,
        id: typeof b.id === "string" ? b.id : `adm-${Date.now()}-${crypto2.randomUUID().slice(0, 6)}`,
        year: admYear,
        studentUserId: finalStudentUserId,
        name,
        cls,
        section,
        guardian,
        phone,
        address: typeof b.address === "string" && b.address.trim() ? b.address.trim() : typeof b.permanentAddress === "string" ? b.permanentAddress.trim() : "",
        date: typeof b.date === "string" ? b.date : (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
        status: "pending"
      };
      const sbCfg = getSupabaseConfig();
      let savedAdmission = null;
      if (sbCfg.configured) {
        const result = await createPublicAdmissionInSupabase(preparedRecord);
        if (result.ok && result.admission) {
          savedAdmission = result.admission;
        } else if (!result.schemaReady) {
          savedAdmission = null;
        } else {
          return res.status(500).json(result);
        }
      }
      if (!savedAdmission) {
        const {
          birthCertificateDataUrl,
          studentPhotoDataUrl,
          paymentReceiptDataUrl,
          ...restMeta
        } = preparedRecord;
        savedAdmission = {
          ...restMeta,
          birthCertificateUrl: typeof birthCertificateDataUrl === "string" && birthCertificateDataUrl ? birthCertificateDataUrl : String(preparedRecord.birthCertificateUrl || ""),
          studentPhotoUrl: typeof studentPhotoDataUrl === "string" && studentPhotoDataUrl ? studentPhotoDataUrl : String(preparedRecord.studentPhotoUrl || ""),
          paymentReceiptUrl: typeof paymentReceiptDataUrl === "string" && paymentReceiptDataUrl ? paymentReceiptDataUrl : String(preparedRecord.paymentReceiptUrl || "")
        };
      }
      const localStore = readLocalSchoolStore();
      localStore.admissions = [
        ...localStore.admissions.filter((x) => x.id !== savedAdmission.id),
        savedAdmission
      ];
      writeLocalSchoolStore(localStore);
      const sessionSecret = await resolveSessionSecret();
      existingAuthMap[finalStudentUserId] = {
        userId: finalStudentUserId,
        salt,
        hash,
        encPassword: encryptStudentPassword(studentPassword, sessionSecret),
        admissionId: String(savedAdmission.id || ""),
        linkedStudentId: "",
        name,
        cls,
        section,
        year: admYear,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      await persistStudentAuthMap(existingAuthMap);
      return res.json({
        ok: true,
        admission: savedAdmission
      });
    }
  );
  app2.get(
    "/api/school/bootstrap",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      const activeTenantId = getAuthTenantId(u);
      const isStudentUser = u.role === "student";
      const isMasterUser = isMasterAdminUser(u);
      if (activeTenantId !== DEFAULT_TENANT_ID) {
        const tEntry = await findTenantEntry(activeTenantId);
        if (!tEntry) {
          return res.status(404).json({ ok: false, message: "\u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u099F\u09BF \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
        }
        const tData = await loadTenantData(tEntry.id, tEntry, true);
        const siteCtrl2 = await resolveSiteBillingControl();
        if (isStudentUser) {
          const sid = String(u.linkedStudentId || "").trim();
          const rawStudents = Array.isArray(tData.students) ? tData.students : [];
          const ownStudents = sid ? rawStudents.filter((s) => String(s.id || "") === sid) : [];
          const rawCosts = Array.isArray(tData.studentCosts) ? tData.studentCosts : [];
          const ownCosts = sid ? rawCosts.filter((c) => String(c.studentId || "") === sid) : [];
          const rawPayHist = Array.isArray(tData.paymentHistory) ? tData.paymentHistory : [];
          const ownPayHist = sid ? rawPayHist.filter((p) => String(p.studentId || "") === sid) : [];
          const rawLoans = Array.isArray(tData.loans) ? tData.loans : [];
          const ownLoans = sid ? rawLoans.filter((l) => String(l.studentId || "") === sid) : [];
          const rawResults = tData.results && typeof tData.results === "object" ? tData.results : {};
          const ownResults = sid && rawResults[sid] ? { [sid]: rawResults[sid] } : {};
          return res.json({
            ok: true,
            schemaReady: true,
            tenant: sanitizePublicTenantSummary(tEntry),
            siteBillingControl: siteCtrl2,
            data: {
              ...tData,
              siteBillingControl: siteCtrl2,
              settings: scrubSettingsForRestricted(tData.settings),
              students: ownStudents,
              studentCosts: ownCosts,
              paymentHistory: ownPayHist,
              loans: ownLoans,
              results: ownResults,
              attendance: {},
              admissions: [],
              studentFeePayments: [],
              recruitmentApplications: []
            }
          });
        }
        const sessionSecret = await resolveSessionSecret();
        const tAuthMap = isMasterUser ? await loadTenantStudentAuthMap(tEntry.id) : {};
        const studentPasswords = isMasterUser ? buildAdminStudentPasswordsMap(tAuthMap, sessionSecret) : {};
        const staffAccounts2 = isMasterUser ? (await loadTenantStaffAccounts(tEntry.id)).map(
          (acc) => sanitizeStaffAccountForCaller(acc, u, sessionSecret)
        ) : [];
        return res.json({
          ok: true,
          schemaReady: true,
          tenant: sanitizePublicTenantSummary(tEntry),
          siteBillingControl: siteCtrl2,
          data: {
            ...tData,
            siteBillingControl: siteCtrl2,
            ...isMasterUser ? { studentPasswords, staffAccounts: staffAccounts2 } : {}
          }
        });
      }
      await ensureServer2026StudentsSeededOnce();
      const includeOfficeSensitive = Boolean(
        !isStudentUser && (u.isMasterAdmin || u.role === "master" || u.role === "developer" || u.role === "admin")
      );
      const snap = await loadFullSnapshot(includeOfficeSensitive);
      const siteCtrl = await resolveSiteBillingControl();
      if (snap.ok && snap.data) {
        if (isStudentUser) {
          const d = snap.data;
          const sid = String(u.linkedStudentId || "").trim();
          const rawStudents = Array.isArray(d.students) ? d.students : [];
          const ownStudents = sid ? rawStudents.filter((s) => String(s.id || "") === sid) : [];
          const rawCosts = Array.isArray(d.studentCosts) ? d.studentCosts : [];
          const ownCosts = sid ? rawCosts.filter((c) => String(c.studentId || "") === sid) : [];
          const rawPayHist = Array.isArray(d.paymentHistory) ? d.paymentHistory : [];
          const ownPayHist = sid ? rawPayHist.filter((p) => String(p.studentId || "") === sid) : [];
          const rawLoans = Array.isArray(d.loans) ? d.loans : [];
          const ownLoans = sid ? rawLoans.filter((l) => String(l.studentId || "") === sid) : [];
          const rawResults = d.results && typeof d.results === "object" ? d.results : {};
          const ownResults = sid && rawResults[sid] ? { [sid]: rawResults[sid] } : {};
          const { studentPasswords: _omitPasswords, ...safeData } = d;
          return res.json({
            ...snap,
            siteBillingControl: siteCtrl,
            data: {
              ...safeData,
              siteBillingControl: siteCtrl,
              settings: scrubSettingsForRestricted(safeData.settings),
              yearState: filterYearStateForUser(safeData.yearState, u),
              students: ownStudents,
              studentCosts: ownCosts,
              paymentHistory: ownPayHist,
              loans: ownLoans,
              results: ownResults,
              attendance: {},
              attendanceTimes: {},
              attendanceLeaveTimes: {},
              admissions: [],
              studentFeePayments: [],
              recruitmentApplications: []
            }
          });
        }
        if (isMasterUser) {
          const d = snap.data;
          await ensureSeededStudentAuthEntriesOnce({
            admissions: d.admissions,
            students: d.students,
            yearState: d.yearState
          });
          const authMap = await resolveStudentAuthMap();
          const sessionSecret = await resolveSessionSecret();
          const studentPasswords = buildAdminStudentPasswordsMap(authMap, sessionSecret);
          const dbRecs2 = Array.isArray(d.recruitmentApplications) ? d.recruitmentApplications : [];
          const resolvedRecs2 = dbRecs2.length > 0 ? dbRecs2 : await resolveRecruitmentApplications();
          const staffAccounts2 = (await resolveStaffAccounts()).map(
            (acc) => sanitizeStaffAccountForCaller(acc, u, sessionSecret)
          );
          const [devProf2, leaderProf2, siteBrand2] = await Promise.all([
            resolveDeveloperProfile(),
            resolveLeadershipProfiles(),
            resolveSiteBranding()
          ]);
          const mergedSettings = mergeDeveloperProfileIntoSettings(
            mergeSiteBrandingIntoSettings(mergeLeadershipIntoSettings(d.settings, leaderProf2), siteBrand2),
            devProf2
          );
          return res.json({
            ...snap,
            siteBillingControl: siteCtrl,
            data: {
              ...d,
              siteBillingControl: siteCtrl,
              settings: mergedSettings,
              ...devProf2 ? { developerProfile: devProf2 } : {},
              ...leaderProf2 ? { leadershipProfiles: leaderProf2 } : {},
              ...siteBrand2 ? { siteBranding: siteBrand2 } : {},
              studentPasswords,
              recruitmentApplications: resolvedRecs2,
              staffAccounts: staffAccounts2
            }
          });
        }
        const {
          studentPasswords: _omitStuPwd,
          staffAccounts: _omitStaffAcc,
          ...safeStaffD
        } = snap.data;
        const dbRecs = Array.isArray(safeStaffD.recruitmentApplications) ? safeStaffD.recruitmentApplications : [];
        const resolvedRecs = canViewAnyModule(u, ["recruitment"]) ? dbRecs.length > 0 ? dbRecs : await resolveRecruitmentApplications() : [];
        const allowStudents = canViewAnyModule(u, [
          "students",
          "attendance",
          "results",
          "exam-seat-plan",
          "fees",
          "library",
          "transport",
          "student-costs",
          "financial-accounts",
          "dashboard"
        ]);
        const allowFeesAndCosts = canViewAnyModule(u, ["students", "fees", "student-costs", "financial-accounts", "dashboard"]);
        const allowAdmissions = canViewAnyModule(u, ["admissions", "students"]);
        const allowFeeSubs = canViewAnyModule(u, ["fees", "admissions", "students", "student-costs"]);
        const allowEmployees = canViewAnyModule(u, [
          "employees",
          "office-attendance",
          "leaves",
          "payroll",
          "tasks",
          "recruitment",
          "financial-accounts"
        ]);
        const dashboardCounts = buildRestrictedDashboardCounts(u, {
          employees: safeStaffD.employees,
          admissions: safeStaffD.admissions,
          expenses: safeStaffD.expenses
        });
        const [devProf, leaderProf, siteBrand] = await Promise.all([
          resolveDeveloperProfile(),
          resolveLeadershipProfiles(),
          resolveSiteBranding()
        ]);
        return res.json({
          ...snap,
          siteBillingControl: siteCtrl,
          data: {
            ...safeStaffD,
            ...dashboardCounts ? { dashboardCounts } : {},
            siteBillingControl: siteCtrl,
            settings: mergeDeveloperProfileIntoSettings(
              mergeSiteBrandingIntoSettings(
                mergeLeadershipIntoSettings(
                  scrubSettingsForRestricted(safeStaffD.settings),
                  leaderProf
                ),
                siteBrand
              ),
              devProf
            ),
            ...devProf ? { developerProfile: devProf } : {},
            ...leaderProf ? { leadershipProfiles: leaderProf } : {},
            ...siteBrand ? { siteBranding: siteBrand } : {},
            yearState: filterYearStateForUser(safeStaffD.yearState, u),
            students: allowStudents ? safeStaffD.students : [],
            studentCosts: allowFeesAndCosts ? safeStaffD.studentCosts : [],
            paymentHistory: allowFeesAndCosts ? safeStaffD.paymentHistory : [],
            admissions: allowAdmissions ? safeStaffD.admissions : [],
            studentFeePayments: allowFeeSubs ? safeStaffD.studentFeePayments : [],
            recruitmentApplications: resolvedRecs,
            loans: canViewAnyModule(u, ["library"]) ? safeStaffD.loans : [],
            attendance: canViewAnyModule(u, ["attendance", "dashboard"]) ? safeStaffD.attendance : {},
            attendanceTimes: canViewAnyModule(u, ["attendance", "dashboard"]) ? safeStaffD.attendanceTimes : {},
            attendanceLeaveTimes: canViewAnyModule(u, ["attendance", "dashboard"]) ? safeStaffD.attendanceLeaveTimes : {},
            results: canViewAnyModule(u, ["results", "dashboard"]) ? safeStaffD.results : {},
            departments: canViewAnyModule(u, ["departments", "employees"]) ? safeStaffD.departments : [],
            employees: allowEmployees ? safeStaffD.employees : [],
            officeAttendance: canViewAnyModule(u, ["office-attendance"]) ? safeStaffD.officeAttendance : {},
            officeAttendanceTimes: canViewAnyModule(u, ["office-attendance"]) ? safeStaffD.officeAttendanceTimes : {},
            officeAttendanceLeaveTimes: canViewAnyModule(u, ["office-attendance"]) ? safeStaffD.officeAttendanceLeaveTimes : {},
            leaves: canViewAnyModule(u, ["leaves"]) ? safeStaffD.leaves : [],
            payroll: canViewAnyModule(u, ["payroll", "financial-accounts"]) ? safeStaffD.payroll : [],
            salaryAdvances: canViewAnyModule(u, ["payroll", "financial-accounts"]) ? safeStaffD.salaryAdvances || [] : [],
            tasks: canViewAnyModule(u, ["tasks"]) ? safeStaffD.tasks : [],
            expenses: canViewAnyModule(u, ["expenses", "financial-accounts"]) || canViewAnyModule(u, ["dashboard"]) && !Array.isArray(u.dashboardWidgets) ? safeStaffD.expenses : [],
            financialAccounts: canViewAnyModule(u, ["financial-accounts"]) ? safeStaffD.financialAccounts : [],
            officeDocs: canViewAnyModule(u, ["office-docs"]) ? safeStaffD.officeDocs : [],
            questionBank: canViewAnyModule(u, ["question-bank"]) ? safeStaffD.questionBank : []
          }
        });
      }
      const localStore = readLocalSchoolStore();
      const feePaymentsAll = await resolveStudentFeePayments();
      if (isStudentUser) {
        const sid = String(u.linkedStudentId || "").trim();
        const ownHist = sid ? enrichPaymentHistoryWithReceipts(
          localStore.paymentHistory.filter((p) => String(p.studentId || "") === sid),
          feePaymentsAll
        ) : [];
        return res.json({
          ok: true,
          configured: snap.configured,
          schemaReady: snap.schemaReady,
          siteBillingControl: siteCtrl,
          data: {
            siteBillingControl: siteCtrl,
            students: sid ? localStore.students.filter((s) => String(s.id || "") === sid) : [],
            studentCosts: sid ? localStore.studentCosts.filter((c) => String(c.studentId || "") === sid) : [],
            paymentHistory: ownHist,
            loans: [],
            results: {},
            attendance: {},
            attendanceTimes: {},
            attendanceLeaveTimes: {},
            admissions: [],
            studentFeePayments: [],
            recruitmentApplications: []
          }
        });
      }
      const allowFeeSubsLocal = isMasterUser || canViewAnyModule(u, ["fees", "admissions", "students", "student-costs"]);
      const feePayments = allowFeeSubsLocal ? feePaymentsAll : [];
      const recruitmentApplications = canViewAnyModule(u, ["recruitment"]) ? await resolveRecruitmentApplications() : [];
      let adminStudentPasswords;
      if (isMasterUser) {
        await ensureSeededStudentAuthEntriesOnce({
          admissions: localStore.admissions,
          students: localStore.students,
          yearState: localStore.yearState
        });
        const authMap = await resolveStudentAuthMap();
        const sessionSecret = await resolveSessionSecret();
        adminStudentPasswords = buildAdminStudentPasswordsMap(authMap, sessionSecret);
      }
      const enrichedLocalHistory = enrichPaymentHistoryWithReceipts(
        localStore.paymentHistory,
        feePaymentsAll
      );
      const staffSecret = isMasterUser ? await resolveSessionSecret() : "";
      const staffAccounts = isMasterUser ? (await resolveStaffAccounts()).map(
        (acc) => sanitizeStaffAccountForCaller(acc, u, staffSecret)
      ) : void 0;
      const allowStudentsLocal = isMasterUser || canViewAnyModule(u, [
        "students",
        "attendance",
        "results",
        "exam-seat-plan",
        "fees",
        "library",
        "transport",
        "student-costs",
        "financial-accounts",
        "dashboard"
      ]);
      const allowFeesLocal = isMasterUser || canViewAnyModule(u, ["students", "fees", "student-costs", "financial-accounts", "dashboard"]);
      const allowAdmissionsLocal = isMasterUser || canViewAnyModule(u, ["admissions", "students"]);
      const allowFinLocal = isMasterUser || canViewAnyModule(u, ["financial-accounts"]);
      const [devProfLocal, leaderProfLocal, siteBrandLocal] = await Promise.all([
        resolveDeveloperProfile(),
        resolveLeadershipProfiles(),
        resolveSiteBranding()
      ]);
      const localBaseSettings = localStore.settings && typeof localStore.settings === "object" && Object.keys(localStore.settings).length > 0 ? scrubSettingsForRestricted(localStore.settings) : void 0;
      const mergedLocalSettings = localBaseSettings || devProfLocal || leaderProfLocal || siteBrandLocal ? mergeDeveloperProfileIntoSettings(
        mergeSiteBrandingIntoSettings(
          mergeLeadershipIntoSettings(localBaseSettings || {}, leaderProfLocal),
          siteBrandLocal
        ),
        devProfLocal
      ) : void 0;
      const dashboardCountsLocal = buildRestrictedDashboardCounts(u, {
        employees: localStore.employees,
        admissions: localStore.admissions,
        expenses: localStore.expenses
      });
      return res.json({
        ok: true,
        configured: snap.configured,
        schemaReady: snap.schemaReady,
        siteBillingControl: siteCtrl,
        data: {
          siteBillingControl: siteCtrl,
          ...dashboardCountsLocal ? { dashboardCounts: dashboardCountsLocal } : {},
          ...mergedLocalSettings ? { settings: mergedLocalSettings } : {},
          ...Array.isArray(localStore.classes) ? { classes: localStore.classes } : {},
          ...Array.isArray(localStore.subjects) ? { subjects: localStore.subjects } : {},
          ...Array.isArray(localStore.teachers) ? { teachers: localStore.teachers } : {},
          ...Array.isArray(localStore.notices) ? { notices: localStore.notices } : {},
          ...Array.isArray(localStore.books) ? { books: localStore.books } : {},
          ...Array.isArray(localStore.routes) ? { routes: localStore.routes } : {},
          ...Array.isArray(localStore.costTypes) ? { costTypes: localStore.costTypes } : {},
          ...localStore.attendance ? { attendance: localStore.attendance } : {},
          ...localStore.attendanceTimes ? { attendanceTimes: localStore.attendanceTimes } : {},
          ...localStore.attendanceLeaveTimes ? { attendanceLeaveTimes: localStore.attendanceLeaveTimes } : {},
          ...localStore.results && Object.keys(localStore.results).length ? { results: localStore.results } : {},
          ...Array.isArray(localStore.loans) ? { loans: localStore.loans } : {},
          ...Array.isArray(localStore.departments) ? { departments: localStore.departments } : {},
          ...Array.isArray(localStore.employees) ? { employees: localStore.employees } : {},
          ...localStore.officeAttendance ? { officeAttendance: localStore.officeAttendance } : {},
          ...localStore.officeAttendanceTimes ? { officeAttendanceTimes: localStore.officeAttendanceTimes } : {},
          ...localStore.officeAttendanceLeaveTimes ? { officeAttendanceLeaveTimes: localStore.officeAttendanceLeaveTimes } : {},
          ...Array.isArray(localStore.leaves) ? { leaves: localStore.leaves } : {},
          ...Array.isArray(localStore.payroll) ? { payroll: localStore.payroll } : {},
          ...Array.isArray(localStore.salaryAdvances) ? { salaryAdvances: localStore.salaryAdvances } : {},
          ...Array.isArray(localStore.tasks) ? { tasks: localStore.tasks } : {},
          ...Array.isArray(localStore.expenses) ? { expenses: localStore.expenses } : {},
          ...Array.isArray(localStore.officeDocs) ? { officeDocs: localStore.officeDocs } : {},
          ...Array.isArray(localStore.media) ? { media: localStore.media } : {},
          ...localStore.routine ? { routine: localStore.routine } : {},
          ...Array.isArray(localStore.homework) ? { homework: localStore.homework } : {},
          ...Array.isArray(localStore.questionBank) ? { questionBank: localStore.questionBank } : {},
          ...Array.isArray(localStore.circulars) ? { circulars: localStore.circulars } : {},
          ...Array.isArray(localStore.achievements) ? { achievements: localStore.achievements } : {},
          admissions: allowAdmissionsLocal ? localStore.admissions : [],
          students: allowStudentsLocal ? localStore.students : [],
          studentCosts: allowFeesLocal ? localStore.studentCosts : [],
          paymentHistory: allowFeesLocal ? enrichedLocalHistory : [],
          financialAccounts: allowFinLocal ? Array.isArray(localStore.financialAccounts) ? localStore.financialAccounts : [] : [],
          studentFeePayments: feePayments,
          ...devProfLocal ? { developerProfile: devProfLocal } : {},
          ...leaderProfLocal ? { leadershipProfiles: leaderProfLocal } : {},
          ...siteBrandLocal ? { siteBranding: siteBrandLocal } : {},
          ...canViewAnyModule(u, ["recruitment"]) ? { recruitmentApplications } : {},
          ...adminStudentPasswords ? { studentPasswords: adminStudentPasswords } : {},
          ...staffAccounts ? { staffAccounts } : {},
          ...localStore.yearState ? { yearState: filterYearStateForUser(localStore.yearState, u) } : {}
        }
      });
    }
  );
  app2.post(
    "/api/school/student-credentials",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !isMasterAdminUser(u) && !canEditAnyModule(u, ["students"])) {
        return res.status(403).json({
          ok: false,
          message: "\u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8\u09C7\u09B0 \u098F\u09A1\u09BF\u099F \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u0986\u09AA\u09A8\u09BE\u09B0 \u09A8\u09C7\u0987\u0964"
        });
      }
      const b = req.body || {};
      const studentUserId = typeof b.studentUserId === "string" ? b.studentUserId.trim().toUpperCase() : "";
      const newPassword = typeof b.newPassword === "string" ? b.newPassword : "";
      if (!studentUserId || !/^[A-Z0-9_-]{3,40}$/.test(studentUserId)) {
        return res.status(400).json({
          ok: false,
          message: "\u09B8\u09A0\u09BF\u0995 \u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u0987\u0989\u099C\u09BE\u09B0 \u0986\u0987\u09A1\u09BF \u09A6\u09BF\u09A8\u0964"
        });
      }
      if (!newPassword || newPassword.length < 4 || newPassword.length > 128) {
        return res.status(400).json({
          ok: false,
          message: "\u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0995\u09AE\u09AA\u0995\u09CD\u09B7\u09C7 \u09EA \u0985\u0995\u09CD\u09B7\u09B0\u09C7\u09B0 \u09B9\u09A4\u09C7 \u09B9\u09AC\u09C7\u0964"
        });
      }
      const credTenantId = getAuthTenantId(u);
      const authMap = await resolveStudentAuthMapForTenant(credTenantId);
      const prev = authMap[studentUserId];
      const { salt, hash } = await hashPasswordAsync(newPassword);
      const sessionSecret = await resolveSessionSecret();
      const admissionId = typeof b.admissionId === "string" && b.admissionId.trim() ? b.admissionId.trim() : prev?.admissionId || "";
      const linkedStudentId = typeof b.linkedStudentId === "string" && b.linkedStudentId.trim() ? b.linkedStudentId.trim() : prev?.linkedStudentId || "";
      authMap[studentUserId] = {
        userId: studentUserId,
        salt,
        hash,
        encPassword: encryptStudentPassword(newPassword, sessionSecret),
        admissionId,
        linkedStudentId,
        name: typeof b.name === "string" && b.name.trim() ? b.name.trim().slice(0, 140) : prev?.name || "",
        cls: typeof b.cls === "string" && b.cls.trim() ? b.cls.trim().slice(0, 60) : prev?.cls || "",
        section: typeof b.section === "string" && b.section.trim() ? b.section.trim().slice(0, 40) : prev?.section || "\u0995",
        year: typeof b.year === "string" && b.year.trim() ? b.year.trim().slice(0, 20) : prev?.year || "2026",
        directActive: !admissionId ? b.directActive !== false : Boolean(prev?.directActive),
        createdAt: prev?.createdAt || (/* @__PURE__ */ new Date()).toISOString()
      };
      await persistStudentAuthMapForTenant(credTenantId, authMap);
      return res.json({
        ok: true,
        userId: studentUserId
      });
    }
  );
  app2.patch(
    "/api/school/student-credentials/:userId",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !isMasterAdminUser(u) && !canEditAnyModule(u, ["students"])) {
        return res.status(403).json({
          ok: false,
          message: "\u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u09A4\u09A5\u09CD\u09AF \u09AC\u09BE \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u09AE\u09CD\u09AA\u09BE\u09A6\u09A8\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u0986\u09AA\u09A8\u09BE\u09B0 \u09A8\u09C7\u0987\u0964"
        });
      }
      const studentUserId = String(req.params.userId || "").trim().toUpperCase();
      if (!studentUserId || !/^[A-Z0-9_-]{3,40}$/.test(studentUserId)) {
        return res.status(400).json({ ok: false, message: "\u09B8\u09A0\u09BF\u0995 \u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u0987\u0989\u099C\u09BE\u09B0 \u0986\u0987\u09A1\u09BF \u09A6\u09BF\u09A8\u0964" });
      }
      const patchTenantId = getAuthTenantId(u);
      const authMap = await resolveStudentAuthMapForTenant(patchTenantId);
      const prev = authMap[studentUserId];
      if (!prev) {
        return res.status(404).json({ ok: false, message: "\u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u0985\u09CD\u09AF\u09BE\u0995\u09BE\u0989\u09A8\u09CD\u099F\u099F\u09BF \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
      }
      const b = req.body || {};
      const rawNewUserId = typeof b.newUserId === "string" ? b.newUserId.trim().toUpperCase() : studentUserId;
      if (!rawNewUserId || !/^[A-Z0-9_-]{3,40}$/.test(rawNewUserId)) {
        return res.status(400).json({ ok: false, message: "\u09A8\u09A4\u09C1\u09A8 \u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u0987\u0989\u099C\u09BE\u09B0 \u0986\u0987\u09A1\u09BF\u099F\u09BF \u09B8\u09A0\u09BF\u0995 \u09A8\u09DF (\u09E9-\u09EA\u09E6 \u0985\u0995\u09CD\u09B7\u09B0, A-Z/0-9/_/-)\u0964" });
      }
      if (rawNewUserId !== studentUserId && authMap[rawNewUserId]) {
        return res.status(409).json({
          ok: false,
          message: `${rawNewUserId} \u0987\u0989\u099C\u09BE\u09B0 \u0986\u0987\u09A1\u09BF \u09A6\u09BF\u09DF\u09C7 \u0987\u09A4\u09BF\u09AE\u09A7\u09CD\u09AF\u09C7\u0987 \u0985\u09A8\u09CD\u09AF \u0985\u09CD\u09AF\u09BE\u0995\u09BE\u0989\u09A8\u09CD\u099F \u09B0\u09DF\u09C7\u099B\u09C7\u0964`
        });
      }
      const newPassword = typeof b.newPassword === "string" ? b.newPassword : "";
      let salt = prev.salt;
      let hash = prev.hash;
      let encPassword = prev.encPassword;
      if (newPassword) {
        if (newPassword.length < 4 || newPassword.length > 128) {
          return res.status(400).json({
            ok: false,
            message: "\u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0995\u09AE\u09AA\u0995\u09CD\u09B7\u09C7 \u09EA \u0985\u0995\u09CD\u09B7\u09B0\u09C7\u09B0 \u09B9\u09A4\u09C7 \u09B9\u09AC\u09C7\u0964"
          });
        }
        const cred = await hashPasswordAsync(newPassword);
        salt = cred.salt;
        hash = cred.hash;
        const sessionSecret = await resolveSessionSecret();
        encPassword = encryptStudentPassword(newPassword, sessionSecret);
      }
      const updatedEntry = {
        ...prev,
        userId: rawNewUserId,
        salt,
        hash,
        encPassword,
        name: typeof b.name === "string" && b.name.trim() ? b.name.trim().slice(0, 140) : prev.name,
        cls: typeof b.cls === "string" && b.cls.trim() ? b.cls.trim().slice(0, 60) : prev.cls,
        section: typeof b.section === "string" && b.section.trim() ? b.section.trim().slice(0, 40) : prev.section,
        year: typeof b.year === "string" && b.year.trim() ? b.year.trim().slice(0, 20) : prev.year
      };
      if (rawNewUserId !== studentUserId) {
        delete authMap[studentUserId];
      }
      authMap[rawNewUserId] = updatedEntry;
      await persistStudentAuthMapForTenant(patchTenantId, authMap);
      if (rawNewUserId !== studentUserId && patchTenantId === DEFAULT_TENANT_ID) {
        try {
          const localStore = readLocalSchoolStore();
          let localDirty = false;
          for (const adm of localStore.admissions) {
            if (prev.admissionId && String(adm.id || "") === prev.admissionId || String(adm.studentUserId || "").trim().toUpperCase() === studentUserId) {
              adm.studentUserId = rawNewUserId;
              localDirty = true;
            }
          }
          for (const stu of localStore.students) {
            if (prev.linkedStudentId && String(stu.id || "") === prev.linkedStudentId || String(stu.studentUserId || "").trim().toUpperCase() === studentUserId) {
              stu.studentUserId = rawNewUserId;
              localDirty = true;
            }
          }
          if (localDirty) writeLocalSchoolStore(localStore);
        } catch {
        }
        await renameStudentUserIdInSupabase(studentUserId, rawNewUserId, prev.admissionId);
      }
      return res.json({ ok: true, userId: rawNewUserId, oldUserId: studentUserId });
    }
  );
  app2.delete(
    "/api/school/student-credentials/:userId",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !isMasterAdminUser(u)) {
        return res.status(403).json({
          ok: false,
          message: "\u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u09B2\u0997\u0987\u09A8 \u0985\u09CD\u09AF\u09BE\u0995\u09BE\u0989\u09A8\u09CD\u099F \u09AE\u09C1\u099B\u09C7 \u09AB\u09C7\u09B2\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09A8\u09C7\u0987\u0964"
        });
      }
      const studentUserId = String(req.params.userId || "").trim().toUpperCase();
      if (!studentUserId) {
        return res.status(400).json({ ok: false, message: "\u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u0987\u0989\u099C\u09BE\u09B0 \u0986\u0987\u09A1\u09BF \u09A6\u09BF\u09A8\u0964" });
      }
      const delTenantId = getAuthTenantId(u);
      const authMap = await resolveStudentAuthMapForTenant(delTenantId);
      if (!authMap[studentUserId]) {
        return res.status(404).json({ ok: false, message: "\u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u0985\u09CD\u09AF\u09BE\u0995\u09BE\u0989\u09A8\u09CD\u099F\u099F\u09BF \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
      }
      delete authMap[studentUserId];
      await persistStudentAuthMapForTenant(delTenantId, authMap);
      return res.json({ ok: true, userId: studentUserId });
    }
  );
  app2.post(
    "/api/school/sync",
    requireAuth,
    express.json({ limit: "15mb" }),
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student") {
        return res.status(403).json({
          ok: false,
          message: "\u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u0985\u09CD\u09AF\u09BE\u0995\u09BE\u0989\u09A8\u09CD\u099F \u09A5\u09C7\u0995\u09C7 \u09A1\u09C7\u099F\u09BE \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8 \u0985\u09A8\u09C1\u09AE\u09CB\u09A6\u09BF\u09A4 \u09A8\u09AF\u09BC\u0964"
        });
      }
      const changes = req.body?.changes && typeof req.body.changes === "object" ? req.body.changes : {};
      const removals = req.body?.removals && typeof req.body.removals === "object" ? req.body.removals : {};
      const isMasterUser = isMasterAdminUser(u);
      const authoritativeDev = await resolveDeveloperProfile();
      const baselineDev = authoritativeDev || DEFAULT_DEV_PROFILE;
      let allowedEditSlices;
      let allowedDeleteSlices;
      if (!isMasterUser) {
        const perms = computeStaffAllowedSyncSlices(u);
        allowedEditSlices = perms.allowedEditSlices;
        allowedDeleteSlices = perms.allowedDeleteSlices;
        for (const sliceKey of Object.keys(changes)) {
          if (changes[sliceKey] === void 0) continue;
          const mods = SYNC_SLICE_TO_MODULES[sliceKey];
          if (!mods || !canEditAnyModule(u, mods)) {
            return res.status(403).json({
              ok: false,
              message: "\u098F\u0987 \u0985\u0982\u09B6\u09C7\u09B0 \u09A4\u09A5\u09CD\u09AF \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8 \u09AC\u09BE \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u0986\u09AA\u09A8\u09BE\u09B0 \u09A8\u09C7\u0987\u0964"
            });
          }
        }
        for (const sliceKey of Object.keys(removals)) {
          const remArr = removals[sliceKey];
          if (!Array.isArray(remArr) || remArr.length === 0) continue;
          const mods = SYNC_SLICE_TO_MODULES[sliceKey];
          if (!mods || !canDeleteAnyModule(u, mods)) {
            return res.status(403).json({
              ok: false,
              message: "\u098F\u0987 \u0985\u0982\u09B6\u09C7\u09B0 \u09A4\u09A5\u09CD\u09AF \u09AE\u09C1\u099B\u09C7 \u09AB\u09C7\u09B2\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u0986\u09AA\u09A8\u09BE\u09B0 \u09A8\u09C7\u0987\u0964"
            });
          }
        }
        if (findUnauthorizedDevKeyChange(changes.settings, baselineDev)) {
          return res.status(403).json({
            ok: false,
            message: "\u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09C7\u09B0 \u09A4\u09A5\u09CD\u09AF \u0993 \u099B\u09AC\u09BF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0 \u09AA\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2 \u09A5\u09C7\u0995\u09C7 \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AC\u09BE \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8/\u09AE\u09C1\u099B\u09A4\u09C7 \u09AA\u09BE\u09B0\u09AC\u09C7\u09A8\u0964"
          });
        }
        const ysObj = changes.yearState && typeof changes.yearState === "object" ? changes.yearState : null;
        if (ysObj?.yearSnapshots && typeof ysObj.yearSnapshots === "object" && !Array.isArray(ysObj.yearSnapshots)) {
          for (const snapVal of Object.values(ysObj.yearSnapshots)) {
            if (snapVal && typeof snapVal === "object" && !Array.isArray(snapVal)) {
              const badKey = findUnauthorizedDevKeyChange(snapVal.settings, baselineDev);
              if (badKey) {
                return res.status(403).json({
                  ok: false,
                  message: "\u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09C7\u09B0 \u09A4\u09A5\u09CD\u09AF \u0993 \u099B\u09AC\u09BF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0 \u09AA\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2 \u09A5\u09C7\u0995\u09C7 \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AC\u09BE \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8/\u09AE\u09C1\u099B\u09A4\u09C7 \u09AA\u09BE\u09B0\u09AC\u09C7\u09A8\u0964"
                });
              }
            }
          }
        }
      }
      const syncTenantId = getAuthTenantId(u);
      if (syncTenantId !== DEFAULT_TENANT_ID) {
        const tEntry = await findTenantEntry(syncTenantId);
        if (!tEntry) {
          return res.status(404).json({ ok: false, message: "\u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u099F\u09BF \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
        }
        if (tEntry.status === "suspended" && !isPlatformOwnerUser(u)) {
          return res.status(403).json({
            ok: false,
            message: "\u098F\u0987 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u099F\u09BF\u09B0 \u0985\u09CD\u09AF\u09BE\u0995\u09BE\u0989\u09A8\u09CD\u099F\u099F\u09BF \u09B8\u09BE\u09AE\u09DF\u09BF\u0995\u09AD\u09BE\u09AC\u09C7 \u09B8\u09CD\u09A5\u0997\u09BF\u09A4 \u09B0\u09DF\u09C7\u099B\u09C7\u0964 \u09A1\u09C7\u099F\u09BE \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8 \u0995\u09B0\u09BE \u09AF\u09BE\u09AC\u09C7 \u09A8\u09BE\u0964"
          });
        }
        const existingData = await loadTenantData(tEntry.id, tEntry, true);
        const merged = applyTenantSyncChanges(existingData, changes, removals, allowedEditSlices, allowedDeleteSlices);
        const saved = await saveTenantData(tEntry.id, tEntry.name, merged);
        if (!saved) {
          return res.status(500).json({ ok: false, message: "\u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u09C7\u09B0 \u09A1\u09C7\u099F\u09BE \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
        }
        return res.json({ ok: true, tenantId: tEntry.id, offlineLocal: !getSupabaseConfig().configured });
      }
      if ((isMasterUser || allowedEditSlices?.has("settings")) && changes.settings && typeof changes.settings === "object") {
        let sObj = changes.settings;
        if (LEADERSHIP_PROFILE_KEYS.some((k) => k in sObj)) {
          const existingLeader = await resolveLeadershipProfiles();
          const savedLeader = await persistLeadershipProfiles(sObj, existingLeader);
          sObj = { ...sObj, ...savedLeader };
        }
        if (SITE_BRANDING_KEYS.some((k) => k in sObj)) {
          const existingBrand = await resolveSiteBranding();
          const savedBrand = await persistSiteBranding(sObj, existingBrand);
          sObj = { ...sObj, ...savedBrand };
        }
        changes.settings = sObj;
      }
      if (authoritativeDev) {
        if (changes.settings && typeof changes.settings === "object") {
          changes.settings = mergeDeveloperProfileIntoSettings(changes.settings, authoritativeDev);
        }
        if (changes.yearState && typeof changes.yearState === "object") {
          changes.yearState = enforceDevProfileOnYearState(changes.yearState, authoritativeDev);
        }
      }
      const localStore = readLocalSchoolStore();
      if (Array.isArray(removals.admissions) && removals.admissions.length) {
        const remSet = new Set(removals.admissions.map((x) => String(x || "")));
        localStore.admissions = localStore.admissions.filter((a) => !remSet.has(String(a.id || "")));
        const authMap = await resolveStudentAuthMap();
        let authChanged = false;
        for (const [k, v] of Object.entries(authMap)) {
          if (v && remSet.has(v.admissionId)) {
            delete authMap[k];
            authChanged = true;
          }
        }
        if (authChanged) {
          writeJsonFile(STUDENT_AUTH_FILE, authMap);
        }
      }
      if (Array.isArray(changes.admissions)) {
        const incoming = changes.admissions;
        const byId = /* @__PURE__ */ new Map();
        for (const a of localStore.admissions) {
          if (a && a.id) byId.set(String(a.id), a);
        }
        const authMap = readJsonFile(STUDENT_AUTH_FILE, {});
        let authDirty = false;
        for (const r of incoming) {
          const id = String(r.id || "").trim();
          if (!id) continue;
          const prev = byId.get(id) || {};
          byId.set(id, { ...prev, ...r });
          const suid = String(r.studentUserId || prev.studentUserId || "").trim().toUpperCase();
          if (suid && authMap[suid]) {
            authMap[suid] = {
              ...authMap[suid],
              linkedStudentId: String(r.linkedStudentId || authMap[suid].linkedStudentId || ""),
              name: String(r.name || authMap[suid].name || ""),
              cls: String(r.cls || authMap[suid].cls || ""),
              section: String(r.section || authMap[suid].section || ""),
              year: String(r.year || authMap[suid].year || "")
            };
            authDirty = true;
          }
        }
        localStore.admissions = Array.from(byId.values());
        if (authDirty) writeJsonFile(STUDENT_AUTH_FILE, authMap);
      }
      if (Array.isArray(changes.students)) {
        const byId = /* @__PURE__ */ new Map();
        for (const s of localStore.students) {
          if (s && s.id) byId.set(String(s.id), s);
        }
        for (const s of changes.students) {
          if (s && s.id) byId.set(String(s.id), { ...byId.get(String(s.id)) || {}, ...s });
        }
        localStore.students = Array.from(byId.values());
      }
      if (Array.isArray(removals.students) && removals.students.length) {
        const remSet = new Set(removals.students.map(String));
        localStore.students = localStore.students.filter((s) => !remSet.has(String(s.id || "")));
      }
      if (Array.isArray(removals.studentCosts) && removals.studentCosts.length) {
        const remSet = new Set(removals.studentCosts.map(String));
        localStore.studentCosts = localStore.studentCosts.filter((c) => !remSet.has(String(c.id || "")));
      }
      if (Array.isArray(changes.studentCosts)) {
        const byId = /* @__PURE__ */ new Map();
        for (const c of localStore.studentCosts) {
          if (c && c.id) byId.set(String(c.id), c);
        }
        for (const c of changes.studentCosts) {
          if (c && c.id) byId.set(String(c.id), { ...byId.get(String(c.id)) || {}, ...c });
        }
        localStore.studentCosts = Array.from(byId.values());
      }
      if (Array.isArray(removals.paymentHistory) && removals.paymentHistory.length) {
        const remSet = new Set(removals.paymentHistory.map(String));
        localStore.paymentHistory = localStore.paymentHistory.filter((p) => !remSet.has(String(p.id || "")));
      }
      if (Array.isArray(changes.paymentHistory)) {
        const byId = /* @__PURE__ */ new Map();
        for (const p of localStore.paymentHistory) {
          if (p && p.id) byId.set(String(p.id), p);
        }
        for (const p of changes.paymentHistory) {
          if (p && p.id) byId.set(String(p.id), p);
        }
        localStore.paymentHistory = Array.from(byId.values());
      }
      if ((isMasterUser || allowedEditSlices?.has("settings")) && changes.settings && typeof changes.settings === "object" && !Array.isArray(changes.settings)) {
        const cleanSetForLocal = scrubSettingsForRestricted(changes.settings);
        localStore.settings = {
          ...localStore.settings && typeof localStore.settings === "object" ? localStore.settings : {},
          ...cleanSetForLocal
        };
        if ((!isMasterUser || !(changes.yearState && typeof changes.yearState === "object")) && localStore.yearState && typeof localStore.yearState === "object") {
          const ys = { ...localStore.yearState };
          if (ys.yearSnapshots && typeof ys.yearSnapshots === "object" && !Array.isArray(ys.yearSnapshots)) {
            const nextSnaps = { ...ys.yearSnapshots };
            for (const [yr, snap] of Object.entries(nextSnaps)) {
              if (snap && typeof snap === "object" && !Array.isArray(snap)) {
                const sr = snap;
                const prevSet = sr.settings && typeof sr.settings === "object" && !Array.isArray(sr.settings) ? sr.settings : {};
                nextSnaps[yr] = { ...sr, settings: { ...prevSet, ...cleanSetForLocal } };
              }
            }
            ys.yearSnapshots = nextSnaps;
            localStore.yearState = ys;
          }
        }
      }
      if (Array.isArray(removals.classes) && removals.classes.length) {
        const remSet = new Set(removals.classes.map(String));
        if (Array.isArray(localStore.classes)) {
          localStore.classes = localStore.classes.filter((c) => !remSet.has(String(c?.id || "")));
        }
        localStore.seed2026Done = true;
      }
      if (Array.isArray(changes.classes)) {
        localStore.classes = changes.classes;
      }
      const mirrorLocalArraySlice = (key) => {
        const remIds = Array.isArray(removals[key]) ? removals[key].map(String) : [];
        const inc = Array.isArray(changes[key]) ? changes[key] : null;
        if (remIds.length && Array.isArray(localStore[key])) {
          const remSet = new Set(remIds);
          localStore[key] = (localStore[key] || []).filter((x) => !remSet.has(String(x?.id || "")));
        }
        if (inc) {
          localStore[key] = inc;
        }
      };
      for (const arrKey of [
        "subjects",
        "teachers",
        "notices",
        "books",
        "routes",
        "costTypes",
        "loans",
        "departments",
        "employees",
        "leaves",
        "payroll",
        "salaryAdvances",
        "tasks",
        "expenses",
        "officeDocs",
        "media",
        "homework",
        "questionBank",
        "circulars",
        "achievements"
      ]) {
        mirrorLocalArraySlice(arrKey);
      }
      if (changes.attendance && typeof changes.attendance === "object" && !Array.isArray(changes.attendance)) {
        localStore.attendance = changes.attendance;
      }
      if (changes.attendanceTimes && typeof changes.attendanceTimes === "object" && !Array.isArray(changes.attendanceTimes)) {
        localStore.attendanceTimes = changes.attendanceTimes;
      }
      if (changes.attendanceLeaveTimes && typeof changes.attendanceLeaveTimes === "object" && !Array.isArray(changes.attendanceLeaveTimes)) {
        localStore.attendanceLeaveTimes = changes.attendanceLeaveTimes;
      }
      if (changes.results && typeof changes.results === "object" && !Array.isArray(changes.results)) {
        localStore.results = changes.results;
      }
      if (changes.officeAttendance && typeof changes.officeAttendance === "object" && !Array.isArray(changes.officeAttendance)) {
        localStore.officeAttendance = changes.officeAttendance;
      }
      if (changes.officeAttendanceTimes && typeof changes.officeAttendanceTimes === "object" && !Array.isArray(changes.officeAttendanceTimes)) {
        localStore.officeAttendanceTimes = changes.officeAttendanceTimes;
      }
      if (changes.officeAttendanceLeaveTimes && typeof changes.officeAttendanceLeaveTimes === "object" && !Array.isArray(changes.officeAttendanceLeaveTimes)) {
        localStore.officeAttendanceLeaveTimes = changes.officeAttendanceLeaveTimes;
      }
      if (changes.routine && typeof changes.routine === "object" && !Array.isArray(changes.routine)) {
        localStore.routine = changes.routine;
      }
      if (isMasterUser && changes.yearState && typeof changes.yearState === "object") {
        const ys = changes.yearState;
        localStore.yearState = ys;
        const activeYr = String(ys.activeYear || "").trim();
        const snaps = ys.yearSnapshots && typeof ys.yearSnapshots === "object" ? ys.yearSnapshots : {};
        const snap2026 = snaps["2026"];
        if (snap2026 && (snap2026.seed2026Done === true || snap2026._userModified2026 === true)) {
          localStore.seed2026Done = true;
        }
        const activeSnap = activeYr ? snaps[activeYr] : void 0;
        if (activeSnap?.settings && typeof activeSnap.settings === "object" && !Array.isArray(activeSnap.settings)) {
          localStore.settings = {
            ...localStore.settings && typeof localStore.settings === "object" ? localStore.settings : {},
            ...activeSnap.settings
          };
        }
        if (activeSnap && Array.isArray(activeSnap.classes) && !Array.isArray(changes.classes)) {
          localStore.classes = activeSnap.classes;
        }
        if (activeSnap && Array.isArray(activeSnap.subjects) && !Array.isArray(changes.subjects)) {
          localStore.subjects = activeSnap.subjects;
        }
        if (activeSnap && Array.isArray(activeSnap.paymentHistory) && activeSnap.paymentHistory.length === 0 && !Array.isArray(changes.paymentHistory)) {
          localStore.paymentHistory = [];
        }
        if (activeSnap && Array.isArray(activeSnap.students) && activeSnap.students.length === 0 && !Array.isArray(changes.students)) {
          localStore.students = [];
          localStore.studentCosts = [];
        }
      }
      if (Array.isArray(changes.financialAccounts)) {
        const allowDeleteFin = isMasterUser || Boolean(allowedDeleteSlices?.has("financialAccounts"));
        const prevFin = Array.isArray(localStore.financialAccounts) ? localStore.financialAccounts : [];
        let nextFin = changes.financialAccounts.filter(
          (x) => x && typeof x === "object" && x.id && x.title
        );
        if (!allowDeleteFin) {
          const nextIds = new Set(nextFin.map((x) => String(x.id)));
          for (const prevItem of prevFin) {
            const pid = String(prevItem?.id || "");
            if (pid && !nextIds.has(pid)) {
              nextFin.push(prevItem);
              nextIds.add(pid);
            }
          }
        }
        localStore.financialAccounts = nextFin;
      }
      if (Array.isArray(changes.studentFeePayments)) {
        const allowDeleteFee = isMasterUser || Boolean(allowedDeleteSlices?.has("studentFeePayments"));
        const prevPays = readJsonFile(STUDENT_FEE_PAYMENTS_FILE, []);
        let nextPays = changes.studentFeePayments.filter(
          (x) => x && typeof x === "object" && x.id
        );
        if (!allowDeleteFee && Array.isArray(prevPays)) {
          const nextIds = new Set(nextPays.map((x) => String(x.id)));
          for (const prevItem of prevPays) {
            const pid = String(prevItem?.id || "");
            if (pid && !nextIds.has(pid)) {
              nextPays.push(prevItem);
              nextIds.add(pid);
            }
          }
        }
        await persistStudentFeePayments(nextPays);
      }
      writeLocalSchoolStore(localStore);
      const sbCfg = getSupabaseConfig();
      if (!sbCfg.configured) {
        broadcastSchoolUpdate("sync", Object.keys(changes));
        return res.json({ ok: true, schemaReady: false, offlineLocal: true, touchedTables: Object.keys(changes) });
      }
      const result = await syncSlicesToSupabase(changes, removals, {
        isMaster: isMasterUser,
        allowedEditSlices,
        allowedDeleteSlices
      });
      if (!result.ok) {
        return res.status(result.schemaReady ? 500 : 503).json(result);
      }
      return res.json(result);
    }
  );
  app2.get(
    "/api/student/profile",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (u.role !== "student") {
        return res.status(403).json({
          ok: false,
          message: "\u098F\u0987 \u09A4\u09A5\u09CD\u09AF \u09B6\u09C1\u09A7\u09C1 \u09B2\u0997\u0987\u09A8\u0995\u09C3\u09A4 \u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0\u09B0 \u099C\u09A8\u09CD\u09AF\u0964"
        });
      }
      const authMap = await resolveStudentAuthMap();
      const cred = authMap[u.id.trim().toUpperCase()];
      const admissionId = u.admissionId || cred?.admissionId || "";
      const linkedStudentId = u.linkedStudentId || cred?.linkedStudentId || "";
      if (getSupabaseConfig().configured && admissionId) {
        const bundle = await loadStudentScopedBundleFromSupabase({
          admissionId,
          linkedStudentId,
          studentUserId: u.id
        });
        if (bundle && bundle.admission) {
          if (String(bundle.admission.status || "") !== "approved") {
            return res.status(403).json({
              ok: false,
              message: "\u0986\u09AA\u09A8\u09BE\u09B0 \u09AD\u09B0\u09CD\u09A4\u09BF \u0986\u09AC\u09C7\u09A6\u09A8 \u098F\u0996\u09A8\u09CB \u0985\u09A8\u09C1\u09AE\u09CB\u09A6\u09BF\u09A4 \u09A8\u09AF\u09BC\u0964"
            });
          }
          return res.json({ ok: true, profile: bundle });
        }
      }
      const localStore = readLocalSchoolStore();
      const activeIds = new Set(localStore.students.map((s) => String(s.id || "")));
      const matchingAdms = localStore.admissions.filter(
        (a) => String(a.status || "") === "approved" && (admissionId && String(a.id || "") === admissionId || String(a.studentUserId || "").trim().toUpperCase() === u.id.trim().toUpperCase())
      );
      const adm = matchingAdms.find((a) => activeIds.has(String(a.linkedStudentId || ""))) || matchingAdms.slice().sort((a, b) => Number(b.year || 0) - Number(a.year || 0))[0] || (cred?.directActive ? {
        id: cred.admissionId || "",
        studentUserId: cred.userId,
        name: cred.name || cred.userId,
        cls: cred.cls || "",
        section: cred.section || "\u0995",
        year: cred.year || "2026",
        status: "approved"
      } : null);
      if (!adm || String(adm.status || "") !== "approved") {
        return res.status(403).json({
          ok: false,
          message: "\u0986\u09AA\u09A8\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09CB\u09A6\u09BF\u09A4 \u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u09AA\u09CD\u09B0\u09CB\u09AB\u09BE\u0987\u09B2 \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF\u0964"
        });
      }
      const sid = String(adm.linkedStudentId || linkedStudentId || "");
      const suidNorm = u.id.trim().toUpperCase();
      const student = localStore.students.find((s) => sid && String(s.id || "") === sid) || localStore.students.find((s) => String(s.admissionId || "") === String(adm.id || "")) || localStore.students.find((s) => suidNorm && String(s.studentUserId || "").trim().toUpperCase() === suidNorm) || null;
      const effSid = student ? String(student.id || "") : sid;
      const costs = effSid ? localStore.studentCosts.filter((c) => String(c.studentId || "") === effSid) : [];
      const rawPaymentHistory = effSid ? localStore.paymentHistory.filter((p) => String(p.studentId || "") === effSid) : [];
      const resolvedAdmId = String(adm.id || admissionId || "");
      const ysActive = localStore.yearState && typeof localStore.yearState === "object" ? String(localStore.yearState.activeYear || "") : "";
      const isPromotedActiveStu = Boolean(student && String(student.id || "") !== String(adm.linkedStudentId || ""));
      const resolvedYr = isPromotedActiveStu && ysActive ? ysActive : adm.year ? String(adm.year) : ysActive;
      const allSubs = await resolveStudentFeePayments();
      const feeSubmissions = allSubs.filter((f) => {
        const fYr = String(
          f.year || (typeof f.paymentDate === "string" && /^\d{4}/.test(f.paymentDate) ? f.paymentDate.slice(0, 4) : "") || (typeof f.submittedAt === "string" && /^\d{4}/.test(f.submittedAt) ? f.submittedAt.slice(0, 4) : "")
        ).trim();
        if (resolvedYr && fYr && fYr !== resolvedYr) return false;
        if (resolvedYr && !fYr) return false;
        return Boolean(
          resolvedAdmId && f.admissionId === resolvedAdmId || f.studentUserId.toUpperCase() === suidNorm || effSid && f.studentId === effSid
        );
      });
      const paymentHistory = enrichPaymentHistoryWithReceipts(
        rawPaymentHistory,
        feeSubmissions
      );
      return res.json({
        ok: true,
        profile: {
          admission: adm,
          student,
          costs,
          paymentHistory,
          feeSubmissions,
          results: null
        }
      });
    }
  );
  app2.post(
    "/api/student/payments",
    requireAuth,
    express.json({ limit: "15mb" }),
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role !== "student") {
        return res.status(403).json({
          ok: false,
          message: "\u09B6\u09C1\u09A7\u09C1 \u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u0985\u09CD\u09AF\u09BE\u0995\u09BE\u0989\u09A8\u09CD\u099F \u09A5\u09C7\u0995\u09C7 \u09AB\u09BF \u09B0\u09BF\u09B8\u09BF\u099F \u099C\u09AE\u09BE \u09A6\u09C7\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u09AC\u09C7\u0964"
        });
      }
      const b = req.body || {};
      const amount = Math.round(Number(b.amount || 0));
      const paymentMethod = typeof b.paymentMethod === "string" ? b.paymentMethod.trim().slice(0, 64) : "";
      const paymentAccount = typeof b.paymentAccount === "string" ? b.paymentAccount.trim().slice(0, 140) : "";
      const paymentTxId = typeof b.paymentTxId === "string" ? b.paymentTxId.trim().slice(0, 100) : "";
      const feeHead = typeof b.feeHead === "string" && b.feeHead.trim() ? b.feeHead.trim().slice(0, 140) : "\u09AE\u09BE\u09B8\u09BF\u0995 \u09AC\u09C7\u09A4\u09A8";
      const costItemId = typeof b.costItemId === "string" ? b.costItemId.trim().slice(0, 100) : "";
      const month = typeof b.month === "string" ? b.month.trim().slice(0, 48) : "";
      const rawPaymentDate = typeof b.paymentDate === "string" ? b.paymentDate.trim() : "";
      const paymentDate = /^\d{4}-\d{2}-\d{2}$/.test(rawPaymentDate) ? rawPaymentDate : (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      const note = typeof b.note === "string" ? b.note.trim().slice(0, 260) : "";
      const receiptDataUrl = typeof b.receiptDataUrl === "string" ? b.receiptDataUrl.trim() : "";
      if (!amount || amount <= 0 || amount > 1e6) {
        return res.status(400).json({
          ok: false,
          message: "\u09B8\u09A0\u09BF\u0995 \u099F\u09BE\u0995\u09BE\u09B0 \u09AA\u09B0\u09BF\u09AE\u09BE\u09A3 \u09B2\u09BF\u0996\u09C1\u09A8\u0964"
        });
      }
      if (!paymentMethod) {
        return res.status(400).json({
          ok: false,
          message: "\u09AA\u09C7\u09AE\u09C7\u09A8\u09CD\u099F\u09C7\u09B0 \u09AE\u09BE\u09A7\u09CD\u09AF\u09AE (\u09A8\u0997\u09A6 / \u09AC\u09BF\u0995\u09BE\u09B6 / \u09AC\u09CD\u09AF\u09BE\u0982\u0995 / \u09B8\u09B0\u09BE\u09B8\u09B0\u09BF) \u09A8\u09BF\u09B0\u09CD\u09AC\u09BE\u099A\u09A8 \u0995\u09B0\u09C1\u09A8\u0964"
        });
      }
      if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(receiptDataUrl)) {
        return res.status(400).json({
          ok: false,
          message: "\u09AA\u09C7\u09AE\u09C7\u09A8\u09CD\u099F \u09AE\u09BE\u09A8\u09BF \u09B0\u09BF\u09B8\u09BF\u099F\u09C7\u09B0 \u09B8\u09CD\u09AA\u09B7\u09CD\u099F \u099B\u09AC\u09BF (JPG / PNG / WebP) \u0986\u09AA\u09B2\u09CB\u09A1 \u0995\u09B0\u09C1\u09A8\u0964"
        });
      }
      const authMap = await resolveStudentAuthMap();
      const cred = authMap[u.id.trim().toUpperCase()];
      const admissionId = u.admissionId || cred?.admissionId || "";
      let admRecord = null;
      let studentRecord = null;
      if (getSupabaseConfig().configured) {
        const bundle = await loadStudentScopedBundleFromSupabase({
          admissionId,
          linkedStudentId: u.linkedStudentId || cred?.linkedStudentId || "",
          studentUserId: u.id
        });
        admRecord = bundle?.admission || null;
        studentRecord = bundle?.student || null;
      }
      if (!admRecord) {
        const localStore = readLocalSchoolStore();
        const activeIds = new Set(localStore.students.map((s) => String(s.id || "")));
        const matchingAdms = localStore.admissions.filter(
          (a) => String(a.status || "") === "approved" && (admissionId && String(a.id || "") === admissionId || String(a.studentUserId || "").trim().toUpperCase() === u.id.trim().toUpperCase())
        );
        admRecord = matchingAdms.find((a) => activeIds.has(String(a.linkedStudentId || ""))) || matchingAdms.slice().sort((a, b2) => Number(b2.year || 0) - Number(a.year || 0))[0] || null;
        if (admRecord && !studentRecord) {
          const sid = String(admRecord.linkedStudentId || u.linkedStudentId || "");
          studentRecord = localStore.students.find(
            (s) => sid && String(s.id || "") === sid || String(s.admissionId || "") === String(admRecord.id || "")
          ) || null;
        }
      }
      if (!admRecord || String(admRecord.status || "") !== "approved") {
        return res.status(403).json({
          ok: false,
          message: "\u09B6\u09C1\u09A7\u09C1 \u0985\u09A8\u09C1\u09AE\u09CB\u09A6\u09BF\u09A4 \u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0\u09B0\u09BE\u0987 \u09AC\u0995\u09C7\u09AF\u09BC\u09BE \u09AA\u09C7\u09AE\u09C7\u09A8\u09CD\u099F \u09B0\u09BF\u09B8\u09BF\u099F \u099C\u09AE\u09BE \u09A6\u09BF\u09A4\u09C7 \u09AA\u09BE\u09B0\u09AC\u09C7\u09A8\u0964"
        });
      }
      const uploaded = await uploadFeeReceiptImageToSupabase(receiptDataUrl);
      if (!uploaded.url) {
        return res.status(400).json({
          ok: false,
          message: "\u09AE\u09BE\u09A8\u09BF \u09B0\u09BF\u09B8\u09BF\u099F \u099B\u09AC\u09BF \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF \u2014 \u0985\u09AA\u09C7\u0995\u09CD\u09B7\u09BE\u0995\u09C3\u09A4 \u099B\u09CB\u099F \u09B8\u09CD\u09AA\u09B7\u09CD\u099F \u099B\u09AC\u09BF \u09A6\u09BF\u09A8\u0964"
        });
      }
      const newEntry = {
        id: `fp-${Date.now()}-${crypto2.randomUUID().slice(0, 6)}`,
        studentId: String(studentRecord?.id || admRecord.linkedStudentId || u.linkedStudentId || ""),
        admissionId: String(admRecord.id || admissionId || ""),
        studentUserId: u.id.trim().toUpperCase(),
        studentName: String(studentRecord?.name || admRecord.name || cred?.name || u.id),
        year: String(admRecord.year || u.year || "2026"),
        cls: String(studentRecord?.cls || admRecord.cls || u.cls || ""),
        section: String(studentRecord?.section || admRecord.section || u.section || "\u0995"),
        roll: Number(studentRecord?.roll || admRecord.assignedRoll || 0),
        feeHead,
        costItemId,
        month,
        paymentDate,
        amount,
        paymentMethod,
        paymentAccount,
        paymentTxId,
        note,
        receiptUrl: uploaded.url,
        receiptStoragePath: uploaded.storagePath,
        status: "pending",
        submittedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      const curList = await resolveStudentFeePayments();
      const nextList = [newEntry, ...curList];
      await persistStudentFeePayments(nextList);
      broadcastSchoolUpdate("student-payment", ["office_docs"]);
      return res.json({
        ok: true,
        payment: newEntry
      });
    }
  );
  app2.post(
    "/api/school/student-payments/decision",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !canEditAnyModule(u, ["fees", "students", "admissions", "student-costs"])) {
        return res.status(403).json({
          ok: false,
          message: "\u09AA\u09C7\u09AE\u09C7\u09A8\u09CD\u099F \u0985\u09A8\u09C1\u09AE\u09CB\u09A6\u09A8 \u09AC\u09BE \u09AC\u09BE\u09A4\u09BF\u09B2\u09C7\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u0986\u09AA\u09A8\u09BE\u09B0 \u09A8\u09C7\u0987\u0964"
        });
      }
      const paymentId = typeof req.body?.paymentId === "string" ? req.body.paymentId.trim() : "";
      const decision = typeof req.body?.decision === "string" ? req.body.decision.trim() : "";
      if (!paymentId || decision !== "approved" && decision !== "rejected") {
        return res.status(400).json({
          ok: false,
          message: "\u09B8\u09A0\u09BF\u0995 \u09AA\u09C7\u09AE\u09C7\u09A8\u09CD\u099F \u0986\u0987\u09A1\u09BF \u0993 \u09B8\u09BF\u09A6\u09CD\u09A7\u09BE\u09A8\u09CD\u09A4 (approved/rejected) \u09A6\u09BF\u09A8\u0964"
        });
      }
      const curList = await resolveStudentFeePayments();
      const target = curList.find((p) => p.id === paymentId);
      if (!target) {
        return res.status(404).json({
          ok: false,
          message: "\u09AA\u09C7\u09AE\u09C7\u09A8\u09CD\u099F \u09B0\u09BF\u09B8\u09BF\u099F\u099F\u09BF \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF\u0964"
        });
      }
      if (target.status !== "pending") {
        return res.json({
          ok: true,
          alreadyProcessed: true,
          payment: target
        });
      }
      const updated = {
        ...target,
        status: decision,
        reviewedAt: (/* @__PURE__ */ new Date()).toISOString(),
        reviewedBy: u.id
      };
      const nextList = curList.map((p) => p.id === paymentId ? updated : p);
      await persistStudentFeePayments(nextList);
      broadcastSchoolUpdate("student-payment-decision", ["office_docs"]);
      return res.json({
        ok: true,
        alreadyProcessed: false,
        payment: updated
      });
    }
  );
  app2.post(
    "/api/school/admin-payments",
    requireAuth,
    express.json({ limit: "15mb" }),
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !canEditAnyModule(u, ["fees", "students", "student-costs"])) {
        return res.status(403).json({
          ok: false,
          message: "\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09C7\u09AE\u09C7\u09A8\u09CD\u099F \u098F\u09A8\u09CD\u099F\u09CD\u09B0\u09BF \u0995\u09B0\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u0986\u09AA\u09A8\u09BE\u09B0 \u09A8\u09C7\u0987\u0964"
        });
      }
      const b = req.body || {};
      const amount = Math.round(Number(b.amount || 0));
      const paymentMethod = typeof b.paymentMethod === "string" ? b.paymentMethod.trim().slice(0, 64) : "";
      const rawPaymentDate = typeof b.paymentDate === "string" ? b.paymentDate.trim() : "";
      const paymentDate = /^\d{4}-\d{2}-\d{2}$/.test(rawPaymentDate) ? rawPaymentDate : (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      const paymentAccount = typeof b.paymentAccount === "string" ? b.paymentAccount.trim().slice(0, 140) : "";
      const paymentTxId = typeof b.paymentTxId === "string" ? b.paymentTxId.trim().slice(0, 100) : "";
      const feeHead = typeof b.feeHead === "string" && b.feeHead.trim() ? b.feeHead.trim().slice(0, 140) : "\u09AE\u09BE\u09B8\u09BF\u0995 \u09AC\u09C7\u09A4\u09A8";
      const costItemId = typeof b.costItemId === "string" ? b.costItemId.trim().slice(0, 100) : "";
      const month = typeof b.month === "string" ? b.month.trim().slice(0, 48) : "";
      const note = typeof b.note === "string" ? b.note.trim().slice(0, 260) : "";
      const receiptDataUrl = typeof b.receiptDataUrl === "string" ? b.receiptDataUrl.trim() : "";
      if (!amount || amount <= 0 || amount > 1e6) {
        return res.status(400).json({
          ok: false,
          message: "\u09B8\u09A0\u09BF\u0995 \u099F\u09BE\u0995\u09BE\u09B0 \u09AA\u09B0\u09BF\u09AE\u09BE\u09A3 \u09B2\u09BF\u0996\u09C1\u09A8\u0964"
        });
      }
      if (!paymentMethod) {
        return res.status(400).json({
          ok: false,
          message: "\u09AA\u09C7\u09AE\u09C7\u09A8\u09CD\u099F \u09AE\u09BE\u09A7\u09CD\u09AF\u09AE (\u09A8\u0997\u09A6 / \u09AC\u09BF\u0995\u09BE\u09B6 / \u09AC\u09CD\u09AF\u09BE\u0982\u0995 / \u09B8\u09B0\u09BE\u09B8\u09B0\u09BF) \u09A8\u09BF\u09B0\u09CD\u09AC\u09BE\u099A\u09A8 \u0995\u09B0\u09C1\u09A8\u0964"
        });
      }
      let receiptUrl = "";
      let receiptStoragePath = "";
      if (receiptDataUrl) {
        if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(receiptDataUrl)) {
          const uploaded = await uploadFeeReceiptImageToSupabase(receiptDataUrl);
          if (!uploaded.url) {
            return res.status(400).json({
              ok: false,
              message: "\u09AE\u09BE\u09A8\u09BF \u09B0\u09BF\u09B8\u09BF\u099F \u099B\u09AC\u09BF \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF \u2014 \u0985\u09AA\u09C7\u0995\u09CD\u09B7\u09BE\u0995\u09C3\u09A4 \u099B\u09CB\u099F \u09B8\u09CD\u09AA\u09B7\u09CD\u099F \u099B\u09AC\u09BF \u09A6\u09BF\u09A8\u0964"
            });
          }
          receiptUrl = uploaded.url;
          receiptStoragePath = uploaded.storagePath;
        } else if (/^https?:\/\//i.test(receiptDataUrl)) {
          receiptUrl = receiptDataUrl.slice(0, 1e3);
        } else {
          return res.status(400).json({
            ok: false,
            message: "\u09AE\u09BE\u09A8\u09BF \u09B0\u09BF\u09B8\u09BF\u099F\u09C7\u09B0 \u09B8\u09A0\u09BF\u0995 \u099B\u09AC\u09BF (JPG / PNG / WebP) \u09A8\u09BF\u09B0\u09CD\u09AC\u09BE\u099A\u09A8 \u0995\u09B0\u09C1\u09A8\u0964"
          });
        }
      }
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const newEntry = {
        id: `fp-${Date.now()}-${crypto2.randomUUID().slice(0, 6)}`,
        studentId: typeof b.studentId === "string" ? b.studentId.trim().slice(0, 120) : "",
        admissionId: typeof b.admissionId === "string" ? b.admissionId.trim().slice(0, 120) : "",
        studentUserId: typeof b.studentUserId === "string" ? b.studentUserId.trim().toUpperCase().slice(0, 64) : "",
        studentName: typeof b.studentName === "string" ? b.studentName.trim().slice(0, 140) : "",
        year: typeof b.year === "string" && b.year.trim() ? b.year.trim().slice(0, 16) : "2026",
        cls: typeof b.cls === "string" ? b.cls.trim().slice(0, 64) : "",
        section: typeof b.section === "string" && b.section.trim() ? b.section.trim().slice(0, 64) : "\u0995",
        roll: Math.max(0, Math.round(Number(b.roll || 0))),
        feeHead,
        costItemId,
        month,
        paymentDate,
        amount,
        paymentMethod,
        paymentAccount,
        paymentTxId,
        note,
        receiptUrl,
        receiptStoragePath,
        status: "approved",
        submittedAt: nowIso,
        reviewedAt: nowIso,
        reviewedBy: u.id
      };
      const curList = await resolveStudentFeePayments();
      const nextList = [newEntry, ...curList];
      await persistStudentFeePayments(nextList);
      broadcastSchoolUpdate("student-payment-decision", ["office_docs"]);
      return res.json({
        ok: true,
        payment: newEntry
      });
    }
  );
  app2.patch(
    "/api/school/admin-payments/:paymentId",
    requireAuth,
    express.json({ limit: "15mb" }),
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !canEditAnyModule(u, ["fees", "students", "student-costs"])) {
        return res.status(403).json({
          ok: false,
          message: "\u09AA\u09C7\u09AE\u09C7\u09A8\u09CD\u099F \u09B2\u09C7\u09A8\u09A6\u09C7\u09A8 \u098F\u09A1\u09BF\u099F \u0995\u09B0\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u0986\u09AA\u09A8\u09BE\u09B0 \u09A8\u09C7\u0987\u0964"
        });
      }
      const paymentId = typeof req.params.paymentId === "string" ? req.params.paymentId.trim().slice(0, 120) : "";
      if (!paymentId) {
        return res.status(400).json({ ok: false, message: "\u09B8\u09A0\u09BF\u0995 \u09AA\u09C7\u09AE\u09C7\u09A8\u09CD\u099F \u0986\u0987\u09A1\u09BF \u09A6\u09BF\u09A8\u0964" });
      }
      const curList = await resolveStudentFeePayments();
      const idx = curList.findIndex((p) => p.id === paymentId);
      if (idx < 0) {
        return res.status(404).json({ ok: false, message: "\u09AA\u09C7\u09AE\u09C7\u09A8\u09CD\u099F \u09B0\u09C7\u0995\u09B0\u09CD\u09A1\u099F\u09BF \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF\u0964" });
      }
      const existing = curList[idx];
      const b = req.body || {};
      const amount = b.amount !== void 0 ? Math.round(Number(b.amount || 0)) : existing.amount;
      if (!amount || amount <= 0 || amount > 1e6) {
        return res.status(400).json({ ok: false, message: "\u09B8\u09A0\u09BF\u0995 \u099F\u09BE\u0995\u09BE\u09B0 \u09AA\u09B0\u09BF\u09AE\u09BE\u09A3 \u09B2\u09BF\u0996\u09C1\u09A8\u0964" });
      }
      const paymentMethod = typeof b.paymentMethod === "string" && b.paymentMethod.trim() ? b.paymentMethod.trim().slice(0, 64) : existing.paymentMethod;
      const rawPaymentDate = typeof b.paymentDate === "string" ? b.paymentDate.trim() : "";
      const paymentDate = /^\d{4}-\d{2}-\d{2}$/.test(rawPaymentDate) ? rawPaymentDate : existing.paymentDate;
      const paymentAccount = b.paymentAccount !== void 0 && typeof b.paymentAccount === "string" ? b.paymentAccount.trim().slice(0, 140) : existing.paymentAccount;
      const paymentTxId = b.paymentTxId !== void 0 && typeof b.paymentTxId === "string" ? b.paymentTxId.trim().slice(0, 100) : existing.paymentTxId;
      const feeHead = typeof b.feeHead === "string" && b.feeHead.trim() ? b.feeHead.trim().slice(0, 140) : existing.feeHead;
      const costItemId = b.costItemId !== void 0 && typeof b.costItemId === "string" ? b.costItemId.trim().slice(0, 100) : existing.costItemId;
      const month = b.month !== void 0 && typeof b.month === "string" ? b.month.trim().slice(0, 48) : existing.month;
      const note = b.note !== void 0 && typeof b.note === "string" ? b.note.trim().slice(0, 260) : existing.note;
      let receiptUrl = existing.receiptUrl || "";
      let receiptStoragePath = existing.receiptStoragePath || "";
      if (b.removeReceipt === true) {
        receiptUrl = "";
        receiptStoragePath = "";
      } else if (typeof b.receiptDataUrl === "string" && b.receiptDataUrl.trim()) {
        const rawRec = b.receiptDataUrl.trim();
        if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(rawRec)) {
          const uploaded = await uploadFeeReceiptImageToSupabase(rawRec);
          if (!uploaded.url) {
            return res.status(400).json({
              ok: false,
              message: "\u09AE\u09BE\u09A8\u09BF \u09B0\u09BF\u09B8\u09BF\u099F \u099B\u09AC\u09BF \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF \u2014 \u0985\u09AA\u09C7\u0995\u09CD\u09B7\u09BE\u0995\u09C3\u09A4 \u099B\u09CB\u099F \u09B8\u09CD\u09AA\u09B7\u09CD\u099F \u099B\u09AC\u09BF \u09A6\u09BF\u09A8\u0964"
            });
          }
          receiptUrl = uploaded.url;
          receiptStoragePath = uploaded.storagePath;
        } else if (/^https?:\/\//i.test(rawRec)) {
          receiptUrl = rawRec.slice(0, 1e3);
        } else {
          return res.status(400).json({
            ok: false,
            message: "\u09AE\u09BE\u09A8\u09BF \u09B0\u09BF\u09B8\u09BF\u099F \u099B\u09AC\u09BF\u09B0 \u09AB\u09B0\u09AE\u09CD\u09AF\u09BE\u099F \u09B8\u09A0\u09BF\u0995 \u09A8\u09AF\u09BC\u0964"
          });
        }
      }
      const updated = {
        ...existing,
        feeHead,
        costItemId,
        month,
        paymentDate,
        amount,
        paymentMethod,
        paymentAccount,
        paymentTxId,
        note,
        receiptUrl,
        receiptStoragePath,
        reviewedAt: (/* @__PURE__ */ new Date()).toISOString(),
        reviewedBy: u.id
      };
      const nextList = curList.map((p) => p.id === paymentId ? updated : p);
      await persistStudentFeePayments(nextList);
      broadcastSchoolUpdate("student-payment-decision", ["office_docs"]);
      return res.json({ ok: true, payment: updated });
    }
  );
  app2.delete(
    "/api/school/admin-payments/:paymentId",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !canDeleteAnyModule(u, ["fees", "students", "student-costs"])) {
        return res.status(403).json({
          ok: false,
          message: "\u09AA\u09C7\u09AE\u09C7\u09A8\u09CD\u099F \u09B2\u09C7\u09A8\u09A6\u09C7\u09A8 \u09A1\u09BF\u09B2\u09BF\u099F \u0995\u09B0\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u0986\u09AA\u09A8\u09BE\u09B0 \u09A8\u09C7\u0987\u0964"
        });
      }
      const paymentId = typeof req.params.paymentId === "string" ? req.params.paymentId.trim().slice(0, 120) : "";
      if (!paymentId) {
        return res.status(400).json({ ok: false, message: "\u09B8\u09A0\u09BF\u0995 \u09AA\u09C7\u09AE\u09C7\u09A8\u09CD\u099F \u0986\u0987\u09A1\u09BF \u09A6\u09BF\u09A8\u0964" });
      }
      const curList = await resolveStudentFeePayments();
      const exists = curList.some((p) => p.id === paymentId);
      if (exists) {
        const nextList = curList.filter((p) => p.id !== paymentId);
        await persistStudentFeePayments(nextList);
        broadcastSchoolUpdate("student-payment-decision", ["office_docs"]);
      }
      return res.json({ ok: true, deletedId: paymentId });
    }
  );
  app2.post(
    "/api/media/upload",
    requireAuth,
    express.json({ limit: "60mb" }),
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !canEditAnyModule(u, [
        "media",
        "circulars",
        "homework",
        "achievements",
        "question-bank",
        "students",
        "teachers",
        "employees",
        "settings"
      ])) {
        return res.status(403).json({
          ok: false,
          message: "\u09AB\u099F\u09CB \u09AC\u09BE \u09AB\u09BE\u0987\u09B2 \u0986\u09AA\u09B2\u09CB\u09A1\u09C7\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09A8\u09C7\u0987\u0964"
        });
      }
      const b = req.body || {};
      if (typeof b.base64Data !== "string" || !b.base64Data) {
        return res.status(400).json({ ok: false, error: "\u09AB\u09BE\u0987\u09B2 \u09A1\u09C7\u099F\u09BE \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF\u0964" });
      }
      const result = await uploadMediaToSupabase({
        base64Data: b.base64Data,
        mimeType: typeof b.mimeType === "string" ? b.mimeType : "",
        title: typeof b.title === "string" ? b.title : void 0,
        category: typeof b.category === "string" ? b.category : void 0,
        description: typeof b.description === "string" ? b.description : void 0,
        linkUrl: typeof b.linkUrl === "string" ? b.linkUrl : void 0,
        saveToGallery: b.saveToGallery !== false
      });
      if (!result.ok) {
        return res.status(result.status || 500).json(result);
      }
      return res.json(result);
    }
  );
  app2.post(
    "/api/media/link",
    requireAuth,
    express.json({ limit: "2mb" }),
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !canEditAnyModule(u, ["media", "circulars", "homework", "achievements", "settings"])) {
        return res.status(403).json({
          ok: false,
          message: "\u09AE\u09BF\u09A1\u09BF\u09AF\u09BC\u09BE \u09B2\u09BF\u0982\u0995 \u09AF\u09CB\u0997 \u0995\u09B0\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09A8\u09C7\u0987\u0964"
        });
      }
      const b = req.body || {};
      const result = await addMediaLinkToSupabase({
        mediaUrl: typeof b.mediaUrl === "string" ? b.mediaUrl : "",
        mediaType: typeof b.mediaType === "string" ? b.mediaType : "photo",
        title: typeof b.title === "string" ? b.title : void 0,
        category: typeof b.category === "string" ? b.category : void 0,
        description: typeof b.description === "string" ? b.description : void 0,
        linkUrl: typeof b.linkUrl === "string" ? b.linkUrl : void 0
      });
      if (!result.ok) {
        return res.status(result.status || 500).json(result);
      }
      return res.json(result);
    }
  );
  app2.delete(
    "/api/media/:id",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !canDeleteAnyModule(u, ["media", "circulars", "homework", "achievements", "question-bank"])) {
        return res.status(403).json({
          ok: false,
          message: "\u09AE\u09BF\u09A1\u09BF\u09AF\u09BC\u09BE \u09AE\u09CB\u099B\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09A8\u09C7\u0987\u0964"
        });
      }
      const result = await deleteMediaFromSupabase(String(req.params.id || ""));
      if (!result.ok) {
        return res.status(500).json(result);
      }
      return res.json(result);
    }
  );
  app2.post(
    "/api/school/recruitment",
    express.json({ limit: "30mb" }),
    async (req, res) => {
      if (await rejectIfSiteLocked(req, res)) return;
      const b = req.body || {};
      const designation = typeof b.designation === "string" ? b.designation.trim().slice(0, 120) : "";
      const nameBn = typeof b.nameBn === "string" ? b.nameBn.trim().slice(0, 140) : "";
      const nameEn = typeof b.nameEn === "string" ? b.nameEn.trim().slice(0, 140) : "";
      const fatherName = typeof b.fatherName === "string" ? b.fatherName.trim().slice(0, 140) : "";
      const motherName = typeof b.motherName === "string" ? b.motherName.trim().slice(0, 140) : "";
      const phone = typeof b.phone === "string" ? b.phone.trim().slice(0, 40) : "";
      const presentAddress = typeof b.presentAddress === "string" ? b.presentAddress.trim().slice(0, 300) : "";
      const sameAddress = Boolean(b.sameAddress);
      const rawPermanent = typeof b.permanentAddress === "string" ? b.permanentAddress.trim().slice(0, 300) : "";
      const permanentAddress = sameAddress ? presentAddress : rawPermanent;
      if (!designation || !nameBn || !nameEn || !fatherName || !motherName || !phone || !presentAddress || !permanentAddress) {
        return res.status(400).json({
          ok: false,
          message: "\u09AA\u09A6\u09AC\u09C0, \u09A8\u09BE\u09AE (\u09AC\u09BE\u0982\u09B2\u09BE \u0993 \u0987\u0982\u09B0\u09C7\u099C\u09BF), \u09AA\u09BF\u09A4\u09BE-\u09AE\u09BE\u09A4\u09BE\u09B0 \u09A8\u09BE\u09AE, \u09AE\u09CB\u09AC\u09BE\u0987\u09B2 \u0993 \u09AC\u09B0\u09CD\u09A4\u09AE\u09BE\u09A8/\u09B8\u09CD\u09A5\u09BE\u09AF\u09BC\u09C0 \u09A0\u09BF\u0995\u09BE\u09A8\u09BE \u0986\u09AC\u09B6\u09CD\u09AF\u0995\u0964"
        });
      }
      const rawEdus = Array.isArray(b.educations) ? b.educations.slice(0, 15) : [];
      if (rawEdus.length === 0) {
        return res.status(400).json({
          ok: false,
          message: "\u0995\u09AE\u09AA\u0995\u09CD\u09B7\u09C7 \u098F\u0995\u099F\u09BF \u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u0997\u09A4 \u09AF\u09CB\u0997\u09CD\u09AF\u09A4\u09BE \u09AF\u09CB\u0997 \u0995\u09B0\u09C1\u09A8\u0964"
        });
      }
      const educations = [];
      for (const rawItem of rawEdus) {
        if (!rawItem || typeof rawItem !== "object") continue;
        const item = rawItem;
        const level = typeof item.level === "string" ? item.level.trim().slice(0, 80) : "";
        const department = typeof item.department === "string" ? item.department.trim().slice(0, 120) : "";
        const institution = typeof item.institution === "string" ? item.institution.trim().slice(0, 180) : "";
        const board = typeof item.board === "string" ? item.board.trim().slice(0, 120) : "";
        const result = typeof item.result === "string" ? item.result.trim().slice(0, 80) : "";
        const year = typeof item.year === "string" ? item.year.trim().slice(0, 20) : "";
        if (!level || !institution || !result || !year) {
          return res.status(400).json({
            ok: false,
            message: "\u09AA\u09CD\u09B0\u09A4\u09BF\u099F\u09BF \u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u0997\u09A4 \u09AF\u09CB\u0997\u09CD\u09AF\u09A4\u09BE\u09B0 \u09B8\u09CD\u09A4\u09B0, \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8, \u09AB\u09B2\u09BE\u09AB\u09B2 \u0993 \u09B8\u09BE\u09B2 \u09AA\u09C2\u09B0\u09A3 \u0995\u09B0\u09C1\u09A8\u0964"
          });
        }
        const rawCert = safeRecruitmentUrl(item.certificateDataUrl || item.certificateUrl || "");
        let certificateUrl = "";
        let certificateStoragePath = "";
        if (rawCert) {
          const uploaded = await uploadRecruitmentAssetToSupabase(rawCert, "certificates", true);
          certificateUrl = uploaded.url;
          certificateStoragePath = uploaded.storagePath;
        }
        educations.push({
          id: typeof item.id === "string" && item.id.trim() ? item.id.trim().slice(0, 64) : `edu-${crypto2.randomUUID().slice(0, 8)}`,
          level,
          department,
          institution,
          board,
          result,
          year,
          certificateUrl,
          certificateStoragePath,
          certificateName: typeof item.certificateName === "string" ? item.certificateName.trim().slice(0, 140) : "",
          certificateMimeType: typeof item.certificateMimeType === "string" ? item.certificateMimeType.trim().slice(0, 64) : ""
        });
      }
      if (educations.length === 0) {
        return res.status(400).json({
          ok: false,
          message: "\u09B8\u09A0\u09BF\u0995 \u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u0997\u09A4 \u09AF\u09CB\u0997\u09CD\u09AF\u09A4\u09BE\u09B0 \u09A4\u09A5\u09CD\u09AF \u09A6\u09BF\u09A8\u0964"
        });
      }
      const rawExps = Array.isArray(b.experiences) ? b.experiences.slice(0, 15) : [];
      const experiences = [];
      for (const rawExp of rawExps) {
        if (!rawExp || typeof rawExp !== "object") continue;
        const exp = rawExp;
        const organization = typeof exp.organization === "string" ? exp.organization.trim().slice(0, 160) : "";
        const expDesig = typeof exp.designation === "string" ? exp.designation.trim().slice(0, 120) : "";
        const duration = typeof exp.duration === "string" ? exp.duration.trim().slice(0, 80) : "";
        const details = typeof exp.details === "string" ? exp.details.trim().slice(0, 280) : "";
        if (!organization && !expDesig && !duration) continue;
        experiences.push({
          id: typeof exp.id === "string" && exp.id.trim() ? exp.id.trim().slice(0, 64) : `exp-${crypto2.randomUUID().slice(0, 8)}`,
          organization,
          designation: expDesig,
          duration,
          details
        });
      }
      const rawPhoto = safeRecruitmentUrl(b.photoDataUrl || b.photoUrl || "");
      const rawSignature = safeRecruitmentUrl(b.signatureDataUrl || b.signatureUrl || "");
      if (!rawPhoto || !rawSignature) {
        return res.status(400).json({
          ok: false,
          message: "\u0986\u09AC\u09C7\u09A6\u09A8\u0995\u09BE\u09B0\u09C0\u09B0 \u099B\u09AC\u09BF \u0993 \u09B8\u09CD\u09AC\u09BE\u0995\u09CD\u09B7\u09B0 (JPG / PNG / WebP) \u0989\u09AD\u09AF\u09BC\u0987 \u0986\u09AA\u09B2\u09CB\u09A1 \u0995\u09B0\u09C1\u09A8\u0964"
        });
      }
      const uploadedPhoto = await uploadRecruitmentAssetToSupabase(rawPhoto, "photos", false);
      const uploadedSignature = await uploadRecruitmentAssetToSupabase(rawSignature, "signatures", false);
      if (!uploadedPhoto.url || !uploadedSignature.url) {
        return res.status(400).json({
          ok: false,
          message: "\u099B\u09AC\u09BF \u09AC\u09BE \u09B8\u09CD\u09AC\u09BE\u0995\u09CD\u09B7\u09B0 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF \u2014 \u0985\u09AA\u09C7\u0995\u09CD\u09B7\u09BE\u0995\u09C3\u09A4 \u099B\u09CB\u099F JPG/PNG \u09AB\u09BE\u0987\u09B2 \u09A6\u09BF\u09A8\u0964"
        });
      }
      const now = /* @__PURE__ */ new Date();
      const curList = await resolveRecruitmentApplications();
      const seqNum = 1001 + curList.length;
      const newEntry = {
        id: `rec-${Date.now()}-${crypto2.randomUUID().slice(0, 6)}`,
        applicationNo: `REC-${now.getFullYear()}-${seqNum}`,
        designation,
        nameBn,
        nameEn,
        fatherName,
        motherName,
        phone,
        presentAddress,
        permanentAddress,
        sameAddress,
        educations,
        experiences,
        photoUrl: uploadedPhoto.url,
        photoStoragePath: uploadedPhoto.storagePath,
        signatureUrl: uploadedSignature.url,
        signatureStoragePath: uploadedSignature.storagePath,
        status: "pending",
        submittedAt: now.toISOString(),
        routedTo: "",
        linkedRecordId: ""
      };
      const nextList = [newEntry, ...curList];
      await persistRecruitmentApplications(nextList);
      broadcastSchoolUpdate("recruitment", ["office_docs"]);
      return res.json({
        ok: true,
        application: newEntry
      });
    }
  );
  app2.get(
    "/api/school/recruitment",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (!canViewAnyModule(u, ["recruitment"])) {
        return res.status(403).json({
          ok: false,
          message: "\u09A8\u09BF\u09AF\u09BC\u09CB\u0997 \u0986\u09AC\u09C7\u09A6\u09A8 \u09A6\u09C7\u0996\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09A8\u09C7\u0987\u0964"
        });
      }
      const list = await resolveRecruitmentApplications();
      return res.json({ ok: true, applications: list });
    }
  );
  app2.patch(
    "/api/school/recruitment/:id",
    requireAuth,
    express.json({ limit: "30mb" }),
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (!canEditAnyModule(u, ["recruitment"])) {
        return res.status(403).json({
          ok: false,
          message: "\u09A8\u09BF\u09AF\u09BC\u09CB\u0997 \u0986\u09AC\u09C7\u09A6\u09A8 \u09B8\u09AE\u09CD\u09AA\u09BE\u09A6\u09A8\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09A8\u09C7\u0987\u0964"
        });
      }
      const id = String(req.params.id || "").trim();
      if (!id) {
        return res.status(400).json({ ok: false, message: "\u0986\u09AC\u09C7\u09A6\u09A8 \u0986\u0987\u09A1\u09BF \u0986\u09AC\u09B6\u09CD\u09AF\u0995\u0964" });
      }
      const curList = await resolveRecruitmentApplications();
      const existing = curList.find((x) => x.id === id);
      if (!existing) {
        return res.status(404).json({ ok: false, message: "\u09A8\u09BF\u09AF\u09BC\u09CB\u0997 \u0986\u09AC\u09C7\u09A6\u09A8\u099F\u09BF \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF\u0964" });
      }
      const b = req.body || {};
      const designation = typeof b.designation === "string" && b.designation.trim() ? b.designation.trim().slice(0, 120) : existing.designation;
      const nameBn = typeof b.nameBn === "string" && b.nameBn.trim() ? b.nameBn.trim().slice(0, 140) : existing.nameBn;
      const nameEn = typeof b.nameEn === "string" && b.nameEn.trim() ? b.nameEn.trim().slice(0, 140) : existing.nameEn;
      const fatherName = typeof b.fatherName === "string" && b.fatherName.trim() ? b.fatherName.trim().slice(0, 140) : existing.fatherName;
      const motherName = typeof b.motherName === "string" && b.motherName.trim() ? b.motherName.trim().slice(0, 140) : existing.motherName;
      const phone = typeof b.phone === "string" && b.phone.trim() ? b.phone.trim().slice(0, 40) : existing.phone;
      const presentAddress = typeof b.presentAddress === "string" && b.presentAddress.trim() ? b.presentAddress.trim().slice(0, 300) : existing.presentAddress;
      const sameAddress = b.sameAddress !== void 0 ? Boolean(b.sameAddress) : existing.sameAddress;
      const rawPermanent = typeof b.permanentAddress === "string" && b.permanentAddress.trim() ? b.permanentAddress.trim().slice(0, 300) : existing.permanentAddress;
      const permanentAddress = sameAddress ? presentAddress : rawPermanent;
      let educations = existing.educations || [];
      if (Array.isArray(b.educations)) {
        const nextEdus = [];
        for (const rawItem of b.educations.slice(0, 15)) {
          if (!rawItem || typeof rawItem !== "object") continue;
          const item = rawItem;
          const level = typeof item.level === "string" ? item.level.trim().slice(0, 80) : "";
          const department = typeof item.department === "string" ? item.department.trim().slice(0, 120) : "";
          const institution = typeof item.institution === "string" ? item.institution.trim().slice(0, 180) : "";
          const board = typeof item.board === "string" ? item.board.trim().slice(0, 120) : "";
          const result = typeof item.result === "string" ? item.result.trim().slice(0, 80) : "";
          const year = typeof item.year === "string" ? item.year.trim().slice(0, 20) : "";
          if (!level || !institution) continue;
          const newCertRaw = safeRecruitmentUrl(item.certificateDataUrl || "");
          let certificateUrl = safeRecruitmentUrl(item.certificateUrl || "");
          let certificateStoragePath = typeof item.certificateStoragePath === "string" ? item.certificateStoragePath : "";
          if (newCertRaw && newCertRaw.startsWith("data:")) {
            const uploaded = await uploadRecruitmentAssetToSupabase(newCertRaw, "certificates", true);
            if (uploaded.url) {
              certificateUrl = uploaded.url;
              certificateStoragePath = uploaded.storagePath;
            }
          }
          nextEdus.push({
            id: typeof item.id === "string" && item.id.trim() ? item.id.trim().slice(0, 64) : `edu-${crypto2.randomUUID().slice(0, 8)}`,
            level,
            department,
            institution,
            board,
            result,
            year,
            certificateUrl,
            certificateStoragePath,
            certificateName: typeof item.certificateName === "string" ? item.certificateName.trim().slice(0, 140) : "",
            certificateMimeType: typeof item.certificateMimeType === "string" ? item.certificateMimeType.trim().slice(0, 64) : ""
          });
        }
        educations = nextEdus;
      }
      let experiences = existing.experiences || [];
      if (Array.isArray(b.experiences)) {
        experiences = b.experiences.slice(0, 15).filter((x) => Boolean(x && typeof x === "object")).map((exp) => ({
          id: typeof exp.id === "string" && exp.id.trim() ? exp.id.trim().slice(0, 64) : `exp-${crypto2.randomUUID().slice(0, 8)}`,
          organization: typeof exp.organization === "string" ? exp.organization.trim().slice(0, 160) : "",
          designation: typeof exp.designation === "string" ? exp.designation.trim().slice(0, 120) : "",
          duration: typeof exp.duration === "string" ? exp.duration.trim().slice(0, 80) : "",
          details: typeof exp.details === "string" ? exp.details.trim().slice(0, 280) : ""
        })).filter((e) => e.organization || e.designation || e.duration);
      }
      let photoUrl = existing.photoUrl;
      let photoStoragePath = existing.photoStoragePath;
      const newPhotoRaw = safeRecruitmentUrl(b.photoDataUrl || "");
      if (newPhotoRaw && newPhotoRaw.startsWith("data:image/")) {
        const uploaded = await uploadRecruitmentAssetToSupabase(newPhotoRaw, "photos", false);
        if (uploaded.url) {
          photoUrl = uploaded.url;
          photoStoragePath = uploaded.storagePath;
        }
      }
      let signatureUrl = existing.signatureUrl;
      let signatureStoragePath = existing.signatureStoragePath;
      const newSigRaw = safeRecruitmentUrl(b.signatureDataUrl || "");
      if (newSigRaw && newSigRaw.startsWith("data:image/")) {
        const uploaded = await uploadRecruitmentAssetToSupabase(newSigRaw, "signatures", false);
        if (uploaded.url) {
          signatureUrl = uploaded.url;
          signatureStoragePath = uploaded.storagePath;
        }
      }
      let nextStatus = existing.status;
      if (b.status === "pending" || b.status === "provisional" || b.status === "approved") {
        nextStatus = b.status;
      }
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const updated = {
        ...existing,
        designation,
        nameBn,
        nameEn,
        fatherName,
        motherName,
        phone,
        presentAddress,
        permanentAddress,
        sameAddress,
        educations,
        experiences,
        photoUrl,
        photoStoragePath,
        signatureUrl,
        signatureStoragePath,
        status: nextStatus,
        provisionalApprovedAt: nextStatus === "provisional" && !existing.provisionalApprovedAt ? nowIso : existing.provisionalApprovedAt,
        provisionalApprovedBy: nextStatus === "provisional" && !existing.provisionalApprovedBy ? u.id : existing.provisionalApprovedBy,
        finalApprovedAt: nextStatus === "approved" && !existing.finalApprovedAt ? nowIso : existing.finalApprovedAt,
        finalApprovedBy: nextStatus === "approved" && !existing.finalApprovedBy ? u.id : existing.finalApprovedBy,
        routedTo: b.routedTo === "teachers" || b.routedTo === "employees" || b.routedTo === "" ? b.routedTo : existing.routedTo,
        linkedRecordId: typeof b.linkedRecordId === "string" ? b.linkedRecordId.trim().slice(0, 120) : existing.linkedRecordId
      };
      const oldPaths = collectRecruitmentStoragePaths(existing);
      const newPaths = new Set(collectRecruitmentStoragePaths(updated));
      const removedPaths = oldPaths.filter((p) => !newPaths.has(p));
      if (removedPaths.length > 0) {
        await deleteRecruitmentStorageFilesFromSupabase(removedPaths);
      }
      const nextList = curList.map((x) => x.id === id ? updated : x);
      await persistRecruitmentApplications(nextList);
      broadcastSchoolUpdate("recruitment", ["office_docs"]);
      return res.json({ ok: true, application: updated });
    }
  );
  app2.delete(
    "/api/school/recruitment/:id",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (!canDeleteAnyModule(u, ["recruitment"])) {
        return res.status(403).json({
          ok: false,
          message: "\u09A8\u09BF\u09AF\u09BC\u09CB\u0997 \u0986\u09AC\u09C7\u09A6\u09A8 \u09AE\u09C1\u099B\u09C7 \u09AB\u09C7\u09B2\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09A8\u09C7\u0987\u0964"
        });
      }
      const id = String(req.params.id || "").trim();
      const curList = await resolveRecruitmentApplications();
      const target = curList.find((x) => x.id === id);
      if (!target) {
        return res.status(404).json({ ok: false, message: "\u09A8\u09BF\u09AF\u09BC\u09CB\u0997 \u0986\u09AC\u09C7\u09A6\u09A8\u099F\u09BF \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF\u0964" });
      }
      const paths = collectRecruitmentStoragePaths(target);
      if (paths.length > 0) {
        await deleteRecruitmentStorageFilesFromSupabase(paths);
      }
      const nextList = curList.filter((x) => x.id !== id);
      await persistRecruitmentApplications(nextList);
      broadcastSchoolUpdate("recruitment", ["office_docs"]);
      return res.json({ ok: true });
    }
  );
  app2.get(
    "/api/school/staff-accounts",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (!isMasterAdminUser(u)) {
        return res.status(403).json({
          ok: false,
          message: "\u09B6\u09BF\u0995\u09CD\u09B7\u0995 \u0993 \u0995\u09B0\u09CD\u09AE\u099A\u09BE\u09B0\u09C0 \u0986\u0987\u09A1\u09BF \u09A6\u09C7\u0996\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09C1\u09A7\u09C1 \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8\u09C7\u09B0 \u0986\u099B\u09C7\u0964"
        });
      }
      const staffTenantId = getAuthTenantId(u);
      const [list, sessionSecret] = await Promise.all([
        resolveStaffAccountsForTenant(staffTenantId),
        resolveSessionSecret()
      ]);
      res.setHeader("Cache-Control", "no-store");
      return res.json({
        ok: true,
        accounts: list.map((acc) => sanitizeStaffAccountForCaller(acc, u, sessionSecret))
      });
    }
  );
  app2.post(
    "/api/school/staff-accounts",
    requireAuth,
    express.json({ limit: "12mb" }),
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (!isMasterAdminUser(u)) {
        return res.status(403).json({
          ok: false,
          message: "\u09B6\u09BF\u0995\u09CD\u09B7\u0995 \u0993 \u0995\u09B0\u09CD\u09AE\u099A\u09BE\u09B0\u09C0 \u0986\u0987\u09A1\u09BF \u09A4\u09C8\u09B0\u09BF\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09C1\u09A7\u09C1 \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8\u09C7\u09B0 \u0986\u099B\u09C7\u0964"
        });
      }
      const b = req.body || {};
      const name = typeof b.name === "string" ? b.name.trim().slice(0, 140) : "";
      const designation = typeof b.designation === "string" ? b.designation.trim().slice(0, 120) : "";
      const email = normalizeStaffEmail(b.email);
      const password = typeof b.password === "string" ? b.password : "";
      const phone = typeof b.phone === "string" ? b.phone.trim().slice(0, 40) : "";
      if (!name || !designation || !email || !password) {
        return res.status(400).json({
          ok: false,
          message: "\u09A8\u09BE\u09AE, \u09AA\u09A6\u09AC\u09C0, \u0987\u09AE\u09C7\u0987\u09B2 (\u0987\u0989\u099C\u09BE\u09B0 \u0986\u0987\u09A1\u09BF) \u0993 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0986\u09AC\u09B6\u09CD\u09AF\u0995\u0964"
        });
      }
      if (!isValidEmailFormat(email)) {
        return res.status(400).json({
          ok: false,
          message: "\u09B8\u09A0\u09BF\u0995 \u0987\u09AE\u09C7\u0987\u09B2 \u09A0\u09BF\u0995\u09BE\u09A8\u09BE \u09B2\u09BF\u0996\u09C1\u09A8\u0964"
        });
      }
      const activeMasterEmail = await resolveActiveMasterEmail();
      const activeDev = await resolveClaimedDeveloper();
      const activeDevEmail = getEnvDeveloperEmail() || activeDev?.email || "";
      if (email === activeMasterEmail || activeDevEmail && email === activeDevEmail) {
        return res.status(409).json({
          ok: false,
          message: "\u098F\u0987 \u0987\u09AE\u09C7\u0987\u09B2\u099F\u09BF \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AC\u09BE \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09BF\u09A4 \u2014 \u0985\u09A8\u09CD\u09AF \u0987\u09AE\u09C7\u0987\u09B2 \u09A6\u09BF\u09A8\u0964"
        });
      }
      if (password.length < 6 || password.length > 128) {
        return res.status(400).json({
          ok: false,
          message: "\u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0995\u09AE\u09AA\u0995\u09CD\u09B7\u09C7 \u09EC \u0985\u0995\u09CD\u09B7\u09B0\u09C7\u09B0 \u09B9\u09A4\u09C7 \u09B9\u09AC\u09C7\u0964"
        });
      }
      const staffPostTenantId = getAuthTenantId(u);
      const curList = await resolveStaffAccountsForTenant(staffPostTenantId);
      if (curList.some((acc) => acc && acc.email.trim().toLowerCase() === email)) {
        return res.status(409).json({
          ok: false,
          message: "\u098F\u0987 \u0987\u09AE\u09C7\u0987\u09B2 (\u0987\u0989\u099C\u09BE\u09B0 \u0986\u0987\u09A1\u09BF) \u09A6\u09BF\u09DF\u09C7 \u0987\u09A4\u09BF\u09AE\u09A7\u09CD\u09AF\u09C7\u0987 \u098F\u0995\u099F\u09BF \u0985\u09CD\u09AF\u09BE\u0995\u09BE\u0989\u09A8\u09CD\u099F \u09A4\u09C8\u09B0\u09BF \u0986\u099B\u09C7\u0964"
        });
      }
      let photoUrl = "";
      let photoStoragePath = "";
      const rawPhoto = safeStaffPhotoInput(b.photoDataUrl || b.photoUrl || "");
      if (rawPhoto) {
        const uploaded = await uploadStaffAccountPhotoToSupabase(rawPhoto);
        photoUrl = uploaded.url;
        photoStoragePath = uploaded.storagePath;
      }
      const [{ salt, hash }, sessionSecret] = await Promise.all([
        hashPasswordAsync(password),
        resolveSessionSecret()
      ]);
      const modulePermissions = sanitizeModulePermissions(b.modulePermissions);
      const dashboardWidgets = sanitizeDashboardWidgets(b.dashboardWidgets);
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const entry = {
        id: `stf-${Date.now()}-${crypto2.randomUUID().slice(0, 6)}`,
        name,
        designation,
        email,
        phone,
        photoUrl,
        photoStoragePath,
        salt,
        hash,
        encPassword: encryptStudentPassword(password, sessionSecret),
        active: b.active !== false,
        modulePermissions,
        ...dashboardWidgets !== void 0 ? { dashboardWidgets } : {},
        createdAt: nowIso,
        updatedAt: nowIso,
        createdBy: u.id
      };
      const nextList = [entry, ...curList];
      const saved = await persistStaffAccountsForTenant(staffPostTenantId, nextList);
      if (!saved) {
        return res.status(500).json({
          ok: false,
          message: "\u0985\u09CD\u09AF\u09BE\u0995\u09BE\u0989\u09A8\u09CD\u099F \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964 \u0985\u09A8\u09C1\u0997\u09CD\u09B0\u09B9 \u0995\u09B0\u09C7 \u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8\u0964"
        });
      }
      broadcastSchoolUpdate("staff-accounts", ["office_docs"]);
      return res.json({
        ok: true,
        account: sanitizeStaffAccountForCaller(entry, u, sessionSecret)
      });
    }
  );
  const handleUpdateStaffAccount = async (req, res) => {
    const u = req.authUser;
    if (await rejectIfSiteLocked(req, res, u)) return;
    if (!isMasterAdminUser(u)) {
      return res.status(403).json({
        ok: false,
        message: "\u09B6\u09BF\u0995\u09CD\u09B7\u0995 \u0993 \u0995\u09B0\u09CD\u09AE\u099A\u09BE\u09B0\u09C0 \u0986\u0987\u09A1\u09BF \u09B8\u09AE\u09CD\u09AA\u09BE\u09A6\u09A8\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09C1\u09A7\u09C1 \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8\u09C7\u09B0 \u0986\u099B\u09C7\u0964"
      });
    }
    const id = String(req.params.id || "").trim();
    if (!id) {
      return res.status(400).json({ ok: false, message: "\u0986\u0987\u09A1\u09BF \u0986\u09AC\u09B6\u09CD\u09AF\u0995\u0964" });
    }
    const curList = await resolveStaffAccountsForTenant(getAuthTenantId(u));
    const existing = curList.find((x) => x.id === id);
    if (!existing) {
      return res.status(404).json({ ok: false, message: "\u09B6\u09BF\u0995\u09CD\u09B7\u0995/\u0995\u09B0\u09CD\u09AE\u099A\u09BE\u09B0\u09C0 \u0986\u0987\u09A1\u09BF\u099F\u09BF \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
    }
    const b = req.body || {};
    const name = typeof b.name === "string" && b.name.trim() ? b.name.trim().slice(0, 140) : existing.name;
    const designation = typeof b.designation === "string" && b.designation.trim() ? b.designation.trim().slice(0, 120) : existing.designation;
    const nextEmail = b.email !== void 0 ? normalizeStaffEmail(b.email) : existing.email;
    const phone = b.phone !== void 0 ? typeof b.phone === "string" ? b.phone.trim().slice(0, 40) : "" : existing.phone;
    if (!name || !designation || !nextEmail) {
      return res.status(400).json({
        ok: false,
        message: "\u09A8\u09BE\u09AE, \u09AA\u09A6\u09AC\u09C0 \u0993 \u0987\u09AE\u09C7\u0987\u09B2 (\u0987\u0989\u099C\u09BE\u09B0 \u0986\u0987\u09A1\u09BF) \u0986\u09AC\u09B6\u09CD\u09AF\u0995\u0964"
      });
    }
    if (!isValidEmailFormat(nextEmail)) {
      return res.status(400).json({
        ok: false,
        message: "\u09B8\u09A0\u09BF\u0995 \u0987\u09AE\u09C7\u0987\u09B2 \u09A0\u09BF\u0995\u09BE\u09A8\u09BE \u09B2\u09BF\u0996\u09C1\u09A8\u0964"
      });
    }
    const activeMasterEmail = await resolveActiveMasterEmail();
    const activeDev = await resolveClaimedDeveloper();
    const activeDevEmail = getEnvDeveloperEmail() || activeDev?.email || "";
    if (nextEmail === activeMasterEmail || activeDevEmail && nextEmail === activeDevEmail) {
      return res.status(409).json({
        ok: false,
        message: "\u098F\u0987 \u0987\u09AE\u09C7\u0987\u09B2\u099F\u09BF \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AC\u09BE \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09BF\u09A4 \u2014 \u0985\u09A8\u09CD\u09AF \u0987\u09AE\u09C7\u0987\u09B2 \u09A6\u09BF\u09A8\u0964"
      });
    }
    if (curList.some((x) => x.id !== id && x.email.trim().toLowerCase() === nextEmail)) {
      return res.status(409).json({
        ok: false,
        message: "\u098F\u0987 \u0987\u09AE\u09C7\u0987\u09B2 (\u0987\u0989\u099C\u09BE\u09B0 \u0986\u0987\u09A1\u09BF) \u09A6\u09BF\u09DF\u09C7 \u0987\u09A4\u09BF\u09AE\u09A7\u09CD\u09AF\u09C7\u0987 \u0985\u09A8\u09CD\u09AF \u098F\u0995\u099F\u09BF \u0985\u09CD\u09AF\u09BE\u0995\u09BE\u0989\u09A8\u09CD\u099F \u09B0\u09DF\u09C7\u099B\u09C7\u0964"
      });
    }
    let salt = existing.salt;
    let hash = existing.hash;
    let encPassword = existing.encPassword || "";
    const newPassword = typeof b.newPassword === "string" ? b.newPassword : typeof b.password === "string" ? b.password : "";
    if (newPassword) {
      if (newPassword.length < 6 || newPassword.length > 128) {
        return res.status(400).json({
          ok: false,
          message: "\u09A8\u09A4\u09C1\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0995\u09AE\u09AA\u0995\u09CD\u09B7\u09C7 \u09EC \u0985\u0995\u09CD\u09B7\u09B0\u09C7\u09B0 \u09B9\u09A4\u09C7 \u09B9\u09AC\u09C7\u0964"
        });
      }
      const [nextCred, sessionSecret] = await Promise.all([
        hashPasswordAsync(newPassword),
        resolveSessionSecret()
      ]);
      salt = nextCred.salt;
      hash = nextCred.hash;
      encPassword = encryptStudentPassword(newPassword, sessionSecret);
    }
    let photoUrl = existing.photoUrl || "";
    let photoStoragePath = existing.photoStoragePath || "";
    if (b.removePhoto === true) {
      if (photoStoragePath) {
        await deleteStaffAccountPhotoFromSupabase(photoStoragePath);
      }
      photoUrl = "";
      photoStoragePath = "";
    } else {
      const rawNewPhoto = safeStaffPhotoInput(b.photoDataUrl || "");
      if (rawNewPhoto && rawNewPhoto.startsWith("data:image/")) {
        const uploaded = await uploadStaffAccountPhotoToSupabase(rawNewPhoto);
        if (uploaded.url) {
          if (photoStoragePath && photoStoragePath !== uploaded.storagePath) {
            await deleteStaffAccountPhotoFromSupabase(photoStoragePath);
          }
          photoUrl = uploaded.url;
          photoStoragePath = uploaded.storagePath;
        }
      } else if (typeof b.photoUrl === "string" && b.photoUrl.trim()) {
        const safeExt = safeStaffPhotoInput(b.photoUrl);
        if (safeExt) {
          photoUrl = safeExt;
        }
      }
    }
    const active = b.active !== void 0 ? Boolean(b.active) : existing.active !== false;
    const prevPerms = sanitizeModulePermissions(existing.modulePermissions);
    const modulePermissions = b.modulePermissions !== void 0 ? sanitizeModulePermissions(b.modulePermissions) : prevPerms;
    const prevDashWidgets = sanitizeDashboardWidgets(existing.dashboardWidgets);
    const dashboardWidgets = b.dashboardWidgets !== void 0 ? sanitizeDashboardWidgets(b.dashboardWidgets) : prevDashWidgets;
    const permsChanged = JSON.stringify(prevPerms) !== JSON.stringify(modulePermissions);
    const dashWidgetsChanged = JSON.stringify(prevDashWidgets) !== JSON.stringify(dashboardWidgets);
    const updated = {
      ...existing,
      name,
      designation,
      email: nextEmail,
      phone,
      photoUrl,
      photoStoragePath,
      salt,
      hash,
      encPassword,
      active,
      modulePermissions,
      ...dashboardWidgets !== void 0 ? { dashboardWidgets } : {},
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    const nextList = curList.map((x) => x.id === id ? updated : x);
    const saved = await persistStaffAccountsForTenant(getAuthTenantId(u), nextList);
    if (!saved) {
      return res.status(500).json({
        ok: false,
        message: "\u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964"
      });
    }
    if (!updated.active || Boolean(newPassword) || nextEmail !== existing.email.trim().toLowerCase() || permsChanged || dashWidgetsChanged) {
      const nowRevoke = Date.now();
      revokedStaffBefore.set(existing.email.trim().toLowerCase(), nowRevoke);
      revokedStaffBefore.set(nextEmail, nowRevoke);
    }
    const respSecret = isMasterAdminUser(u) ? await resolveSessionSecret() : "";
    await queueAuditMutation(async () => {
      const logId = `aud-stf-${Date.now()}-${crypto2.randomUUID().slice(0, 6)}`;
      const archive = readStaffArchiveMap();
      archive[logId] = existing;
      writeStaffArchiveMap(archive);
      const changedFields = [];
      if (existing.name !== updated.name) changedFields.push({ field: "name", label: "Name", before: existing.name, after: updated.name });
      if (existing.designation !== updated.designation) changedFields.push({ field: "designation", label: "Designation", before: existing.designation, after: updated.designation });
      if (existing.email !== updated.email) changedFields.push({ field: "email", label: "Email / User ID", before: existing.email, after: updated.email });
      if (existing.phone !== updated.phone) changedFields.push({ field: "phone", label: "Phone", before: existing.phone, after: updated.phone });
      if (Boolean(existing.active) !== Boolean(updated.active)) changedFields.push({ field: "active", label: "Active", before: existing.active ? "Active" : "Inactive", after: updated.active ? "Active" : "Inactive" });
      if (newPassword) changedFields.push({ field: "password", label: "Password", before: "\u2022\u2022\u2022\u2022\u2022\u2022", after: "\u2022\u2022\u2022\u2022\u2022\u2022 (Updated)" });
      if (permsChanged) changedFields.push({ field: "modulePermissions", label: "Permissions", before: JSON.stringify(prevPerms), after: JSON.stringify(modulePermissions) });
      if (dashWidgetsChanged) changedFields.push({ field: "dashboardWidgets", label: "Dashboard View", before: JSON.stringify(prevDashWidgets || []), after: JSON.stringify(dashboardWidgets || []) });
      const curLogs = await resolveAuditLogs();
      const entry = sanitizeAuditLogEntry({
        id: logId,
        kind: "edit",
        moduleId: "staff-ids",
        collectionKey: "staffAccounts",
        recordId: existing.id,
        recordLabel: `${updated.name} (${updated.email})`,
        summary: `Staff ID edited (${changedFields.map((c) => c.label).join(", ") || "details"})`,
        changedFields,
        beforeData: sanitizeStaffAccount(existing),
        afterData: sanitizeStaffAccount(updated),
        actorId: u.id,
        actorRole: u.role,
        actorName: u.name || u.id,
        timestamp: (/* @__PURE__ */ new Date()).toISOString(),
        status: "pending"
      });
      if (entry) {
        await persistAuditLogs([entry, ...curLogs]);
      }
    });
    broadcastSchoolUpdate("staff-accounts", ["office_docs"]);
    return res.json({
      ok: true,
      account: sanitizeStaffAccountForCaller(updated, u, respSecret)
    });
  };
  app2.patch(
    "/api/school/staff-accounts/:id",
    requireAuth,
    express.json({ limit: "12mb" }),
    handleUpdateStaffAccount
  );
  app2.put(
    "/api/school/staff-accounts/:id",
    requireAuth,
    express.json({ limit: "12mb" }),
    handleUpdateStaffAccount
  );
  app2.delete(
    "/api/school/staff-accounts/:id",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (!isMasterAdminUser(u)) {
        return res.status(403).json({
          ok: false,
          message: "\u09B6\u09BF\u0995\u09CD\u09B7\u0995 \u0993 \u0995\u09B0\u09CD\u09AE\u099A\u09BE\u09B0\u09C0 \u0986\u0987\u09A1\u09BF \u09AE\u09C1\u099B\u09C7 \u09AB\u09C7\u09B2\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09C1\u09A7\u09C1 \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8\u09C7\u09B0 \u0986\u099B\u09C7\u0964"
        });
      }
      const id = String(req.params.id || "").trim();
      const staffDelTenantId = getAuthTenantId(u);
      const curList = await resolveStaffAccountsForTenant(staffDelTenantId);
      const target = curList.find((x) => x.id === id);
      if (!target) {
        return res.status(404).json({ ok: false, message: "\u09B6\u09BF\u0995\u09CD\u09B7\u0995/\u0995\u09B0\u09CD\u09AE\u099A\u09BE\u09B0\u09C0 \u0986\u0987\u09A1\u09BF\u099F\u09BF \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
      }
      if (target.photoStoragePath) {
        await deleteStaffAccountPhotoFromSupabase(target.photoStoragePath);
      }
      const nextList = curList.filter((x) => x.id !== id);
      await persistStaffAccountsForTenant(staffDelTenantId, nextList);
      if (target.email) {
        revokedStaffBefore.set(target.email.trim().toLowerCase(), Date.now());
      }
      await queueAuditMutation(async () => {
        const logId = `aud-stf-del-${Date.now()}-${crypto2.randomUUID().slice(0, 6)}`;
        const archive = readStaffArchiveMap();
        archive[logId] = target;
        writeStaffArchiveMap(archive);
        const curLogs = await resolveAuditLogs();
        const entry = sanitizeAuditLogEntry({
          id: logId,
          kind: "delete",
          moduleId: "staff-ids",
          collectionKey: "staffAccounts",
          recordId: target.id,
          recordLabel: `${target.name} (${target.email})`,
          summary: `Staff ID moved to Recycle Bin`,
          changedFields: [],
          beforeData: sanitizeStaffAccount(target),
          afterData: null,
          actorId: u.id,
          actorRole: u.role,
          actorName: u.name || u.id,
          timestamp: (/* @__PURE__ */ new Date()).toISOString(),
          status: "pending"
        });
        if (entry) {
          await persistAuditLogs([entry, ...curLogs]);
        }
      });
      broadcastSchoolUpdate("staff-accounts", ["office_docs"]);
      return res.json({ ok: true });
    }
  );
  app2.get(
    "/api/staff/me/password",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (u.role === "student" || u.via !== "staff") {
        return res.status(403).json({
          ok: false,
          message: "\u098F\u0987 \u09B8\u09C1\u09AC\u09BF\u09A7\u09BE\u099F\u09BF \u09B6\u09C1\u09A7\u09C1 \u09B6\u09BF\u0995\u09CD\u09B7\u0995 \u0993 \u0995\u09B0\u09CD\u09AE\u099A\u09BE\u09B0\u09C0 \u0986\u0987\u09A1\u09BF\u09B0 \u099C\u09A8\u09CD\u09AF\u0964"
        });
      }
      const staffEmail = String(u.id || "").trim().toLowerCase();
      const [curList, sessionSecret] = await Promise.all([
        resolveStaffAccountsForTenant(getAuthTenantId(u)),
        resolveSessionSecret()
      ]);
      const matched = curList.find(
        (acc) => acc && acc.email && acc.email.trim().toLowerCase() === staffEmail
      );
      if (!matched) {
        return res.status(404).json({
          ok: false,
          message: "\u0986\u09AA\u09A8\u09BE\u09B0 \u09B6\u09BF\u0995\u09CD\u09B7\u0995/\u0995\u09B0\u09CD\u09AE\u099A\u09BE\u09B0\u09C0 \u0986\u0987\u09A1\u09BF\u099F\u09BF \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964"
        });
      }
      if (matched.active === false) {
        return res.status(403).json({
          ok: false,
          message: "\u098F\u0987 \u0986\u0987\u09A1\u09BF\u099F\u09BF \u09AC\u09B0\u09CD\u09A4\u09AE\u09BE\u09A8\u09C7 \u09A8\u09BF\u09B7\u09CD\u0995\u09CD\u09B0\u09BF\u09AF\u09BC \u0995\u09B0\u09BE \u09B9\u09AF\u09BC\u09C7\u099B\u09C7\u0964"
        });
      }
      res.setHeader("Cache-Control", "no-store");
      return res.json({
        ok: true,
        email: matched.email,
        name: matched.name,
        designation: matched.designation,
        passwordPlain: decryptStudentPassword(matched.encPassword, sessionSecret),
        updatedAt: matched.updatedAt || ""
      });
    }
  );
  const handleStaffSelfPasswordChange = async (req, res) => {
    const u = req.authUser;
    if (await rejectIfSiteLocked(req, res, u)) return;
    if (u.role === "student" || u.via !== "staff") {
      return res.status(403).json({
        ok: false,
        message: "\u098F\u0987 \u09B8\u09C1\u09AC\u09BF\u09A7\u09BE\u099F\u09BF \u09B6\u09C1\u09A7\u09C1 \u09B6\u09BF\u0995\u09CD\u09B7\u0995 \u0993 \u0995\u09B0\u09CD\u09AE\u099A\u09BE\u09B0\u09C0 \u0986\u0987\u09A1\u09BF\u09B0 \u099C\u09A8\u09CD\u09AF\u0964"
      });
    }
    const b = req.body || {};
    const currentPassword = typeof b.currentPassword === "string" ? b.currentPassword : "";
    const newPassword = typeof b.newPassword === "string" ? b.newPassword : "";
    const confirmPassword = typeof b.confirmPassword === "string" ? b.confirmPassword : newPassword;
    if (!currentPassword) {
      return res.status(400).json({
        ok: false,
        message: "\u09AC\u09B0\u09CD\u09A4\u09AE\u09BE\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B2\u09BF\u0996\u09C1\u09A8\u0964"
      });
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      return res.status(400).json({
        ok: false,
        message: "\u09A8\u09A4\u09C1\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0995\u09AE\u09AA\u0995\u09CD\u09B7\u09C7 \u09EC \u0985\u0995\u09CD\u09B7\u09B0\u09C7\u09B0 (\u09B8\u09B0\u09CD\u09AC\u09CB\u099A\u09CD\u099A \u09E7\u09E8\u09EE \u0985\u0995\u09CD\u09B7\u09B0) \u09B9\u09A4\u09C7 \u09B9\u09AC\u09C7\u0964"
      });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        ok: false,
        message: "\u09A8\u09A4\u09C1\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0993 \u09A8\u09BF\u09B6\u09CD\u099A\u09BF\u09A4\u0995\u09B0\u09A3 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09AE\u09BF\u09B2\u099B\u09C7 \u09A8\u09BE\u0964"
      });
    }
    const staffEmail = String(u.id || "").trim().toLowerCase();
    const curList = await resolveStaffAccountsForTenant(getAuthTenantId(u));
    const matched = curList.find(
      (acc) => acc && acc.email && acc.email.trim().toLowerCase() === staffEmail
    );
    if (!matched) {
      return res.status(404).json({
        ok: false,
        message: "\u0986\u09AA\u09A8\u09BE\u09B0 \u09B6\u09BF\u0995\u09CD\u09B7\u0995/\u0995\u09B0\u09CD\u09AE\u099A\u09BE\u09B0\u09C0 \u0986\u0987\u09A1\u09BF\u099F\u09BF \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964"
      });
    }
    if (matched.active === false) {
      return res.status(403).json({
        ok: false,
        message: "\u098F\u0987 \u0986\u0987\u09A1\u09BF\u099F\u09BF \u09AC\u09B0\u09CD\u09A4\u09AE\u09BE\u09A8\u09C7 \u09A8\u09BF\u09B7\u09CD\u0995\u09CD\u09B0\u09BF\u09AF\u09BC \u0995\u09B0\u09BE \u09B9\u09AF\u09BC\u09C7\u099B\u09C7\u0964"
      });
    }
    if (!matched.salt || !matched.hash || !verifyScryptPassword(currentPassword, matched.salt, matched.hash)) {
      return res.status(401).json({
        ok: false,
        message: "\u09AC\u09B0\u09CD\u09A4\u09AE\u09BE\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1\u099F\u09BF \u09B8\u09A0\u09BF\u0995 \u09A8\u09AF\u09BC\u0964"
      });
    }
    const [{ salt, hash }, sessionSecret] = await Promise.all([
      hashPasswordAsync(newPassword),
      resolveSessionSecret()
    ]);
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const updated = {
      ...matched,
      salt,
      hash,
      encPassword: encryptStudentPassword(newPassword, sessionSecret),
      updatedAt: nowIso
    };
    const nextList = curList.map((x) => x.id === matched.id ? updated : x);
    const saved = await persistStaffAccountsForTenant(getAuthTenantId(u), nextList);
    if (!saved) {
      return res.status(500).json({
        ok: false,
        message: "\u09A8\u09A4\u09C1\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964 \u0985\u09A8\u09C1\u0997\u09CD\u09B0\u09B9 \u0995\u09B0\u09C7 \u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8\u0964"
      });
    }
    revokedStaffBefore.set(staffEmail, Date.now());
    await queueAuditMutation(async () => {
      const logId = `aud-stf-pw-${Date.now()}-${crypto2.randomUUID().slice(0, 6)}`;
      const curLogs = await resolveAuditLogs();
      const entry = sanitizeAuditLogEntry({
        id: logId,
        kind: "edit",
        moduleId: "staff-ids",
        collectionKey: "staffAccounts",
        recordId: updated.id,
        recordLabel: `${updated.name} (${updated.email})`,
        summary: "Staff user changed own password",
        changedFields: [
          {
            field: "password",
            label: "Password",
            before: "\u2022\u2022\u2022\u2022\u2022\u2022",
            after: "\u2022\u2022\u2022\u2022\u2022\u2022 (Changed by user)"
          }
        ],
        beforeData: sanitizeStaffAccount(matched),
        afterData: sanitizeStaffAccount(updated),
        actorId: u.id,
        actorRole: u.role,
        actorName: updated.name || u.name || u.id,
        timestamp: nowIso,
        status: "pending"
      });
      if (entry) {
        await persistAuditLogs([entry, ...curLogs]);
      }
    });
    const modulePermissions = sanitizeModulePermissions(updated.modulePermissions);
    const dashboardWidgets = sanitizeDashboardWidgets(updated.dashboardWidgets);
    const freshUser = {
      id: updated.email,
      role: "admin",
      year: u.year,
      name: updated.name,
      designation: updated.designation,
      phone: updated.phone,
      photoUrl: updated.photoUrl || "",
      isSuper: false,
      isMasterAdmin: false,
      allowedModules: Object.keys(modulePermissions),
      modulePermissions,
      ...dashboardWidgets !== void 0 ? { dashboardWidgets } : {},
      via: "staff"
    };
    const token = signToken(freshUser, sessionSecret);
    broadcastSchoolUpdate("staff-accounts", ["office_docs"]);
    res.setHeader("Cache-Control", "no-store");
    return res.json({
      ok: true,
      passwordPlain: newPassword,
      updatedAt: nowIso,
      token,
      user: freshUser
    });
  };
  app2.patch(
    "/api/staff/me/password",
    requireAuth,
    handleStaffSelfPasswordChange
  );
  app2.put(
    "/api/staff/me/password",
    requireAuth,
    handleStaffSelfPasswordChange
  );
  app2.get(
    "/api/developer/accounts",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (u.role !== "developer") {
        return res.status(403).json({
          ok: false,
          message: "\u098F\u0987 \u09A4\u09A5\u09CD\u09AF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0 \u09AA\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09BF\u09A4\u0964"
        });
      }
      const envMasterPw = getEnvMasterPassword();
      const resolvedMaster = await resolveClaimedMaster();
      const masterStore = readAuthStore();
      const activeMasterEmail = resolvedMaster?.email || MASTER_ADMIN_EMAIL;
      const envDevEmail = getEnvDeveloperEmail();
      const envDevPw = getEnvDeveloperPassword();
      const resolvedDev = await resolveClaimedDeveloper();
      const devStore = readJsonFile(DEVELOPER_AUTH_FILE, {});
      const [rawStaffList, studentAuthMap, sessionSecret, vault] = await Promise.all([
        resolveStaffAccounts(),
        resolveStudentAuthMap(),
        resolveSessionSecret(),
        resolveCredentialVault()
      ]);
      const staffList = rawStaffList.map((acc) => ({
        ...sanitizeStaffAccount(acc),
        passwordPlain: decryptStudentPassword(acc.encPassword, sessionSecret)
      }));
      const studentAccounts = Object.values(studentAuthMap).filter((e) => e && e.userId).map((e) => ({
        userId: e.userId,
        name: e.name || "",
        cls: e.cls || "",
        section: e.section || "",
        year: e.year || "",
        admissionId: e.admissionId || "",
        linkedStudentId: e.linkedStudentId || "",
        directActive: Boolean(e.directActive),
        passwordPlain: decryptStudentPassword(e.encPassword, sessionSecret),
        createdAt: e.createdAt || ""
      })).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      const masterPasswordPlain = envMasterPw || decryptStudentPassword(vault.masterEncPassword, sessionSecret);
      const developerPasswordPlain = envDevPw || decryptStudentPassword(vault.developerEncPassword, sessionSecret);
      return res.json({
        ok: true,
        masterAccount: {
          email: activeMasterEmail,
          passwordPlain: masterPasswordPlain,
          configured: Boolean(envMasterPw || resolvedMaster),
          envManaged: Boolean(envMasterPw),
          updatedAt: typeof masterStore.updatedAt === "string" ? masterStore.updatedAt : ""
        },
        developerAccount: {
          email: envDevEmail || resolvedDev?.email || u.id,
          passwordPlain: developerPasswordPlain,
          configured: Boolean(envDevPw || resolvedDev),
          envManaged: Boolean(envDevPw),
          emailEnvPinned: Boolean(envDevEmail),
          updatedAt: typeof devStore.updatedAt === "string" ? devStore.updatedAt : ""
        },
        staffAccounts: staffList,
        studentAccounts
      });
    }
  );
  app2.get(
    "/api/developer/master-account",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (!isDefaultMasterOrPlatform(u)) {
        return res.status(403).json({
          ok: false,
          message: "\u098F\u0987 \u09A4\u09A5\u09CD\u09AF \u09A6\u09C7\u0996\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09C1\u09A7\u09C1 \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u0993 \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09C7\u09B0 \u0986\u099B\u09C7\u0964"
        });
      }
      const envMasterPw = getEnvMasterPassword();
      const [resolvedMaster, sessionSecret, vault] = await Promise.all([
        resolveClaimedMaster(),
        resolveSessionSecret(),
        resolveCredentialVault()
      ]);
      const masterStore = readAuthStore();
      const activeMasterEmail = resolvedMaster?.email || MASTER_ADMIN_EMAIL;
      const masterPasswordPlain = envMasterPw || decryptStudentPassword(vault.masterEncPassword, sessionSecret);
      res.setHeader("Cache-Control", "no-store");
      return res.json({
        ok: true,
        masterAccount: {
          email: activeMasterEmail,
          passwordPlain: masterPasswordPlain,
          configured: Boolean(envMasterPw || resolvedMaster),
          envManaged: Boolean(envMasterPw),
          updatedAt: typeof masterStore.updatedAt === "string" ? masterStore.updatedAt : ""
        }
      });
    }
  );
  const handleSaveMasterAccount = async (req, res) => {
    const u = req.authUser;
    if (await rejectIfSiteLocked(req, res, u)) return;
    if (!isDefaultMasterOrPlatform(u)) {
      return res.status(403).json({
        ok: false,
        message: "\u098F\u0987 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8\u09C7\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09C1\u09A7\u09C1 \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u0993 \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09C7\u09B0 \u0986\u099B\u09C7\u0964"
      });
    }
    if (getEnvMasterPassword()) {
      return res.status(409).json({
        ok: false,
        error: "ENV_PASSWORD_MANAGED",
        message: "MASTER_ADMIN_PASSWORD \u098F\u09A8\u09AD\u09BE\u09AF\u09BC\u09B0\u09A8\u09AE\u09C7\u09A8\u09CD\u099F \u09AD\u09C7\u09B0\u09BF\u09AF\u09BC\u09C7\u09AC\u09B2 \u09A5\u09C7\u0995\u09C7 \u09A8\u09BF\u09B0\u09CD\u09A7\u09BE\u09B0\u09BF\u09A4 \u0986\u099B\u09C7; \u09B8\u09C7\u0996\u09BE\u09A8 \u09A5\u09C7\u0995\u09C7 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8 \u0995\u09B0\u09C1\u09A8\u0964"
      });
    }
    const existingMaster = await resolveClaimedMaster();
    const rawEmail = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const nextEmail = rawEmail || existingMaster?.email || MASTER_ADMIN_EMAIL;
    const newPassword = typeof req.body?.newPassword === "string" ? req.body.newPassword : typeof req.body?.password === "string" ? req.body.password : "";
    if (!nextEmail || !isValidEmailFormat(nextEmail)) {
      return res.status(400).json({
        ok: false,
        message: "\u09B8\u09A0\u09BF\u0995 \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u0987\u09AE\u09C7\u0987\u09B2 (User ID) \u09A6\u09BF\u09A8\u0964"
      });
    }
    const activeDev = await resolveClaimedDeveloper();
    const activeDevEmail = getEnvDeveloperEmail() || activeDev?.email || (u.role === "developer" ? u.id : "");
    if (activeDevEmail && nextEmail === activeDevEmail.toLowerCase()) {
      return res.status(409).json({
        ok: false,
        message: "\u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u0993 \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09C7\u09B0 User ID \u098F\u0995 \u09B9\u09A4\u09C7 \u09AA\u09BE\u09B0\u09AC\u09C7 \u09A8\u09BE\u0964"
      });
    }
    const staffList = await resolveStaffAccounts();
    if (staffList.some((acc) => acc && acc.email && acc.email.trim().toLowerCase() === nextEmail)) {
      return res.status(409).json({
        ok: false,
        message: "\u098F\u0987 \u0987\u09AE\u09C7\u0987\u09B2\u099F\u09BF \u0987\u09A4\u09BF\u09AE\u09A7\u09CD\u09AF\u09C7\u0987 \u098F\u0995\u099F\u09BF \u09B8\u09CD\u099F\u09BE\u09AB \u0985\u09CD\u09AF\u09BE\u0995\u09BE\u0989\u09A8\u09CD\u099F\u09C7 \u09AC\u09CD\u09AF\u09AC\u09B9\u09C3\u09A4 \u09B9\u099A\u09CD\u099B\u09C7\u0964"
      });
    }
    let salt = existingMaster?.salt || "";
    let hash = existingMaster?.hash || "";
    if (newPassword) {
      if (newPassword.length < 6 || newPassword.length > 128) {
        return res.status(400).json({
          ok: false,
          message: "\u09A8\u09A4\u09C1\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0995\u09AE\u09AA\u0995\u09CD\u09B7\u09C7 \u09EC \u0985\u0995\u09CD\u09B7\u09B0\u09C7\u09B0 \u09B9\u09A4\u09C7 \u09B9\u09AC\u09C7\u0964"
        });
      }
      const cred = await hashPasswordAsync(newPassword);
      salt = cred.salt;
      hash = cred.hash;
    }
    if (!salt || !hash) {
      return res.status(400).json({
        ok: false,
        message: "\u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09A4\u09C8\u09B0\u09BF \u0995\u09B0\u09A4\u09C7 \u0995\u09AE\u09AA\u0995\u09CD\u09B7\u09C7 \u09EC \u0985\u0995\u09CD\u09B7\u09B0\u09C7\u09B0 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09A6\u09BF\u09A8\u0964"
      });
    }
    const sessionSecret = await resolveSessionSecret();
    const nextMaster = { email: nextEmail, salt, hash };
    claimedMaster = nextMaster;
    const updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    let savedLocal = false;
    try {
      writeAuthStore({
        email: nextEmail,
        salt,
        hash,
        sessionSecret,
        updatedAt
      });
      savedLocal = true;
    } catch {
    }
    const savedDb = await saveMasterAuthToSupabase(nextMaster);
    if (!savedLocal && !savedDb) {
      return res.status(500).json({
        ok: false,
        message: "\u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09A4\u09A5\u09CD\u09AF \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964"
      });
    }
    if (newPassword) {
      await updateCredentialVault({ masterEncPassword: encryptStudentPassword(newPassword, sessionSecret) });
    }
    revokedMasterBefore = Date.now();
    const vault = await resolveCredentialVault();
    let freshToken;
    let freshUser;
    if (u.role === "master") {
      freshUser = {
        id: nextEmail,
        role: "master",
        year: u.year || "\u09E8\u09E6\u09E8\u09EC",
        isSuper: true,
        isMasterAdmin: true,
        allowedModules: ALL_MODULES,
        via: "master"
      };
      freshToken = signToken(freshUser, sessionSecret);
    }
    res.setHeader("Cache-Control", "no-store");
    return res.json({
      ok: true,
      email: nextEmail,
      passwordPlain: decryptStudentPassword(vault.masterEncPassword, sessionSecret),
      updatedAt,
      ...freshToken ? { token: freshToken, user: freshUser } : {}
    });
  };
  app2.post("/api/developer/master-account", requireAuth, handleSaveMasterAccount);
  app2.patch("/api/developer/master-account", requireAuth, handleSaveMasterAccount);
  app2.delete(
    "/api/developer/master-account",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (u.role !== "developer") {
        return res.status(403).json({
          ok: false,
          message: "\u098F\u0987 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8\u09C7\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09C7\u09B0 \u0986\u099B\u09C7\u0964"
        });
      }
      if (getEnvMasterPassword()) {
        return res.status(409).json({
          ok: false,
          error: "ENV_PASSWORD_MANAGED",
          message: "MASTER_ADMIN_PASSWORD \u098F\u09A8\u09AD\u09BE\u09AF\u09BC\u09B0\u09A8\u09AE\u09C7\u09A8\u09CD\u099F \u09AD\u09C7\u09B0\u09BF\u09AF\u09BC\u09C7\u09AC\u09B2 \u09A5\u09C7\u0995\u09C7 \u09A8\u09BF\u09B0\u09CD\u09A7\u09BE\u09B0\u09BF\u09A4 \u0986\u099B\u09C7\u0964"
        });
      }
      const sessionSecret = await resolveSessionSecret();
      claimedMaster = null;
      revokedMasterBefore = Date.now();
      try {
        writeAuthStore({
          sessionSecret,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      } catch {
      }
      await Promise.all([
        deleteMasterAuthFromSupabase(),
        updateCredentialVault({ masterEncPassword: "" })
      ]);
      return res.json({ ok: true });
    }
  );
  const handleSaveDeveloperAccount = async (req, res) => {
    const u = req.authUser;
    if (u.role !== "developer") {
      return res.status(403).json({
        ok: false,
        message: "\u098F\u0987 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8\u09C7\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09C7\u09B0 \u0986\u099B\u09C7\u0964"
      });
    }
    if (getEnvDeveloperPassword()) {
      return res.status(409).json({
        ok: false,
        error: "ENV_PASSWORD_MANAGED",
        message: "DEVELOPER_PASSWORD \u098F\u09A8\u09AD\u09BE\u09AF\u09BC\u09B0\u09A8\u09AE\u09C7\u09A8\u09CD\u099F \u09AD\u09C7\u09B0\u09BF\u09AF\u09BC\u09C7\u09AC\u09B2 \u09A5\u09C7\u0995\u09C7 \u09A8\u09BF\u09B0\u09CD\u09A7\u09BE\u09B0\u09BF\u09A4 \u0986\u099B\u09C7; \u09B8\u09C7\u0996\u09BE\u09A8 \u09A5\u09C7\u0995\u09C7 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8 \u0995\u09B0\u09C1\u09A8\u0964"
      });
    }
    const envDevEmail = getEnvDeveloperEmail();
    const existingDev = await resolveClaimedDeveloper();
    const activeMasterEmail = await resolveActiveMasterEmail();
    const rawEmail = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const nextEmail = envDevEmail || rawEmail || existingDev?.email || u.id;
    const newPassword = typeof req.body?.newPassword === "string" ? req.body.newPassword : typeof req.body?.password === "string" ? req.body.password : "";
    if (!nextEmail || !isValidEmailFormat(nextEmail) || nextEmail === activeMasterEmail) {
      return res.status(400).json({
        ok: false,
        message: "\u09B8\u09A0\u09BF\u0995 \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0 \u0987\u09AE\u09C7\u0987\u09B2 \u09A0\u09BF\u0995\u09BE\u09A8\u09BE \u09A6\u09BF\u09A8 (\u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u0987\u09AE\u09C7\u0987\u09B2\u09C7\u09B0 \u099A\u09C7\u09DF\u09C7 \u0986\u09B2\u09BE\u09A6\u09BE \u09B9\u09A4\u09C7 \u09B9\u09AC\u09C7)\u0964"
      });
    }
    if (envDevEmail && rawEmail && rawEmail !== envDevEmail) {
      return res.status(400).json({
        ok: false,
        message: "\u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0\u09C7 DEVELOPER_EMAIL \u09A8\u09BF\u09B0\u09CD\u09A7\u09BE\u09B0\u09BF\u09A4 \u0986\u099B\u09C7 \u2014 \u0987\u09AE\u09C7\u0987\u09B2 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8 \u0995\u09B0\u09BE \u09AF\u09BE\u09AC\u09C7 \u09A8\u09BE\u0964"
      });
    }
    let salt = existingDev?.salt || "";
    let hash = existingDev?.hash || "";
    if (newPassword) {
      if (newPassword.length < 6 || newPassword.length > 128) {
        return res.status(400).json({
          ok: false,
          message: "\u09A8\u09A4\u09C1\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0995\u09AE\u09AA\u0995\u09CD\u09B7\u09C7 \u09EC \u0985\u0995\u09CD\u09B7\u09B0\u09C7\u09B0 \u09B9\u09A4\u09C7 \u09B9\u09AC\u09C7\u0964"
        });
      }
      const cred = await hashPasswordAsync(newPassword);
      salt = cred.salt;
      hash = cred.hash;
    }
    if (!salt || !hash) {
      return res.status(400).json({
        ok: false,
        message: "\u09AA\u09CD\u09B0\u09A5\u09AE\u09AC\u09BE\u09B0 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09A4\u09C7 \u09A8\u09A4\u09C1\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B2\u09BF\u0996\u09C1\u09A8\u0964"
      });
    }
    const nextDev = { email: nextEmail, salt, hash };
    claimedDeveloper = nextDev;
    const updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    let savedLocal = false;
    try {
      writeJsonFile(DEVELOPER_AUTH_FILE, {
        email: nextEmail,
        salt,
        hash,
        updatedAt
      });
      savedLocal = true;
    } catch {
    }
    const savedDb = await saveDeveloperAuthToSupabase(nextDev);
    if (!savedLocal && !savedDb) {
      return res.status(500).json({
        ok: false,
        message: "\u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0 \u09A4\u09A5\u09CD\u09AF \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964"
      });
    }
    const secret = await resolveSessionSecret();
    if (newPassword) {
      await updateCredentialVault({ developerEncPassword: encryptStudentPassword(newPassword, secret) });
    }
    const nextUser = {
      id: nextEmail,
      role: "developer",
      year: u.year || "\u09E8\u09E6\u09E8\u09EC",
      isSuper: true,
      isMasterAdmin: true,
      allowedModules: ALL_MODULES,
      via: "developer"
    };
    const token = signToken(nextUser, secret);
    const vault = await resolveCredentialVault();
    return res.json({
      ok: true,
      email: nextEmail,
      passwordPlain: decryptStudentPassword(vault.developerEncPassword, secret),
      updatedAt,
      user: nextUser,
      token
    });
  };
  app2.post("/api/developer/developer-account", requireAuth, handleSaveDeveloperAccount);
  app2.patch("/api/developer/developer-account", requireAuth, handleSaveDeveloperAccount);
  app2.delete(
    "/api/developer/developer-account",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (u.role !== "developer") {
        return res.status(403).json({
          ok: false,
          message: "\u098F\u0987 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8\u09C7\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09C7\u09B0 \u0986\u099B\u09C7\u0964"
        });
      }
      if (getEnvDeveloperPassword()) {
        return res.status(409).json({
          ok: false,
          error: "ENV_PASSWORD_MANAGED",
          message: "DEVELOPER_PASSWORD \u098F\u09A8\u09AD\u09BE\u09AF\u09BC\u09B0\u09A8\u09AE\u09C7\u09A8\u09CD\u099F \u09AD\u09C7\u09B0\u09BF\u09AF\u09BC\u09C7\u09AC\u09B2 \u09A5\u09C7\u0995\u09C7 \u09A8\u09BF\u09B0\u09CD\u09A7\u09BE\u09B0\u09BF\u09A4 \u0986\u099B\u09C7\u0964"
        });
      }
      claimedDeveloper = null;
      revokedDeveloperBefore = Date.now();
      writeJsonFile(DEVELOPER_AUTH_FILE, { updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
      await Promise.all([
        deleteDeveloperAuthFromSupabase(),
        updateCredentialVault({ developerEncPassword: "" })
      ]);
      return res.json({ ok: true });
    }
  );
  app2.get("/api/school/favicon", async (_req, res) => {
    const brand = await resolveSiteBranding() || { ...DEFAULT_SITE_BRANDING };
    return res.json({ ok: true, faviconUrl: brand.faviconUrl || "" });
  });
  app2.put(
    "/api/school/favicon",
    requireAuth,
    express.json({ limit: "3mb" }),
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !isMasterAdminUser(u) && !canEditAnyModule(u, ["settings"])) {
        return res.status(403).json({
          ok: false,
          message: "\u0993\u09AF\u09BC\u09C7\u09AC\u09B8\u09BE\u0987\u099F \u09AB\u09CD\u09AF\u09BE\u09AD\u09BF\u0995\u09A8 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8\u09C7\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AC\u09BE \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09C7\u09B0 \u0986\u099B\u09C7\u0964"
        });
      }
      const existing = await resolveSiteBranding() || DEFAULT_SITE_BRANDING;
      const saved = await persistSiteBranding({ faviconUrl: req.body?.faviconUrl || "" }, existing);
      return res.json({ ok: true, faviconUrl: saved.faviconUrl || "" });
    }
  );
  app2.delete(
    "/api/school/favicon",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !isMasterAdminUser(u) && !canEditAnyModule(u, ["settings"])) {
        return res.status(403).json({
          ok: false,
          message: "\u0993\u09AF\u09BC\u09C7\u09AC\u09B8\u09BE\u0987\u099F \u09AB\u09CD\u09AF\u09BE\u09AD\u09BF\u0995\u09A8 \u09AE\u09C1\u099B\u09C7 \u09AB\u09C7\u09B2\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AC\u09BE \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09C7\u09B0 \u0986\u099B\u09C7\u0964"
        });
      }
      const existing = await resolveSiteBranding() || DEFAULT_SITE_BRANDING;
      const saved = await persistSiteBranding({ ...existing, faviconUrl: "" }, existing);
      return res.json({ ok: true, faviconUrl: saved.faviconUrl || "" });
    }
  );
  app2.get("/api/school/header-logo", async (_req, res) => {
    const brand = await resolveSiteBranding() || { ...DEFAULT_SITE_BRANDING };
    return res.json({ ok: true, headerLogo: brand.headerLogo || "" });
  });
  app2.put(
    "/api/school/header-logo",
    requireAuth,
    express.json({ limit: "3mb" }),
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !isMasterAdminUser(u) && !canEditAnyModule(u, ["settings"])) {
        return res.status(403).json({
          ok: false,
          message: "\u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u09C7\u09B0 \u09B9\u09C7\u09A1\u09BE\u09B0 \u09B2\u09CB\u0997\u09CB \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8\u09C7\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AC\u09BE \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09C7\u09B0 \u0986\u099B\u09C7\u0964"
        });
      }
      const existing = await resolveSiteBranding() || DEFAULT_SITE_BRANDING;
      const saved = await persistSiteBranding({ ...existing, headerLogo: req.body?.headerLogo || "" }, existing);
      return res.json({ ok: true, headerLogo: saved.headerLogo || "" });
    }
  );
  app2.delete(
    "/api/school/header-logo",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !isMasterAdminUser(u) && !canEditAnyModule(u, ["settings"])) {
        return res.status(403).json({
          ok: false,
          message: "\u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u09C7\u09B0 \u09B9\u09C7\u09A1\u09BE\u09B0 \u09B2\u09CB\u0997\u09CB \u09AE\u09C1\u099B\u09C7 \u09AB\u09C7\u09B2\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AC\u09BE \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09C7\u09B0 \u0986\u099B\u09C7\u0964"
        });
      }
      const existing = await resolveSiteBranding() || DEFAULT_SITE_BRANDING;
      const saved = await persistSiteBranding({ ...existing, headerLogo: "" }, existing);
      return res.json({ ok: true, headerLogo: saved.headerLogo || "" });
    }
  );
  const THEME_KEYS = [
    "themeHeaderColor1",
    "themeHeaderColor2",
    "themeBodyColor1",
    "themeBodyColor2",
    "themeFooterColor1",
    "themeFooterColor2",
    "themeGlassAnimSpeed"
  ];
  const pickThemeFields = (brand) => {
    const out = {};
    for (const k of THEME_KEYS) out[k] = brand[k] || "";
    if (!out.themeGlassAnimSpeed) out.themeGlassAnimSpeed = "normal";
    return out;
  };
  app2.get("/api/school/theme", async (_req, res) => {
    const brand = await resolveSiteBranding() || { ...DEFAULT_SITE_BRANDING };
    return res.json({ ok: true, theme: pickThemeFields(brand) });
  });
  app2.put(
    "/api/school/theme",
    requireAuth,
    express.json({ limit: "256kb" }),
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !isMasterAdminUser(u) && !canEditAnyModule(u, ["settings"])) {
        return res.status(403).json({
          ok: false,
          message: "\u0993\u09AF\u09BC\u09C7\u09AC\u09B8\u09BE\u0987\u099F\u09C7\u09B0 \u09B0\u0999 \u0993 \u09A5\u09BF\u09AE \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8\u09C7\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AC\u09BE \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09C7\u09B0 \u0986\u099B\u09C7\u0964"
        });
      }
      const existing = await resolveSiteBranding() || DEFAULT_SITE_BRANDING;
      const bodyObj = req.body && typeof req.body === "object" ? req.body : {};
      const patchObj = { ...existing };
      for (const k of THEME_KEYS) {
        if (k in bodyObj) patchObj[k] = bodyObj[k];
      }
      const saved = await persistSiteBranding(patchObj, existing);
      return res.json({ ok: true, theme: pickThemeFields(saved) });
    }
  );
  app2.delete(
    "/api/school/theme",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !isMasterAdminUser(u) && !canEditAnyModule(u, ["settings"])) {
        return res.status(403).json({
          ok: false,
          message: "\u0993\u09AF\u09BC\u09C7\u09AC\u09B8\u09BE\u0987\u099F\u09C7\u09B0 \u09B0\u0999 \u09B0\u09BF\u09B8\u09C7\u099F \u0995\u09B0\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AC\u09BE \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09C7\u09B0 \u0986\u099B\u09C7\u0964"
        });
      }
      const existing = await resolveSiteBranding() || DEFAULT_SITE_BRANDING;
      const saved = await persistSiteBranding(
        {
          ...existing,
          themeHeaderColor1: "",
          themeHeaderColor2: "",
          themeBodyColor1: "",
          themeBodyColor2: "",
          themeFooterColor1: "",
          themeFooterColor2: "",
          themeGlassAnimSpeed: "normal"
        },
        existing
      );
      return res.json({ ok: true, theme: pickThemeFields(saved) });
    }
  );
  app2.get(
    "/api/developer/profile",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (u.role === "student" || !isDefaultMasterOrPlatform(u)) {
        return res.status(403).json({
          ok: false,
          message: "\u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0 \u09A4\u09A5\u09CD\u09AF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0 \u09AC\u09BE \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09A6\u09C7\u0996\u09A4\u09C7 \u0993 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8 \u0995\u09B0\u09A4\u09C7 \u09AA\u09BE\u09B0\u09AC\u09C7\u09A8\u0964"
        });
      }
      const profile = await resolveDeveloperProfile() || { ...DEFAULT_DEV_PROFILE };
      return res.json({ ok: true, profile });
    }
  );
  app2.put(
    "/api/developer/profile",
    requireAuth,
    express.json({ limit: "6mb" }),
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !isDefaultMasterOrPlatform(u)) {
        return res.status(403).json({
          ok: false,
          message: "\u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0 \u09A4\u09A5\u09CD\u09AF \u0993 \u099B\u09AC\u09BF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u0985\u09A5\u09AC\u09BE \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8 \u0995\u09B0\u09A4\u09C7 \u09AA\u09BE\u09B0\u09AC\u09C7\u09A8\u0964"
        });
      }
      const rawBody = req.body?.profile && typeof req.body.profile === "object" ? req.body.profile : req.body;
      const existing = await resolveDeveloperProfile() || DEFAULT_DEV_PROFILE;
      const sanitized = sanitizeDeveloperProfile(rawBody, existing);
      if (sanitized.devPhoto && sanitized.devPhoto.startsWith("data:image/")) {
        try {
          const uploaded = await uploadStaffAccountPhotoToSupabase(sanitized.devPhoto);
          if (uploaded.url) sanitized.devPhoto = uploaded.url;
        } catch {
        }
      }
      const saved = await persistDeveloperProfile(sanitized);
      return res.json({ ok: true, profile: saved });
    }
  );
  app2.delete(
    "/api/developer/profile",
    requireAuth,
    express.json({ limit: "256kb" }),
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !isDefaultMasterOrPlatform(u)) {
        return res.status(403).json({
          ok: false,
          message: "\u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0 \u09A4\u09A5\u09CD\u09AF \u0993 \u099B\u09AC\u09BF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u0985\u09A5\u09AC\u09BE \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0 \u09AE\u09C1\u099B\u09A4\u09C7 \u09AA\u09BE\u09B0\u09AC\u09C7\u09A8\u0964"
        });
      }
      const mode = String(req.body?.mode || req.query?.mode || "clear").trim().toLowerCase();
      const existing = await resolveDeveloperProfile() || DEFAULT_DEV_PROFILE;
      let nextProfile;
      if (mode === "photo") {
        nextProfile = { ...existing, devPhoto: "" };
      } else if (mode === "reset") {
        nextProfile = { ...DEFAULT_DEV_PROFILE };
      } else {
        nextProfile = {};
        for (const k of DEV_SETTING_KEYS) {
          nextProfile[k] = "";
        }
      }
      const saved = await persistDeveloperProfile(nextProfile);
      return res.json({ ok: true, mode, profile: saved });
    }
  );
  app2.get("/api/developer/site-control", async (_req, res) => {
    const control = await resolveSiteBillingControl();
    return res.json({ ok: true, control });
  });
  app2.put(
    "/api/developer/site-control",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (u.role !== "developer") {
        return res.status(403).json({
          ok: false,
          message: "\u0993\u09AF\u09BC\u09C7\u09AC\u09B8\u09BE\u0987\u099F \u0985\u09A8/\u0985\u09AB \u0993 \u09AC\u09BF\u09B2\u09BF\u0982 \u0995\u09A8\u09CD\u099F\u09CD\u09B0\u09CB\u09B2 \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0 \u09AA\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09BF\u09A4\u0964"
        });
      }
      const b = req.body && typeof req.body === "object" ? req.body : {};
      const current = await resolveSiteBillingControl();
      const patch = {};
      if (b.mode === "on") {
        patch.billingNotice = false;
        patch.finalLock = false;
      } else {
        if (typeof b.billingNotice === "boolean") patch.billingNotice = b.billingNotice;
        if (typeof b.finalLock === "boolean") patch.finalLock = b.finalLock;
      }
      const control = await persistSiteBillingControl({ ...current, ...patch }, u.id);
      return res.json({ ok: true, control });
    }
  );
  app2.get(
    "/api/audit-logs",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      if (u.role === "student") {
        return res.status(403).json({
          ok: false,
          message: "\u09B2\u0997 \u09B9\u09BF\u09B8\u09CD\u099F\u09CB\u09B0\u09BF \u0993 \u09B0\u09BF\u09B8\u09BE\u0987\u0995\u09C7\u09B2 \u09AC\u09BF\u09A8 \u09A6\u09C7\u0996\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0\u09A6\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF \u09AA\u09CD\u09B0\u09AF\u09CB\u099C\u09CD\u09AF \u09A8\u09AF\u09BC\u0964"
        });
      }
      const forceRemote = String(req.query?.force || "") === "1";
      const logs = await resolveAuditLogsForTenant(getAuthTenantId(u), forceRemote);
      return res.json({ ok: true, logs });
    }
  );
  app2.post(
    "/api/audit-logs/record",
    requireAuth,
    express.json({ limit: "12mb" }),
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student") {
        return res.status(403).json({
          ok: false,
          message: "\u09B2\u0997 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3\u09C7\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09A8\u09C7\u0987\u0964"
        });
      }
      const rawEntries = Array.isArray(req.body?.entries) ? req.body.entries : [];
      if (rawEntries.length === 0) {
        return res.json({ ok: true, added: [] });
      }
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const added = [];
      for (const item of rawEntries.slice(0, 60)) {
        if (!item || typeof item !== "object" || Array.isArray(item)) continue;
        const obj = item;
        const clean = sanitizeAuditLogEntry({
          ...obj,
          id: typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : `aud-${Date.now()}-${crypto2.randomUUID().slice(0, 8)}`,
          // Derive actor & initial pending status strictly on the server
          actorId: u.id,
          actorRole: u.role,
          actorName: u.name || u.id,
          timestamp: nowIso,
          status: "pending",
          reviewedBy: "",
          reviewedRole: "",
          reviewedAt: "",
          signature: "",
          reviewNote: ""
        });
        if (clean) added.push(clean);
      }
      if (added.length === 0) {
        return res.json({ ok: true, added: [] });
      }
      const auditTid = getAuthTenantId(u);
      const nextLogs = await queueAuditMutation(async () => {
        const cur = await resolveAuditLogsForTenant(auditTid);
        const existingIds = new Set(cur.map((x) => x.id));
        const uniqueNew = added.filter((x) => !existingIds.has(x.id));
        if (uniqueNew.length === 0) return cur;
        return persistAuditLogsForTenant(auditTid, [...uniqueNew, ...cur]);
      });
      if (isDefaultTenant(auditTid)) broadcastSchoolUpdate("audit-logs", ["office_docs"]);
      return res.json({ ok: true, added, logs: nextLogs });
    }
  );
  app2.post(
    "/api/audit-logs/:id/decision",
    requireAuth,
    express.json({ limit: "256kb" }),
    async (req, res) => {
      const u = req.authUser;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (!isMasterAdminUser(u)) {
        return res.status(403).json({
          ok: false,
          message: "\u0985\u09A8\u09C1\u09AE\u09CB\u09A6\u09A8 \u09AC\u09BE \u09AC\u09BE\u09A4\u09BF\u09B2 (Disapprove) \u0995\u09B0\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AC\u09BE \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09C7\u09B0 \u0986\u099B\u09C7\u0964"
        });
      }
      const id = String(req.params.id || "").trim();
      const decisionRaw = String(req.body?.decision || "").trim().toLowerCase();
      if (decisionRaw !== "approved" && decisionRaw !== "disapproved") {
        return res.status(400).json({
          ok: false,
          message: "\u09B8\u09A0\u09BF\u0995 \u09B8\u09BF\u09A6\u09CD\u09A7\u09BE\u09A8\u09CD\u09A4 (approved \u09AC\u09BE disapproved) \u09A8\u09BF\u09B0\u09CD\u09AC\u09BE\u099A\u09A8 \u0995\u09B0\u09C1\u09A8\u0964"
        });
      }
      const reviewNote = typeof req.body?.reviewNote === "string" ? req.body.reviewNote.trim().slice(0, 400) : "";
      const signatureInput = typeof req.body?.signature === "string" && req.body.signature.trim() ? req.body.signature.trim().slice(0, 200) : `${u.name || u.id} (${u.role === "developer" ? "Developer" : "Master Admin"})`;
      let targetEntry = null;
      let staffRestored = false;
      const updatedLogs = await queueAuditMutation(async () => {
        const cur = await resolveAuditLogs();
        const idx = cur.findIndex((x) => x.id === id);
        if (idx < 0) return null;
        const found = cur[idx];
        const nextEntry = {
          ...found,
          status: decisionRaw,
          reviewedBy: u.id,
          reviewedRole: u.role,
          reviewedAt: (/* @__PURE__ */ new Date()).toISOString(),
          signature: signatureInput,
          reviewNote
        };
        targetEntry = nextEntry;
        if (found.collectionKey === "staffAccounts" && decisionRaw === "disapproved") {
          const archive = readStaffArchiveMap();
          const archivedStaff = archive[found.id];
          if (archivedStaff) {
            const curStaff = await resolveStaffAccounts();
            const existsIdx = curStaff.findIndex((s) => s.id === archivedStaff.id);
            const nextStaff = existsIdx >= 0 ? curStaff.map((s) => s.id === archivedStaff.id ? archivedStaff : s) : [archivedStaff, ...curStaff];
            await persistStaffAccounts(nextStaff);
            staffRestored = true;
            broadcastSchoolUpdate("staff-accounts", ["office_docs"]);
          }
        }
        const nextList = [...cur];
        nextList[idx] = nextEntry;
        return persistAuditLogs(nextList);
      });
      if (!updatedLogs || !targetEntry) {
        return res.status(404).json({ ok: false, message: "\u09B2\u0997 \u098F\u09A8\u09CD\u099F\u09CD\u09B0\u09BF\u099F\u09BF \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
      }
      broadcastSchoolUpdate("audit-logs", ["office_docs"]);
      return res.json({
        ok: true,
        entry: targetEntry,
        logs: updatedLogs,
        staffRestored
      });
    }
  );
  app2.delete(
    "/api/audit-logs/:id",
    requireAuth,
    async (req, res) => {
      const u = req.authUser;
      const isDev = u.role === "developer";
      const isMasterOrDev = isMasterAdminUser(u);
      if (!isMasterOrDev) {
        return res.status(403).json({
          ok: false,
          message: "\u09B0\u09BF\u09B8\u09BE\u0987\u0995\u09C7\u09B2 \u09AC\u09BF\u09A8 \u09B2\u0997 \u09A1\u09BF\u09B2\u09BF\u099F \u0995\u09B0\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u0993 \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09C7\u09B0 \u0986\u099B\u09C7\u0964"
        });
      }
      const id = String(req.params.id || "").trim();
      const outcome = await queueAuditMutation(async () => {
        const cur = await resolveAuditLogs();
        const target = cur.find((x) => x.id === id);
        if (!target) return { status: "not_found", logs: null };
        if (!isDev && target.kind !== "delete") {
          return { status: "forbidden_edit", logs: null };
        }
        const archive = readStaffArchiveMap();
        if (archive[id]) {
          delete archive[id];
          writeStaffArchiveMap(archive);
        }
        const logs = await persistAuditLogs(cur.filter((x) => x.id !== id), true);
        return { status: "ok", logs };
      });
      if (outcome.status === "not_found") {
        return res.status(404).json({ ok: false, message: "\u09B2\u0997 \u098F\u09A8\u09CD\u099F\u09CD\u09B0\u09BF\u099F\u09BF \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
      }
      if (outcome.status === "forbidden_edit") {
        return res.status(403).json({
          ok: false,
          message: "\u098F\u09A1\u09BF\u099F \u09B9\u09BF\u09B8\u09CD\u099F\u09CB\u09B0\u09BF \u09B2\u0997 \u09A1\u09BF\u09B2\u09BF\u099F \u0995\u09B0\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09C7\u09B0 \u0986\u099B\u09C7\u0964 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09B6\u09C1\u09A7\u09C1 \u09B0\u09BF\u09B8\u09BE\u0987\u0995\u09C7\u09B2 \u09AC\u09BF\u09A8 \u09B2\u0997 \u09A1\u09BF\u09B2\u09BF\u099F \u0995\u09B0\u09A4\u09C7 \u09AA\u09BE\u09B0\u09AC\u09C7\u09A8\u0964"
        });
      }
      broadcastSchoolUpdate("audit-logs", ["office_docs"]);
      return res.json({ ok: true, logs: outcome.logs });
    }
  );
  app2.post(
    "/api/audit-logs/bulk-delete",
    requireAuth,
    express.json({ limit: "256kb" }),
    async (req, res) => {
      const u = req.authUser;
      const isDev = u.role === "developer";
      const isMasterOrDev = isMasterAdminUser(u);
      if (!isMasterOrDev) {
        return res.status(403).json({
          ok: false,
          message: "\u09B0\u09BF\u09B8\u09BE\u0987\u0995\u09C7\u09B2 \u09AC\u09BF\u09A8 \u09B2\u0997 \u09A1\u09BF\u09B2\u09BF\u099F \u0995\u09B0\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u0993 \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09C7\u09B0 \u0986\u099B\u09C7\u0964"
        });
      }
      const mode = String(req.body?.mode || "ids").trim().toLowerCase();
      const ids = Array.isArray(req.body?.ids) ? new Set(req.body.ids.map((x) => String(x || "").trim()).filter(Boolean)) : /* @__PURE__ */ new Set();
      const allowedMasterModes = /* @__PURE__ */ new Set(["recycle-all", "recycle-resolved", "ids"]);
      if (!isDev && !allowedMasterModes.has(mode)) {
        return res.status(403).json({
          ok: false,
          message: "\u098F\u09A1\u09BF\u099F \u09B9\u09BF\u09B8\u09CD\u099F\u09CB\u09B0\u09BF \u09B2\u0997\u09B8\u09B9 \u09B8\u09AC \u09B2\u0997 \u09A1\u09BF\u09B2\u09BF\u099F \u0995\u09B0\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09C7\u09B0 \u0986\u099B\u09C7\u0964 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09B6\u09C1\u09A7\u09C1 \u09B0\u09BF\u09B8\u09BE\u0987\u0995\u09C7\u09B2 \u09AC\u09BF\u09A8 \u09B2\u0997 \u09A1\u09BF\u09B2\u09BF\u099F \u0995\u09B0\u09A4\u09C7 \u09AA\u09BE\u09B0\u09AC\u09C7\u09A8\u0964"
        });
      }
      const bulkAuditTid = getAuthTenantId(u);
      if (bulkAuditTid !== DEFAULT_TENANT_ID) {
        const nextTenantLogs = await queueAuditMutation(async () => {
          if (mode === "all") return persistAuditLogsForTenant(bulkAuditTid, [], true);
          const cur = await resolveAuditLogsForTenant(bulkAuditTid);
          let kept;
          if (mode === "recycle-all") kept = cur.filter((x) => x.kind !== "delete");
          else if (mode === "recycle-resolved") kept = cur.filter((x) => !(x.kind === "delete" && x.status !== "pending"));
          else if (mode === "resolved") kept = cur.filter((x) => x.status === "pending");
          else kept = cur.filter((x) => !(ids.has(x.id) && (isDev || x.kind === "delete")));
          return persistAuditLogsForTenant(bulkAuditTid, kept, true);
        });
        return res.json({ ok: true, logs: nextTenantLogs });
      }
      const nextLogs = await queueAuditMutation(async () => {
        if (mode === "all") {
          writeStaffArchiveMap({});
          return persistAuditLogs([], true);
        }
        const cur = await resolveAuditLogs();
        const archive = readStaffArchiveMap();
        let kept;
        if (mode === "recycle-all") {
          kept = cur.filter((x) => x.kind !== "delete");
          for (const x of cur) {
            if (x.kind === "delete" && archive[x.id]) delete archive[x.id];
          }
          writeStaffArchiveMap(archive);
        } else if (mode === "recycle-resolved") {
          kept = cur.filter((x) => !(x.kind === "delete" && x.status !== "pending"));
          for (const x of cur) {
            if (x.kind === "delete" && x.status !== "pending" && archive[x.id]) delete archive[x.id];
          }
          writeStaffArchiveMap(archive);
        } else if (mode === "resolved") {
          kept = cur.filter((x) => x.status === "pending");
          for (const x of cur) {
            if (x.status !== "pending" && archive[x.id]) delete archive[x.id];
          }
          writeStaffArchiveMap(archive);
        } else {
          kept = cur.filter((x) => !(ids.has(x.id) && (isDev || x.kind === "delete")));
          for (const x of cur) {
            if (ids.has(x.id) && (isDev || x.kind === "delete") && archive[x.id]) delete archive[x.id];
          }
          writeStaffArchiveMap(archive);
        }
        return persistAuditLogs(kept, true);
      });
      broadcastSchoolUpdate("audit-logs", ["office_docs"]);
      return res.json({ ok: true, logs: nextLogs });
    }
  );
  let liveChatCache = null;
  let liveChatMutationChain = Promise.resolve();
  const LIVE_CHAT_CACHE_TTL_MS = 8e3;
  const liveChatRateBuckets = /* @__PURE__ */ new Map();
  function isLiveChatRateLimited(key, maxHits, windowMs) {
    const now = Date.now();
    if (liveChatRateBuckets.size > 1e3) {
      for (const [k, v] of liveChatRateBuckets.entries()) {
        if (v.resetAt <= now) liveChatRateBuckets.delete(k);
      }
    }
    const existing = liveChatRateBuckets.get(key);
    if (!existing || existing.resetAt <= now) {
      liveChatRateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return false;
    }
    if (existing.count >= maxHits) return true;
    existing.count += 1;
    return false;
  }
  function getClientIpKey(req) {
    const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
    return fwd || String(req.socket?.remoteAddress || "anon");
  }
  function stripVisitorToken(thread) {
    const { visitorToken: _secret, ...publicThread } = thread;
    return publicThread;
  }
  function verifyVisitorToken(expected, provided) {
    const a = Buffer.from(String(expected || ""), "utf8");
    const b = Buffer.from(String(provided || ""), "utf8");
    if (!a.length || a.length !== b.length) return false;
    try {
      return crypto2.timingSafeEqual(a, b);
    } catch {
      return false;
    }
  }
  async function resolveLiveChatStore(bypassCache = false, tenantId = DEFAULT_TENANT_ID) {
    const cleanTenant = normalizeTenantId(tenantId) || DEFAULT_TENANT_ID;
    if (cleanTenant !== DEFAULT_TENANT_ID) {
      return loadTenantLiveChatStore(cleanTenant, bypassCache);
    }
    if (!bypassCache && liveChatCache && Date.now() - liveChatCache.at < LIVE_CHAT_CACHE_TTL_MS) {
      return liveChatCache.data;
    }
    if (getSupabaseConfig().configured) {
      const dbStore = await loadLiveChatStoreFromSupabase();
      if (dbStore) {
        liveChatCache = { data: dbStore, at: Date.now() };
        try {
          writeJsonFile(LIVE_CHAT_FILE, dbStore);
        } catch {
        }
        return dbStore;
      }
    }
    const localRaw = readJsonFile(LIVE_CHAT_FILE, {});
    const clean = sanitizeLiveChatStore(localRaw);
    liveChatCache = { data: clean, at: Date.now() };
    return clean;
  }
  async function persistLiveChatStore(store, tenantId = DEFAULT_TENANT_ID) {
    const cleanTenant = normalizeTenantId(tenantId) || DEFAULT_TENANT_ID;
    const clean = sanitizeLiveChatStore(store);
    clean.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    if (cleanTenant !== DEFAULT_TENANT_ID) {
      const tName = await resolveTenantName(cleanTenant);
      await saveTenantLiveChatStore(cleanTenant, tName, clean);
      return clean;
    }
    liveChatCache = { data: clean, at: Date.now() };
    try {
      writeJsonFile(LIVE_CHAT_FILE, clean);
    } catch {
    }
    if (getSupabaseConfig().configured) {
      await saveLiveChatStoreToSupabase(clean);
    }
    return clean;
  }
  function queueLiveChatMutation(fn) {
    const run = liveChatMutationChain.then(fn, fn);
    liveChatMutationChain = run.catch(() => {
    });
    return run;
  }
  function isLiveChatAdminUser(u) {
    if (!u || u.role === "student") return false;
    if (u.isMasterAdmin || u.isSuper || u.role === "developer" || u.role === "master") return true;
    const mods = Array.isArray(u.allowedModules) ? u.allowedModules : [];
    const mp = u.modulePermissions && typeof u.modulePermissions === "object" ? u.modulePermissions : null;
    if (mp && (mp["live-chat"] || mp["notices"] || mp["admissions"] || mp["office-docs"])) {
      return true;
    }
    return mods.includes("live-chat") || mods.includes("notices") || mods.includes("admissions") || mods.includes("office-docs");
  }
  function isLiveChatMasterOrDev(u) {
    return Boolean(u && (u.isMasterAdmin || u.isSuper || u.role === "developer" || u.role === "master"));
  }
  app2.get("/api/live-chat/config", async (req, res) => {
    const tid = getRequestTenantId(req) || DEFAULT_TENANT_ID;
    try {
      const store = await resolveLiveChatStore(false, tid);
      return res.json({ ok: true, config: store.config });
    } catch {
      return res.json({ ok: true, config: DEFAULT_LIVE_CHAT_CONFIG });
    }
  });
  app2.post("/api/live-chat/threads", async (req, res) => {
    const ip = getClientIpKey(req);
    if (isLiveChatRateLimited(`lc-create:${ip}`, 10, 10 * 60 * 1e3)) {
      return res.status(429).json({
        ok: false,
        message: "\u0985\u09A8\u09C7\u0995\u0997\u09C1\u09B2\u09CB \u09AE\u09C7\u09B8\u09C7\u099C \u09AA\u09BE\u09A0\u09BE\u09A8\u09CB \u09B9\u09DF\u09C7\u099B\u09C7\u0964 \u0995\u09BF\u099B\u09C1\u0995\u09CD\u09B7\u09A3 \u09AA\u09B0 \u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8\u0964"
      });
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const name = String(body.name ?? "").trim().slice(0, 80);
    const phone = String(body.phone ?? "").trim().slice(0, 25);
    const message = String(body.message ?? "").replace(/\r\n/g, "\n").trim().slice(0, 1e3);
    if (!name || !message) {
      return res.status(400).json({
        ok: false,
        message: "\u0985\u09A8\u09C1\u0997\u09CD\u09B0\u09B9 \u0995\u09B0\u09C7 \u0986\u09AA\u09A8\u09BE\u09B0 \u09A8\u09BE\u09AE \u098F\u09AC\u0982 \u09AE\u09C7\u09B8\u09C7\u099C \u09B2\u09BF\u0996\u09C1\u09A8\u0964"
      });
    }
    const tid = getRequestTenantId(req) || DEFAULT_TENANT_ID;
    try {
      const result = await queueLiveChatMutation(async () => {
        const store = await resolveLiveChatStore(true, tid);
        if (store.config.enabled === false) {
          return { disabled: true };
        }
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const threadId = "lc_" + crypto2.randomBytes(10).toString("hex");
        const visitorToken = crypto2.randomBytes(24).toString("hex");
        const firstMsg = {
          id: "msg_" + crypto2.randomBytes(8).toString("hex"),
          sender: "visitor",
          senderName: name,
          text: message,
          createdAt: now
        };
        const thread = {
          id: threadId,
          name,
          phone,
          visitorToken,
          unreadAdmin: 1,
          unreadVisitor: 0,
          createdAt: now,
          updatedAt: now,
          messages: [firstMsg]
        };
        const nextStore = {
          ...store,
          threads: [thread, ...store.threads].slice(0, 150),
          updatedAt: now
        };
        await persistLiveChatStore(nextStore, tid);
        return { disabled: false, threadId, visitorToken, thread };
      });
      if (result.disabled) {
        return res.status(403).json({ ok: false, message: "\u09B2\u09BE\u0987\u09AD \u099A\u09CD\u09AF\u09BE\u099F \u09AC\u09B0\u09CD\u09A4\u09AE\u09BE\u09A8\u09C7 \u09AC\u09A8\u09CD\u09A7 \u09B0\u09DF\u09C7\u099B\u09C7\u0964" });
      }
      return res.status(201).json({
        ok: true,
        threadId: result.threadId,
        visitorToken: result.visitorToken,
        thread: stripVisitorToken(result.thread)
      });
    } catch {
      return res.status(500).json({ ok: false, message: "\u09AE\u09C7\u09B8\u09C7\u099C \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
    }
  });
  app2.get("/api/live-chat/threads/:id", async (req, res) => {
    const threadId = String(req.params.id || "").trim();
    const token = String(req.headers["x-visitor-token"] || "").trim();
    if (!threadId || !token) {
      return res.status(403).json({ ok: false, message: "\u0985\u09A8\u09A8\u09C1\u09AE\u09CB\u09A6\u09BF\u09A4 \u0985\u09A8\u09C1\u09B0\u09CB\u09A7\u0964" });
    }
    const markSeen = req.query.seen === "1";
    const tid = getRequestTenantId(req) || DEFAULT_TENANT_ID;
    try {
      const store = await resolveLiveChatStore(false, tid);
      const idx = store.threads.findIndex((t) => t.id === threadId);
      if (idx === -1) {
        return res.status(404).json({ ok: false, message: "\u099A\u09CD\u09AF\u09BE\u099F\u099F\u09BF \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
      }
      const target = store.threads[idx];
      if (!verifyVisitorToken(target.visitorToken, token)) {
        return res.status(403).json({ ok: false, message: "\u099F\u09CB\u0995\u09C7\u09A8 \u09B8\u09A0\u09BF\u0995 \u09A8\u09DF\u0964" });
      }
      if (markSeen && target.unreadVisitor > 0) {
        const updated = await queueLiveChatMutation(async () => {
          const fresh = await resolveLiveChatStore(true, tid);
          const fIdx = fresh.threads.findIndex((t) => t.id === threadId);
          if (fIdx === -1) return null;
          if (!verifyVisitorToken(fresh.threads[fIdx].visitorToken, token)) return null;
          const nextThread = { ...fresh.threads[fIdx], unreadVisitor: 0 };
          const nextThreads = fresh.threads.slice();
          nextThreads[fIdx] = nextThread;
          await persistLiveChatStore({ ...fresh, threads: nextThreads }, tid);
          return nextThread;
        });
        if (updated) {
          return res.json({ ok: true, thread: stripVisitorToken(updated) });
        }
      }
      return res.json({ ok: true, thread: stripVisitorToken(target) });
    } catch {
      return res.status(500).json({ ok: false, message: "\u099A\u09CD\u09AF\u09BE\u099F \u09B2\u09CB\u09A1 \u0995\u09B0\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
    }
  });
  app2.post("/api/live-chat/threads/:id/messages", async (req, res) => {
    const threadId = String(req.params.id || "").trim();
    const token = String(req.headers["x-visitor-token"] || "").trim();
    if (!threadId || !token) {
      return res.status(403).json({ ok: false, message: "\u0985\u09A8\u09A8\u09C1\u09AE\u09CB\u09A6\u09BF\u09A4 \u0985\u09A8\u09C1\u09B0\u09CB\u09A7\u0964" });
    }
    if (isLiveChatRateLimited(`lc-msg:${threadId}`, 25, 60 * 1e3)) {
      return res.status(429).json({ ok: false, message: "\u0985\u09B2\u09CD\u09AA \u09B8\u09AE\u09DF \u0985\u09AA\u09C7\u0995\u09CD\u09B7\u09BE \u0995\u09B0\u09C7 \u0986\u09AC\u09BE\u09B0 \u09AE\u09C7\u09B8\u09C7\u099C \u09A6\u09BF\u09A8\u0964" });
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const text = String(body.text ?? "").replace(/\r\n/g, "\n").trim().slice(0, 1e3);
    if (!text) {
      return res.status(400).json({ ok: false, message: "\u09AE\u09C7\u09B8\u09C7\u099C \u0996\u09BE\u09B2\u09BF \u09B9\u09A4\u09C7 \u09AA\u09BE\u09B0\u09AC\u09C7 \u09A8\u09BE\u0964" });
    }
    const tid = getRequestTenantId(req) || DEFAULT_TENANT_ID;
    try {
      const outcome = await queueLiveChatMutation(async () => {
        const store = await resolveLiveChatStore(true, tid);
        const idx = store.threads.findIndex((t) => t.id === threadId);
        if (idx === -1) return { status: 404 };
        const existing = store.threads[idx];
        if (!verifyVisitorToken(existing.visitorToken, token)) {
          return { status: 403 };
        }
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const msg = {
          id: "msg_" + crypto2.randomBytes(8).toString("hex"),
          sender: "visitor",
          senderName: existing.name,
          text,
          createdAt: now
        };
        const updatedThread = {
          ...existing,
          unreadAdmin: Math.min(999, (existing.unreadAdmin || 0) + 1),
          updatedAt: now,
          messages: [...existing.messages, msg].slice(-100)
        };
        const others = store.threads.filter((t) => t.id !== threadId);
        await persistLiveChatStore({
          ...store,
          threads: [updatedThread, ...others].slice(0, 150),
          updatedAt: now
        }, tid);
        return { status: 200, thread: updatedThread };
      });
      if (outcome.status === 404) return res.status(404).json({ ok: false, message: "\u099A\u09CD\u09AF\u09BE\u099F\u099F\u09BF \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
      if (outcome.status === 403) return res.status(403).json({ ok: false, message: "\u099F\u09CB\u0995\u09C7\u09A8 \u09B8\u09A0\u09BF\u0995 \u09A8\u09DF\u0964" });
      return res.json({ ok: true, thread: stripVisitorToken(outcome.thread) });
    } catch {
      return res.status(500).json({ ok: false, message: "\u09AE\u09C7\u09B8\u09C7\u099C \u09AA\u09BE\u09A0\u09BE\u09A8\u09CB \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
    }
  });
  app2.get("/api/live-chat/admin/threads", requireAuth, async (req, res) => {
    if (!isLiveChatAdminUser(req.authUser)) {
      return res.status(403).json({ ok: false, message: "\u09B2\u09BE\u0987\u09AD \u099A\u09CD\u09AF\u09BE\u099F \u0987\u09A8\u09AC\u0995\u09CD\u09B8 \u09A6\u09C7\u0996\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09A8\u09C7\u0987\u0964" });
    }
    const tid = getAuthTenantId(req.authUser);
    try {
      const store = await resolveLiveChatStore(false, tid);
      const sorted = store.threads.slice().sort((a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0)).map(stripVisitorToken);
      const totalUnread = sorted.reduce((acc, t) => acc + Number(t.unreadAdmin || 0), 0);
      return res.json({ ok: true, threads: sorted, totalUnread, config: store.config });
    } catch {
      return res.status(500).json({ ok: false, message: "\u099A\u09CD\u09AF\u09BE\u099F \u09A4\u09BE\u09B2\u09BF\u0995\u09BE \u09B2\u09CB\u09A1 \u0995\u09B0\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
    }
  });
  app2.post("/api/live-chat/admin/threads/:id/read", requireAuth, async (req, res) => {
    if (!isLiveChatAdminUser(req.authUser)) {
      return res.status(403).json({ ok: false, message: "\u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09A8\u09C7\u0987\u0964" });
    }
    const threadId = String(req.params.id || "").trim();
    const tid = getAuthTenantId(req.authUser);
    try {
      await queueLiveChatMutation(async () => {
        const store = await resolveLiveChatStore(true, tid);
        const idx = store.threads.findIndex((t) => t.id === threadId);
        if (idx === -1) return;
        const nextThreads = store.threads.slice();
        nextThreads[idx] = { ...nextThreads[idx], unreadAdmin: 0 };
        await persistLiveChatStore({ ...store, threads: nextThreads }, tid);
      });
      return res.json({ ok: true });
    } catch {
      return res.status(500).json({ ok: false, message: "\u0986\u09AA\u09A1\u09C7\u099F \u0995\u09B0\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
    }
  });
  app2.post("/api/live-chat/admin/threads/:id/reply", requireAuth, async (req, res) => {
    if (!isLiveChatAdminUser(req.authUser)) {
      return res.status(403).json({ ok: false, message: "\u0989\u09A4\u09CD\u09A4\u09B0 \u09A6\u09C7\u0993\u09DF\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09A8\u09C7\u0987\u0964" });
    }
    const threadId = String(req.params.id || "").trim();
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const text = String(body.text ?? "").replace(/\r\n/g, "\n").trim().slice(0, 1e3);
    if (!threadId || !text) {
      return res.status(400).json({ ok: false, message: "\u0985\u09A8\u09C1\u0997\u09CD\u09B0\u09B9 \u0995\u09B0\u09C7 \u098F\u0995\u099F\u09BF \u0989\u09A4\u09CD\u09A4\u09B0 \u09B2\u09BF\u0996\u09C1\u09A8\u0964" });
    }
    const senderName = String(req.authUser?.name || req.authUser?.designation || "\u09B8\u09CD\u0995\u09C1\u09B2 \u0995\u09B0\u09CD\u09A4\u09C3\u09AA\u0995\u09CD\u09B7").trim().slice(0, 80);
    const tid = getAuthTenantId(req.authUser);
    try {
      const updated = await queueLiveChatMutation(async () => {
        const store = await resolveLiveChatStore(true, tid);
        const idx = store.threads.findIndex((t) => t.id === threadId);
        if (idx === -1) return null;
        const existing = store.threads[idx];
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const replyMsg = {
          id: "msg_" + crypto2.randomBytes(8).toString("hex"),
          sender: "admin",
          senderName,
          text,
          createdAt: now
        };
        const nextThread = {
          ...existing,
          unreadAdmin: 0,
          unreadVisitor: Math.min(999, (existing.unreadVisitor || 0) + 1),
          updatedAt: now,
          messages: [...existing.messages, replyMsg].slice(-100)
        };
        const others = store.threads.filter((t) => t.id !== threadId);
        await persistLiveChatStore({
          ...store,
          threads: [nextThread, ...others].slice(0, 150),
          updatedAt: now
        }, tid);
        return nextThread;
      });
      if (!updated) return res.status(404).json({ ok: false, message: "\u099A\u09CD\u09AF\u09BE\u099F\u099F\u09BF \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
      return res.json({ ok: true, thread: stripVisitorToken(updated) });
    } catch {
      return res.status(500).json({ ok: false, message: "\u09B0\u09BF\u09AA\u09CD\u09B2\u09BE\u0987 \u09AA\u09BE\u09A0\u09BE\u09A8\u09CB \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
    }
  });
  app2.delete("/api/live-chat/admin/threads/:id", requireAuth, async (req, res) => {
    if (!isLiveChatMasterOrDev(req.authUser)) {
      return res.status(403).json({ ok: false, message: "\u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AC\u09BE \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0 \u099A\u09CD\u09AF\u09BE\u099F \u09AE\u09C1\u099B\u09A4\u09C7 \u09AA\u09BE\u09B0\u09AC\u09C7\u09A8\u0964" });
    }
    const threadId = String(req.params.id || "").trim();
    const tid = getAuthTenantId(req.authUser);
    try {
      await queueLiveChatMutation(async () => {
        const store = await resolveLiveChatStore(true, tid);
        const nextThreads = store.threads.filter((t) => t.id !== threadId);
        if (nextThreads.length === store.threads.length) return;
        await persistLiveChatStore({ ...store, threads: nextThreads }, tid);
      });
      return res.json({ ok: true });
    } catch {
      return res.status(500).json({ ok: false, message: "\u099A\u09CD\u09AF\u09BE\u099F \u09AE\u09C1\u099B\u09C7 \u09AB\u09C7\u09B2\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
    }
  });
  app2.put("/api/live-chat/admin/config", requireAuth, async (req, res) => {
    if (!isLiveChatMasterOrDev(req.authUser)) {
      return res.status(403).json({ ok: false, message: "\u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AC\u09BE \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0 \u09B8\u09C7\u099F\u09BF\u0982\u09B8 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8 \u0995\u09B0\u09A4\u09C7 \u09AA\u09BE\u09B0\u09AC\u09C7\u09A8\u0964" });
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const tid = getAuthTenantId(req.authUser);
    try {
      const nextConfig = await queueLiveChatMutation(async () => {
        const store = await resolveLiveChatStore(true, tid);
        const cleanCfg = sanitizeLiveChatConfig(body, store.config);
        await persistLiveChatStore({ ...store, config: cleanCfg }, tid);
        return cleanCfg;
      });
      return res.json({ ok: true, config: nextConfig });
    } catch {
      return res.status(500).json({ ok: false, message: "\u09B8\u09C7\u099F\u09BF\u0982\u09B8 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
    }
  });
  async function collectTenantBackup(tenantId) {
    const cleanId = normalizeTenantId(tenantId);
    if (!cleanId) return null;
    if (cleanId === DEFAULT_TENANT_ID) {
      const snap = await loadFullSnapshot(true);
      const localStore = readLocalSchoolStore();
      const baseData = snap.ok && snap.data ? snap.data : localStore;
      const settingsObj = baseData.settings && typeof baseData.settings === "object" ? baseData.settings : {};
      const summary = {
        id: DEFAULT_TENANT_ID,
        name: String(settingsObj.name || "\u09AA\u09CD\u09B0\u09A7\u09BE\u09A8 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8"),
        nameEn: String(settingsObj.nameEn || ""),
        eiin: String(settingsObj.eiin || ""),
        address: String(settingsObj.address || ""),
        phone: String(settingsObj.phone || ""),
        whatsapp: String(settingsObj.whatsapp || ""),
        email: String(settingsObj.email || ""),
        status: "active",
        plan: "primary",
        note: "\u09AE\u09C2\u09B2 / \u09A1\u09BF\u09AB\u09B2\u09CD\u099F \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8",
        createdAt: "",
        updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        ownerEmail: await resolveActiveMasterEmail(),
        ownerName: "\u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8",
        isDefault: true
      };
      const [staff2, stuAuth2, liveChat2] = await Promise.all([
        resolveStaffAccounts(),
        resolveStudentAuthMap(),
        resolveLiveChatStore(false, DEFAULT_TENANT_ID)
      ]);
      const payload2 = buildSanitizedBackupPayload({
        institution: summary,
        data: baseData,
        staffAccounts: staff2,
        studentAuthMap: stuAuth2,
        liveChat: liveChat2
      });
      return {
        filename: `backup-${DEFAULT_TENANT_ID}-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json`,
        payload: payload2
      };
    }
    const entry = await findTenantEntry(cleanId, true);
    if (!entry) return null;
    const [tData, staff, stuAuth, liveChat] = await Promise.all([
      loadTenantData(entry.id, entry, true),
      loadTenantStaffAccounts(entry.id, true),
      loadTenantStudentAuthMap(entry.id, true),
      loadTenantLiveChatStore(entry.id, true)
    ]);
    const payload = buildSanitizedBackupPayload({
      institution: sanitizePublicTenantSummary(entry),
      data: tData,
      staffAccounts: staff,
      studentAuthMap: stuAuth,
      liveChat
    });
    return {
      filename: `backup-${entry.id}-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json`,
      payload
    };
  }
  app2.get("/api/tenant/info", requireAuth, async (req, res) => {
    const u = req.authUser;
    const tid = getAuthTenantId(u);
    if (tid === DEFAULT_TENANT_ID) {
      return res.json({
        ok: true,
        tenant: {
          id: DEFAULT_TENANT_ID,
          name: "\u09AA\u09CD\u09B0\u09A7\u09BE\u09A8 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8",
          status: "active",
          isDefault: true
        },
        isPlatformOwner: isPlatformOwnerUser(u)
      });
    }
    const entry = await findTenantEntry(tid);
    if (!entry) return res.status(404).json({ ok: false, message: "\u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u099F\u09BF \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
    return res.json({
      ok: true,
      tenant: sanitizePublicTenantSummary(entry),
      isPlatformOwner: isPlatformOwnerUser(u)
    });
  });
  app2.get("/api/tenant/backup", requireAuth, async (req, res) => {
    const u = req.authUser;
    if (!isMasterAdminUser(u) && !isPlatformOwnerUser(u)) {
      return res.status(403).json({
        ok: false,
        message: "\u09A1\u09C7\u099F\u09BE \u09AC\u09CD\u09AF\u09BE\u0995\u0986\u09AA \u09A1\u09BE\u0989\u09A8\u09B2\u09CB\u09A1 \u0995\u09B0\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09B6\u09C1\u09A7\u09C1\u09AE\u09BE\u09A4\u09CD\u09B0 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u09C7\u09B0 \u09AE\u09BE\u09B2\u09BF\u0995 \u09AC\u09BE \u09AA\u09CD\u09B2\u09CD\u09AF\u09BE\u099F\u09AB\u09B0\u09CD\u09AE \u0993\u09A8\u09BE\u09B0\u09C7\u09B0 \u0986\u099B\u09C7\u0964"
      });
    }
    const tid = getAuthTenantId(u);
    const result = await collectTenantBackup(tid);
    if (!result) return res.status(404).json({ ok: false, message: "\u09AC\u09CD\u09AF\u09BE\u0995\u0986\u09AA \u09A4\u09C8\u09B0\u09BF \u0995\u09B0\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${result.filename}"`);
    return res.send(JSON.stringify(result.payload, null, 2));
  });
  app2.get(
    "/api/platform/institutions",
    requireAuth,
    requirePlatformOwner,
    async (_req, res) => {
      try {
        const reg = await loadTenantRegistry(true);
        const items = [];
        const defSnap = await loadFullSnapshot(true);
        const defData = defSnap.ok && defSnap.data ? defSnap.data : readLocalSchoolStore();
        const defSettings = defData.settings && typeof defData.settings === "object" ? defData.settings : {};
        items.push({
          id: DEFAULT_TENANT_ID,
          name: String(defSettings.name || "\u09AA\u09CD\u09B0\u09A7\u09BE\u09A8 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8 (\u09AE\u09C2\u09B2 \u09A1\u09BE\u099F\u09BE\u09AC\u09C7\u099C)"),
          nameEn: String(defSettings.nameEn || "Primary Institution"),
          eiin: String(defSettings.eiin || ""),
          address: String(defSettings.address || ""),
          phone: String(defSettings.phone || ""),
          whatsapp: String(defSettings.whatsapp || ""),
          email: String(defSettings.email || ""),
          status: "active",
          plan: "primary",
          note: "\u09AA\u09C2\u09B0\u09CD\u09AC\u09C7\u09B0 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09BF\u09A4 \u09B8\u0995\u09B2 \u09A1\u09C7\u099F\u09BE\u09B8\u09B9 \u09AE\u09C2\u09B2 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8",
          createdAt: "",
          updatedAt: String(defData._updatedAt || ""),
          ownerEmail: await resolveActiveMasterEmail(),
          ownerName: "\u09AA\u09CD\u09B0\u09A7\u09BE\u09A8 \u09AE\u09BE\u09B8\u09CD\u099F\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8",
          isDefault: true,
          stats: computeTenantStats(defData)
        });
        for (const entry of reg.tenants) {
          const tData = await loadTenantData(entry.id, entry);
          items.push({
            ...sanitizePublicTenantSummary(entry),
            stats: computeTenantStats(tData)
          });
        }
        const totals = items.reduce(
          (acc, row) => ({
            institutions: acc.institutions + 1,
            active: acc.active + (row.status === "active" ? 1 : 0),
            students: acc.students + row.stats.students,
            teachers: acc.teachers + row.stats.teachers,
            pendingAdmissions: acc.pendingAdmissions + row.stats.pendingAdmissions,
            feesCollected: acc.feesCollected + row.stats.feesCollected
          }),
          { institutions: 0, active: 0, students: 0, teachers: 0, pendingAdmissions: 0, feesCollected: 0 }
        );
        return res.json({ ok: true, institutions: items, totals });
      } catch {
        return res.status(500).json({ ok: false, message: "\u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u09C7\u09B0 \u09A4\u09BE\u09B2\u09BF\u0995\u09BE \u09B2\u09CB\u09A1 \u0995\u09B0\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
      }
    }
  );
  app2.post(
    "/api/platform/institutions",
    requireAuth,
    requirePlatformOwner,
    async (req, res) => {
      const b = req.body && typeof req.body === "object" ? req.body : {};
      const id = String(b.id || "").trim().toLowerCase();
      const name = String(b.name || "").trim().slice(0, 140);
      const nameEn = String(b.nameEn || "").trim().slice(0, 140);
      const eiin = String(b.eiin || "").trim().slice(0, 30);
      const address = String(b.address || "").trim().slice(0, 260);
      const phone = String(b.phone || "").trim().slice(0, 40);
      const whatsapp = String(b.whatsapp || "").replace(/\D+/g, "").slice(0, 20);
      const email = String(b.email || "").trim().toLowerCase().slice(0, 120);
      const plan = String(b.plan || "standard").trim().slice(0, 40);
      const note = String(b.note || "").trim().slice(0, 400);
      const ownerName = String(b.ownerName || name).trim().slice(0, 100);
      const ownerEmail = String(b.ownerEmail || "").trim().toLowerCase().slice(0, 120);
      const ownerPassword = String(b.ownerPassword || "");
      if (!isValidCustomTenantId(id)) {
        return res.status(400).json({
          ok: false,
          message: "\u09B8\u09A0\u09BF\u0995 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8 \u0986\u0987\u09A1\u09BF \u09A6\u09BF\u09A8 (\u09E8\u2013\u09EA\u09E6 \u0985\u0995\u09CD\u09B7\u09B0, \u09B6\u09C1\u09A7\u09C1 \u099B\u09CB\u099F \u0987\u0982\u09B0\u09C7\u099C\u09BF \u0985\u0995\u09CD\u09B7\u09B0, \u09B8\u0982\u0996\u09CD\u09AF\u09BE, - \u09AC\u09BE _)\u0964"
        });
      }
      if (!name || !ownerEmail || ownerPassword.length < 6) {
        return res.status(400).json({
          ok: false,
          message: "\u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u09C7\u09B0 \u09A8\u09BE\u09AE, \u09AE\u09BE\u09B2\u09BF\u0995\u09C7\u09B0 \u0987\u09AE\u09C7\u0987\u09B2/\u0986\u0987\u09A1\u09BF \u098F\u09AC\u0982 \u0995\u09AE\u09AA\u0995\u09CD\u09B7\u09C7 \u09EC \u0985\u0995\u09CD\u09B7\u09B0\u09C7\u09B0 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0986\u09AC\u09B6\u09CD\u09AF\u0995\u0964"
        });
      }
      const reg = await loadTenantRegistry(true);
      if (reg.tenants.some((t) => t.id === id)) {
        return res.status(409).json({
          ok: false,
          message: `"${id}" \u0986\u0987\u09A1\u09BF\u099F\u09BF \u0987\u09A4\u09BF\u09AE\u09A7\u09CD\u09AF\u09C7\u0987 \u0985\u09A8\u09CD\u09AF \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF \u09AC\u09CD\u09AF\u09AC\u09B9\u09BE\u09B0 \u0995\u09B0\u09BE \u09B9\u09DF\u09C7\u099B\u09C7\u0964`
        });
      }
      const { salt, hash } = await hashPasswordAsync(ownerPassword);
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const entry = {
        id,
        name,
        nameEn,
        eiin,
        address,
        phone,
        whatsapp,
        email,
        status: "active",
        plan,
        note,
        createdAt: nowIso,
        updatedAt: nowIso,
        owner: {
          email: ownerEmail,
          name: ownerName,
          salt,
          hash,
          updatedAt: nowIso
        }
      };
      const savedReg = await saveTenantRegistry({
        tenants: [entry, ...reg.tenants],
        updatedAt: nowIso
      });
      if (!savedReg) {
        return res.status(500).json({ ok: false, message: "\u09A8\u09A4\u09C1\u09A8 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
      }
      const emptyDb = createEmptyTenantData(entry);
      await Promise.all([
        saveTenantData(entry.id, entry.name, emptyDb),
        saveTenantStaffAccounts(entry.id, entry.name, []),
        saveTenantStudentAuthMap(entry.id, entry.name, {}),
        saveTenantLiveChatStore(entry.id, entry.name, {
          config: { ...DEFAULT_LIVE_CHAT_CONFIG, whatsappNumber: whatsapp },
          threads: [],
          updatedAt: nowIso
        })
      ]);
      return res.status(201).json({
        ok: true,
        institution: {
          ...sanitizePublicTenantSummary(entry),
          stats: computeTenantStats(emptyDb)
        }
      });
    }
  );
  app2.patch(
    "/api/platform/institutions/:id",
    requireAuth,
    requirePlatformOwner,
    async (req, res) => {
      const id = String(req.params.id || "").trim().toLowerCase();
      if (!isValidCustomTenantId(id)) {
        return res.status(400).json({ ok: false, message: "\u09A1\u09BF\u09AB\u09B2\u09CD\u099F \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8 \u098F\u0996\u09BE\u09A8 \u09A5\u09C7\u0995\u09C7 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8 \u0995\u09B0\u09BE \u09AF\u09BE\u09AC\u09C7 \u09A8\u09BE\u0964" });
      }
      const b = req.body && typeof req.body === "object" ? req.body : {};
      const reg = await loadTenantRegistry(true);
      const idx = reg.tenants.findIndex((t) => t.id === id);
      if (idx === -1) {
        return res.status(404).json({ ok: false, message: "\u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u099F\u09BF \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
      }
      const prev = reg.tenants[idx];
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      let nextOwner = prev.owner;
      const nextOwnerEmail = typeof b.ownerEmail === "string" && b.ownerEmail.trim() ? b.ownerEmail.trim().toLowerCase().slice(0, 120) : prev.owner?.email || "";
      const nextOwnerName = typeof b.ownerName === "string" && b.ownerName.trim() ? b.ownerName.trim().slice(0, 100) : prev.owner?.name || prev.name;
      const newOwnerPassword = typeof b.ownerPassword === "string" ? b.ownerPassword : "";
      if (newOwnerPassword) {
        if (newOwnerPassword.length < 6) {
          return res.status(400).json({ ok: false, message: "\u09A8\u09A4\u09C1\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0995\u09AE\u09AA\u0995\u09CD\u09B7\u09C7 \u09EC \u0985\u0995\u09CD\u09B7\u09B0\u09C7\u09B0 \u09B9\u09A4\u09C7 \u09B9\u09AC\u09C7\u0964" });
        }
        const cred = await hashPasswordAsync(newOwnerPassword);
        nextOwner = {
          email: nextOwnerEmail,
          name: nextOwnerName,
          salt: cred.salt,
          hash: cred.hash,
          updatedAt: nowIso
        };
      } else if (prev.owner) {
        nextOwner = { ...prev.owner, email: nextOwnerEmail, name: nextOwnerName };
      }
      const requestedNewId = typeof b.newId === "string" && b.newId.trim() ? b.newId.trim().toLowerCase() : id;
      let finalId = id;
      if (requestedNewId !== id) {
        if (!isValidCustomTenantId(requestedNewId)) {
          return res.status(400).json({
            ok: false,
            message: "\u09A8\u09A4\u09C1\u09A8 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8 \u0986\u0987\u09A1\u09BF \u09B8\u09A0\u09BF\u0995 \u09A8\u09DF (\u09E8-\u09EA\u09E6 \u0985\u0995\u09CD\u09B7\u09B0, \u099B\u09CB\u099F \u09B9\u09BE\u09A4\u09C7\u09B0 \u0987\u0982\u09B0\u09C7\u099C\u09BF, \u09B8\u0982\u0996\u09CD\u09AF\u09BE, - \u09AC\u09BE _) \u098F\u09AC\u0982 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09BF\u09A4 \u09A8\u09BE\u09AE \u09B9\u0993\u09DF\u09BE \u09AF\u09BE\u09AC\u09C7 \u09A8\u09BE\u0964"
          });
        }
        if (reg.tenants.some((t, i) => i !== idx && t.id === requestedNewId)) {
          return res.status(409).json({
            ok: false,
            message: `"${requestedNewId}" \u0986\u0987\u09A1\u09BF\u099F\u09BF \u0987\u09A4\u09BF\u09AE\u09A7\u09CD\u09AF\u09C7\u0987 \u0985\u09A8\u09CD\u09AF \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u09C7 \u09AC\u09CD\u09AF\u09AC\u09B9\u09C3\u09A4 \u09B9\u099A\u09CD\u099B\u09C7\u0964`
          });
        }
        finalId = requestedNewId;
      }
      const nextName = typeof b.name === "string" && b.name.trim() ? b.name.trim().slice(0, 140) : prev.name;
      if (finalId !== id) {
        const renamed = await renameTenantStorage(id, finalId, nextName);
        if (!renamed) {
          return res.status(500).json({
            ok: false,
            message: "\u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8 \u0986\u0987\u09A1\u09BF \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8 \u0995\u09B0\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964 \u09AA\u09C2\u09B0\u09CD\u09AC\u09C7\u09B0 \u09B8\u0995\u09B2 \u09A1\u09C7\u099F\u09BE \u0985\u0995\u09CD\u09B7\u09C1\u09A3\u09CD\u09A3 \u0986\u099B\u09C7\u0964"
          });
        }
      }
      const updated = {
        ...prev,
        id: finalId,
        name: nextName,
        nameEn: typeof b.nameEn === "string" ? b.nameEn.trim().slice(0, 140) : prev.nameEn,
        eiin: typeof b.eiin === "string" ? b.eiin.trim().slice(0, 30) : prev.eiin,
        address: typeof b.address === "string" ? b.address.trim().slice(0, 260) : prev.address,
        phone: typeof b.phone === "string" ? b.phone.trim().slice(0, 40) : prev.phone,
        whatsapp: typeof b.whatsapp === "string" ? b.whatsapp.replace(/\D+/g, "").slice(0, 20) : prev.whatsapp,
        email: typeof b.email === "string" ? b.email.trim().toLowerCase().slice(0, 120) : prev.email,
        status: b.status === "suspended" ? "suspended" : b.status === "active" ? "active" : prev.status,
        plan: typeof b.plan === "string" && b.plan.trim() ? b.plan.trim().slice(0, 40) : prev.plan,
        note: typeof b.note === "string" ? b.note.trim().slice(0, 400) : prev.note,
        updatedAt: nowIso,
        owner: nextOwner
      };
      const nextTenants = reg.tenants.slice();
      nextTenants[idx] = updated;
      await saveTenantRegistry({ tenants: nextTenants, updatedAt: nowIso });
      return res.json({
        ok: true,
        institution: sanitizePublicTenantSummary(updated),
        renamedFrom: finalId !== id ? id : null
      });
    }
  );
  app2.delete(
    "/api/platform/institutions/:id",
    requireAuth,
    requirePlatformOwner,
    async (req, res) => {
      const id = String(req.params.id || "").trim().toLowerCase();
      if (!isValidCustomTenantId(id)) {
        return res.status(400).json({ ok: false, message: "\u09AE\u09C2\u09B2 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8 \u09AE\u09C1\u099B\u09C7 \u09AB\u09C7\u09B2\u09BE \u09AF\u09BE\u09AC\u09C7 \u09A8\u09BE\u0964" });
      }
      const reg = await loadTenantRegistry(true);
      const exists = reg.tenants.some((t) => t.id === id);
      if (!exists) return res.status(404).json({ ok: false, message: "\u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u099F\u09BF \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
      const nextTenants = reg.tenants.filter((t) => t.id !== id);
      await saveTenantRegistry({ tenants: nextTenants, updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
      await deleteTenantStorage(id);
      return res.json({ ok: true, deletedId: id });
    }
  );
  app2.post(
    "/api/platform/switch-tenant",
    requireAuth,
    requirePlatformOwner,
    async (req, res) => {
      const u = req.authUser;
      const targetId = normalizeTenantId(req.body?.tenantId);
      if (!targetId) {
        return res.status(400).json({ ok: false, message: "\u09B8\u09A0\u09BF\u0995 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8 \u0986\u0987\u09A1\u09BF \u09A8\u09BF\u09B0\u09CD\u09AC\u09BE\u099A\u09A8 \u0995\u09B0\u09C1\u09A8\u0964" });
      }
      let targetName = "\u09AA\u09CD\u09B0\u09A7\u09BE\u09A8 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8";
      if (targetId !== DEFAULT_TENANT_ID) {
        const entry = await findTenantEntry(targetId);
        if (!entry) return res.status(404).json({ ok: false, message: "\u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u099F\u09BF \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
        targetName = entry.name;
      }
      const nextUser = {
        id: u.id,
        role: "developer",
        year: u.year || "2026",
        name: u.name,
        isSuper: true,
        isMasterAdmin: true,
        isPlatformOwner: true,
        tenantId: targetId,
        tenantName: targetName,
        allowedModules: ALL_MODULES,
        via: "developer"
      };
      const secret = await resolveSessionSecret();
      const token = signToken(nextUser, secret);
      return res.json({ ok: true, token, user: nextUser });
    }
  );
  app2.get(
    "/api/platform/institutions/:id/backup",
    requireAuth,
    requirePlatformOwner,
    async (req, res) => {
      const id = normalizeTenantId(req.params.id);
      if (!id) return res.status(400).json({ ok: false, message: "\u0985\u09AC\u09C8\u09A7 \u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8 \u0986\u0987\u09A1\u09BF\u0964" });
      const result = await collectTenantBackup(id);
      if (!result) return res.status(404).json({ ok: false, message: "\u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8\u099F\u09BF \u09AA\u09BE\u0993\u09DF\u09BE \u09AF\u09BE\u09DF\u09A8\u09BF\u0964" });
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${result.filename}"`);
      return res.send(JSON.stringify(result.payload, null, 2));
    }
  );
  app2.get(
    "/api/platform/backup-all",
    requireAuth,
    requirePlatformOwner,
    async (_req, res) => {
      const reg = await loadTenantRegistry(true);
      const ids = [DEFAULT_TENANT_ID, ...reg.tenants.map((t) => t.id)];
      const backups = [];
      for (const tid of ids) {
        const resItem = await collectTenantBackup(tid);
        if (resItem) backups.push(resItem.payload);
      }
      const bundle = {
        backupFormat: "amar-school-platform-all-tenants-v1",
        exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
        totalInstitutions: backups.length,
        institutions: backups
      };
      const fname = `platform-all-institutions-backup-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json`;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${fname}"`);
      return res.send(JSON.stringify(bundle, null, 2));
    }
  );
  app2.get("/api/school/events", (_req, res) => {
    if (process.env.VERCEL) {
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.write(
        `retry: 30000
event: connected
data: ${JSON.stringify({
          realtimeConnected: true,
          serverless: true,
          ts: Date.now()
        })}

`
      );
      res.end();
      return;
    }
    registerSseClient(res);
  });
  app2.use((err, _req, res, _next) => {
    const e = err;
    const status = typeof e?.status === "number" && e.status >= 400 && e.status < 600 ? e.status : 500;
    const msg = e?.type === "entity.too.large" ? "\u0985\u09A8\u09C1\u09B0\u09CB\u09A7\u0995\u09C3\u09A4 \u09A1\u09C7\u099F\u09BE\u09B0 \u0986\u0995\u09BE\u09B0 \u0985\u09A8\u09C7\u0995 \u09AC\u09DC\u0964" : e?.message || "\u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0\u09C7 \u0985\u09AA\u09CD\u09B0\u09A4\u09CD\u09AF\u09BE\u09B6\u09BF\u09A4 \u09A4\u09CD\u09B0\u09C1\u099F\u09BF \u0998\u099F\u09C7\u099B\u09C7\u0964";
    if (!res.headersSent) {
      res.status(status).json({ ok: false, error: e?.type || "SERVER_ERROR", message: msg });
    }
  });
  return app2;
}

// api/_handler.ts
var app = createApiApp();
var handler_default = app;
export {
  handler_default as default
};
