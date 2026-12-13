// Replaces the seeded placeholder principal/contact data with the official list from
// "JNTUGV_Diary_2027.docx" / "colleges details.docx" (Affiliated Colleges under JNTU-GV).
// Values are copied verbatim from the diary. A key left out = keep the DB value.
// Run: node scripts/update_contacts_diary_2027.js            (dry run, prints diff)
//      node scripts/update_contacts_diary_2027.js --apply    (writes in one transaction)
import "dotenv/config";
import postgres from "postgres";

const VZM = "Vizianagaram", SKL = "Srikakulam", VSP = "Visakhapatnam", AKP = "Anakapalli";

const rows = [
  // ── Srikakulam ──
  { code: "JNTUV-010", district: SKL, principal_name: "Dr. A.S. Srinivasa Rao", principal_phone: "9440121465", alternate_phone: "8945245666", email: "principal@adityatekkali.edu.in", website: "www.adityatekkali.edu.in", address: "Tekkali (Mandal), Srikakulam District - 532201" },
  { code: "JNTUV-032", district: SKL, principal_name: "Dr. S C V Ramana Murty Naidu", principal_phone: "9440535787", alternate_phone: "9705576693", email: "principal_svcet@yahoo.com", website: "www.svcet.net", address: "NH-16, Etcherla, Srikakulam - 532410, Andhra Pradesh" },
  { code: "JNTUV-021", district: SKL, principal_name: "Dr. Yenda Srinivasa Rao", principal_phone: "9492546575", alternate_phone: "7382651411", email: "principal_w6@yahoo.co.in", website: "www.srisivani.com", address: "Chilakapalem (V), Etcherla (M), Srikakulam - 532410, Andhra Pradesh" },
  { code: "JNTUV-031", district: SKL, principal_name: "Dr. K. Raj Kiran", principal_phone: "7382651422", alternate_phone: "7382651422", email: "rajkiran.kolakota@gmail.com", website: "www.srisivanisscp.com", address: "NH-16, Chilakapalem Junction, Etcherla Mandal, Srikakulam District - 532410" },
  // ── Vizianagaram ──
  { code: "JNTUV-002", district: VZM, principal_name: "Dr. YMC. Sekhar", principal_phone: "9440018657", alternate_phone: "08922-241732, 241199", email: "principal@mvgrce.edu.in", website: "http://www.mvgrce.com", address: "Vizianagaram Campus, Chintalavalasa, Vizianagaram - 535005" },
  { code: "JNTUV-003", district: VZM, principal_name: "Dr. C.L.V.R.S.V. Prasad", principal_phone: "9441406014", alternate_phone: "08941-251592", email: "prasad.clvrsv@gmrgroup.in", website: "www.gmrit.edu.in", address: "GMR Nagar, Rajam - 532127, Vizianagaram District" },
  { code: "JNTUV-015", district: VZM, principal_name: "Dr. A. Arjuna Rao", principal_phone: "9440803924", alternate_phone: "08916696601, 9440803925", email: "principal@miracleeducationalsociety.com", website: "https://www.miracle.edu.in", address: "Miracle City, Bhogapuram - 535216, Vizianagaram District" },
  { code: "JNTUV-029", district: VZM, principal_name: "Dr. K.S.Srikanth", principal_phone: "939058737", alternate_phone: "9000559466", email: "8kprincipalggib@gmail.com", website: "www.gokulcollege.com", address: "Piridi Village,Bobbili Mandal, Vizianagaram District, Andhra Pradesh - 535002" },
  { code: "JNTUV-020", district: VZM, principal_name: "Dr. Bala Bhaskara Rao", principal_phone: "8217665719", alternate_phone: "08952-281061", email: "sttheressa99@gmail.com", website: "https://sttheressaengg.ac.in", address: "Garividi, Cheepurupalli Garbham Road, Vizianagaram District - 535101" },
  { code: "JNTUV-018", district: VZM, principal_name: "Dr. Potnuru Govinda Rao", principal_phone: "7093107229", alternate_phone: "9701023789", email: "hq.principal@gmail.com", website: "arta.ac.in", address: "Basavapalem (V), Bhogapuram (M), Vizianagaram District - 531162" },
  { code: "JNTUV-025", district: VZM, principal_name: "Dr. D. V. Ramamurthy", principal_phone: "9676788855", alternate_phone: "08922-234775", email: "principal@sitam.co.in", website: "www.sitam.co.in", address: "Gajularega, Kondakarakam Post, Vizianagaram District - 535002" },
  { code: "JNTUV-004", district: VZM, principal_name: "Dr. V.V. Rama Reddy", principal_phone: "9490304747", alternate_phone: "9490344747", email: "principal@lendi.org", website: "www.lendi.org", address: "Jonnada (Vill), Denkada (Mandal), Vizianagaram - 535005" },
  { code: "JNTUV-034", district: VZM, principal_name: "Dr. B. Murali Krishna", principal_phone: "7997903696", alternate_phone: "7997903696", email: "principal@aietta.ac.in", website: "aietta.ac.in", address: "Cherukupally (Village), Near Tagarapuvalasa Bridge, Bhogapuram (Mandal), Vizianagaram - 531162" },
  { code: "JNTUV-030", district: VZM, principal_name: "Dr. C.H. Madhu", principal_phone: "7799263656", alternate_phone: null, email: "principalgokul@yahoo.com", website: null, address: "Piridi Village, Bobbili Mandal, Vizianagaram District" },
  { code: "JNTUV-026", district: VZM, principal_name: "Dr. K. Purna Nagasree", principal_phone: "9398020669", alternate_phone: "95534929999", email: "principalavanthit5@gmail.com", website: "avanthipharma.ac.in", address: "Cherukupalli, Bhogapuram (M), Vizianagaram District - 531162" },
  // ── Visakhapatnam ──
  // JNTUV-005 was mislabelled "Avanthi IET" (West Godavari, AUT); confirmed to be Sai Ganapathi (6F), non-autonomous.
  { code: "JNTUV-005", name: "Sai Ganapathi Engineering College", type: "NONAUT", district: VSP, principal_name: "Dr. Bapi Raju", principal_phone: "9966875588", alternate_phone: "9966992001", email: "principal.sgec@gmail.com", website: "www.sgec.edu.in", address: "Gidijala (Village), Anandapuram (Mandal), Visakhapatnam - 531173" },
  { code: "JNTUV-024", district: VSP, principal_name: "Dr. K.V. Muralidhara Rao", principal_phone: "9121214324", alternate_phone: "8922248039", email: "urlvisakha@gmail.com", website: "www.visakhavimt.com", address: "Dakamarri, Bheemunipatnam, Visakhapatnam - 531162" },
  { code: "JNTUV-008", district: VSP, principal_name: "Dr. A. Vijay Kumar", principal_phone: "9963261138", alternate_phone: "08922-248001", email: "principal@racollege.com", website: "www.raghuenggcollege.com", address: "Dakamarri (V), Bheemunipatnam (M), Visakhapatnam District - 531162" },
  { code: "JNTUV-011", district: VSP, principal_name: "Dr. D.N. Naveen Kumar", principal_phone: "9885874533", alternate_phone: "8500578327", email: "principalallsaints123@gmail.com", website: "www.allsaintspgcollege.edu.in", address: "Maharajupeta Jn, Singannabanda, Visakhapatnam - 531162" },
  { code: "JNTUV-007", district: VSP, principal_name: "Dr. J. Sudhakar", principal_phone: "9052066699", alternate_phone: "0891-2755333", email: "principal@vignaniit.edu.in", website: "www.vignaniit.edu.in", address: "Beside VSEZ, Near Duvvada Railway Station, Kurmannapalem, Visakhapatnam District - 530049" },
  { code: "JNTUV-013", district: VSP, principal_name: "Dr. K. Suresh", principal_phone: "9121214308", alternate_phone: "9949993478", email: "principal@cec.ac.in", website: "www.cec.ac.in", address: "Kommadi, Madhurawada, Visakhapatnam - 530048" },
  { code: "JNTUV-022", district: VSP, principal_name: "Dr. B. Arundhati", principal_phone: "9441957596", alternate_phone: "9133300357", email: "viewprincipal@gmail.com", website: "view.edu.in", address: "Kapujaggarajupeta, VSEZ Post, Visakhapatnam - 530049" },
  // Diary row for Baba (NR) repeats VIET's phone/email/website verbatim, so only name/address are taken.
  { code: "JNTUV-036", district: VSP, principal_name: "Dr. M. Rajan Babu", address: "PM Palem, Bakkanapalem (V), Madhurawada (Post), Visakhapatnam - 530048" },
  { code: "JNTUV-023", district: VSP, principal_name: "Dr. G. V. Pradeep Varma", principal_phone: "9440262833", alternate_phone: "99559617471", email: "principal@viet.edu.in", website: "www.viet.edu.com", address: "88th Division, Narava, Gopalapatnam, Visakhapatnam - 530027" },
  { code: "JNTUV-017", district: VSP, principal_name: "Dr. S. Sambhu Prasad", principal_phone: "+919533033334", alternate_phone: "+918933220125/126", email: "principal@nsrit.edu.in", website: "www.nsrit.edu.in", address: "Pendurthi Anandapuram Highway, Sontyam, Visakhapatnam - 531173" },
  // Diary lists www.nsriet.edu.in under the address and www.nsrit.edu.in (NSRIT's) under contact; nsriet is theirs.
  { code: "JNTUV-016", district: VSP, principal_name: "Dr. M.A. Khadar Baba", principal_phone: "6300272827", alternate_phone: "6303855066", email: "nsriet.principal@gmail.com", website: "www.nsriet.edu.in", address: "Dakamarri, Bheemunipatnam (M), Visakhapatnam - 531162" },
  { code: "JNTUV-027", district: VSP, principal_name: "Dr. V. Sridhar Patnaik", principal_phone: "9949638777", alternate_phone: null, email: "principal@beharaengg.edu.in", website: "www.bcet.in", address: "Narava, 88th Ward, GVMC, Visakhapatnam - 530027" },
  { code: "JNTUV-035", district: VSP, principal_name: "Dr. Y. Srinivasa Rao", principal_phone: "9866399928", alternate_phone: "0891-2511222", email: "ysrvignan@gmail.com", website: "vignanpharma.com", address: "Beside VSEZ, Kapujaggarajupeta, Duvvada, Visakhapatnam - 530049" },
  { code: "JNTUV-028", district: VSP, principal_name: "Dr. Rajananda Swamy", principal_phone: "9908725742", alternate_phone: "08933294120", email: "principal.ecops@gmail.com", website: null, address: "Singannabanda, Visakhapatnam District - 531162" },
  { code: "JNTUV-033", district: VSP, principal_name: "Dr. P. Umadevi", principal_phone: "9440895977", alternate_phone: "85222876431", email: "principalvnip20@gmail.com", website: "www.vnips.in", address: "Mindivanipalem, Sontyam, Anandapuram (M), Visakhapatnam - 531173" },
  // ── Anakapalli ──
  { code: "JNTUV-012", district: AKP, principal_name: "Dr. C.P.V.N.J. Mohan Rao", principal_phone: "9849147304", alternate_phone: "08932222382", email: "principal_aiet@yahoo.com", website: "www.avanthienggcollege.ac.in", address: "Makavarapalem, Narsipatnam, Anakapalli District - 531113" },
  { code: "JNTUV-014", district: AKP, principal_name: "Dr. P. S. N. Murty", principal_phone: "9440512329", alternate_phone: "9912283335", email: "psn.murty71@gmail.com", website: "www.giits.in", address: "Aganampudi, Gonnavanipalem, Parawada Mandal, Anakapalli District - 530053" },
  { code: "JNTUV-019", district: AKP, principal_name: "Dr. G. Bala Murali Krishna", principal_phone: "7396398023", alternate_phone: "9603185333", email: "simhadhriedusocieties@gmail.com", website: "simhadhri.edu", address: "Narapadu (V), Sabbavaram (M), Ammulupalem (PO), Anakapalli - 531002" },
  { code: "JNTUV-006", district: AKP, principal_name: "Dr. Rugada Vaikunta Rao", principal_phone: "9963993229", alternate_phone: "9493434508", email: "principal@diet.edu.in", website: "www.diet.edu.in", address: "NH-16, Bypass Road, Anakapalle - 531002" },
];

const apply = process.argv.includes("--apply");
const sql = postgres(process.env.DATABASE_URL, { ssl: "require", max: 1 });

const codes = rows.map((r) => r.code);
if (new Set(codes).size !== codes.length) throw new Error("duplicate college code in list");
const existing = new Map((await sql`SELECT * FROM colleges WHERE code IN ${sql(codes)}`).map((c) => [c.code, c]));
const missing = codes.filter((c) => !existing.has(c));
if (missing.length) throw new Error(`codes not in DB: ${missing.join(", ")}`);

let changed = 0;
await sql.begin(async (tx) => {
  for (const { code, ...patch } of rows) {
    const old = existing.get(code);
    const cols = Object.keys(patch).filter((k) => (old[k] ?? null) !== patch[k]);
    if (!cols.length) continue;
    changed++;
    console.log(`\n${code} ${old.name}`);
    for (const k of cols) console.log(`  ${k}: ${JSON.stringify(old[k])} -> ${JSON.stringify(patch[k])}`);
    if (!apply) continue;
    await tx`UPDATE colleges SET ${tx(patch, cols)} WHERE code = ${code}`;
    if (cols.includes("email")) await tx`UPDATE users SET contact_email = ${patch.email} WHERE college_code = ${code}`;
  }
  if (apply) {
    await tx`INSERT INTO audit_logs (college_code, academic_year, user_id, commit_message, changes_payload)
             VALUES ('ALL', 'SYSTEM', 'superadmin', ${`Principal & contact directory refreshed from JNTUGV Diary 2027 (${changed} colleges)`}, ${JSON.stringify({ source: "JNTUGV_Diary_2027.docx", codes })})`;
  }
});
console.log(`\n${changed} colleges ${apply ? "updated" : "would change (dry run; pass --apply)"}.`);
await sql.end();
