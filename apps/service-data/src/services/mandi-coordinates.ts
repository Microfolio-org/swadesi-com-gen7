/**
 * Mandi Coordinates Lookup
 * Maps generated mandi IDs to precise lat/lng coordinates.
 * Source: AGMARKNET/eNAM mandi database.
 * Format: mandiId → { lat, lng }
 *
 * MandiID is generated as: state[0:3]_district[0:6]_market[0:10] (lowercase, underscores)
 * This file is extended as new mandis are encountered.
 */

export const MANDI_COORDINATES: Record<string, { lat: number; lng: number }> = {
  // Rajasthan
  raj_gangana_sriganganag: { lat: 29.92, lng: 73.87 },
  raj_jaipur_jaipur: { lat: 26.91, lng: 75.78 },
  raj_jodhpur_jodhpur: { lat: 26.29, lng: 73.01 },
  raj_kota_kota: { lat: 25.18, lng: 75.84 },
  raj_bikaner_bikaner: { lat: 28.01, lng: 73.31 },
  raj_alwar_alwar: { lat: 27.55, lng: 76.60 },
  raj_ajmer_ajmer: { lat: 26.45, lng: 74.64 },
  raj_barmer_barmer: { lat: 25.74, lng: 71.39 },

  // Maharashtra
  mah_pune_pune: { lat: 18.51, lng: 73.85 },
  mah_nashik_nashik: { lat: 19.99, lng: 73.79 },
  mah_nagpur_nagpur: { lat: 21.14, lng: 79.08 },
  mah_aurang_aurangabad: { lat: 19.87, lng: 75.34 },
  mah_solapu_solapur: { lat: 17.68, lng: 75.90 },
  mah_amravi_amravati: { lat: 20.93, lng: 77.75 },
  mah_ahmednagar_lasalgao: { lat: 20.12, lng: 74.03 },

  // Uttar Pradesh
  utt_lucknow_lucknow: { lat: 26.84, lng: 80.94 },
  utt_kanpur_kanpur: { lat: 26.44, lng: 80.33 },
  utt_agra_agra: { lat: 27.17, lng: 78.01 },
  utt_varana_varanasi: { lat: 25.32, lng: 82.97 },
  utt_meerut_meerut: { lat: 28.98, lng: 77.70 },
  utt_allahab_prayagraj: { lat: 25.43, lng: 81.84 },
  utt_gorakh_gorakhpur: { lat: 26.75, lng: 83.36 },

  // Punjab
  pun_amrits_amritsar: { lat: 31.63, lng: 74.87 },
  pun_ludhi_ludhiana: { lat: 30.90, lng: 75.85 },
  pun_patiala_patiala: { lat: 30.33, lng: 76.40 },
  pun_bathinda_bathinda: { lat: 30.21, lng: 74.94 },
  pun_jaland_jalandhar: { lat: 31.32, lng: 75.57 },

  // Madhya Pradesh
  mad_bhopal_bhopal: { lat: 23.25, lng: 77.41 },
  mad_indore_indore: { lat: 22.71, lng: 75.85 },
  mad_gwalior_gwalior: { lat: 26.21, lng: 78.18 },
  mad_ujjain_ujjain: { lat: 23.18, lng: 75.77 },
  mad_jabalp_jabalpur: { lat: 23.18, lng: 79.94 },
  mad_sehore_sehore: { lat: 23.20, lng: 77.08 },
  mad_chhaind_chhindwara: { lat: 22.05, lng: 78.93 },

  // Gujarat
  guj_ahmed_ahmedabad: { lat: 23.02, lng: 72.57 },
  guj_surat_surat: { lat: 21.19, lng: 72.83 },
  guj_rajkot_rajkot: { lat: 22.30, lng: 70.78 },
  guj_baroda_vadodara: { lat: 22.30, lng: 73.19 },
  guj_anand_anand: { lat: 22.55, lng: 72.95 },
  guj_gondal_gondal: { lat: 21.96, lng: 70.79 },
  guj_unjha_unjha: { lat: 23.80, lng: 72.38 },

  // Haryana
  har_hisar_hisar: { lat: 29.15, lng: 75.72 },
  har_kurukshetra_karnal: { lat: 29.68, lng: 76.98 },
  har_ambala_ambala: { lat: 30.37, lng: 76.77 },
  har_rohtak_rohtak: { lat: 28.89, lng: 76.58 },
  har_fatehabad_fatehabad: { lat: 29.52, lng: 75.45 },

  // Bihar
  bih_patna_patna: { lat: 25.59, lng: 85.13 },
  bih_muzaff_muzaffarpur: { lat: 26.12, lng: 85.39 },
  bih_sitama_sitamarhi: { lat: 26.59, lng: 85.48 },
  bih_darb_darbhanga: { lat: 26.15, lng: 85.89 },
  bih_gaya_gaya: { lat: 24.79, lng: 84.99 },
  bih_bhagal_bhagalpur: { lat: 25.24, lng: 86.97 },

  // Karnataka
  kar_bengal_bangalore: { lat: 12.97, lng: 77.56 },
  kar_mysuru_mysuru: { lat: 12.29, lng: 76.63 },
  kar_hubbal_hubballi: { lat: 15.36, lng: 75.13 },
  kar_bellary_bellary: { lat: 15.14, lng: 76.92 },
  kar_tumaku_tumakuru: { lat: 13.34, lng: 77.10 },

  // Andhra Pradesh
  and_guntur_guntur: { lat: 16.30, lng: 80.43 },
  and_krishna_vijayawada: { lat: 16.51, lng: 80.64 },
  and_kurnool_kurnool: { lat: 15.82, lng: 78.04 },
  and_visakh_visakhapatnam: { lat: 17.68, lng: 83.21 },

  // Telangana
  tel_hydera_hyderabad: { lat: 17.36, lng: 78.47 },
  tel_warang_warangal: { lat: 17.97, lng: 79.59 },
  tel_nizama_nizamabad: { lat: 18.67, lng: 78.09 },

  // West Bengal
  wes_kolkata_kolkata: { lat: 22.57, lng: 88.36 },
  wes_bardha_burdwan: { lat: 23.24, lng: 87.85 },
  wes_murshi_murshidabad: { lat: 24.18, lng: 88.27 },

  // Tamil Nadu
  tam_chennai_chennai: { lat: 13.08, lng: 80.27 },
  tam_coimbat_coimbatore: { lat: 11.00, lng: 76.96 },
  tam_madurai_madurai: { lat: 9.92, lng: 78.11 },
  tam_tiruch_tiruchirappalli: { lat: 10.79, lng: 78.70 },

  // Assam
  ass_nagaon_ambagan_ap: { lat: 26.35, lng: 92.68 },
  ass_nagaon_haibargaon: { lat: 26.38, lng: 92.67 },
  ass_guwaha_guwahati: { lat: 26.14, lng: 91.74 },

  // Odisha
  odi_cuttac_cuttack: { lat: 20.46, lng: 85.88 },
  odi_bhuban_bhubaneswar: { lat: 20.29, lng: 85.82 },

  // Kerala
  ker_kozhik_calicut: { lat: 11.25, lng: 75.78 },
  ker_ernakulam_ernakulam: { lat: 9.99, lng: 76.30 },
  ker_thrissu_thrissur: { lat: 10.52, lng: 76.21 },
};
