// Made-up reports only. Run: node scripts/test_cadrads.js
const C = require('../assets/cadrads.js');
function auto(t) {
  const r = C.parse(t), v = {}; C.VESSELS.forEach(k => v[k] = r.v[k].cat);
  const pc = C.pFromCAC(r.cac), ps = C.pFromSIS(r.sis);
  const p = (C.plaqueMethods({ pStated: r.pStated, cac: r.cac, sis: r.sis, visual: r.visual, s: r.s })[0] || [])[0];
  const i = C.iFromFFR(r.ffr) || r.ffrQual || r.ctp || null;
  const s = C.score({ v, excluded: Object.fromEntries(Object.keys(r.bypassed).map(k => [k, true])), plaque: r.plaque, p, n: r.n, hrp: r.hrpStated || r.hrpSame, i, s: r.s, g: r.g, e: r.e, nonobs: Object.fromEntries(C.VESSELS.map(k => [k, r.v[k].nonobs])) });
  return { code: s.code, r, s };
}
const T = [
['structured normal', `Calcium score: 0.
Left main: Normal.
LAD: No plaque or stenosis.
LCx: No plaque or stenosis.
RCA: Dominant. No plaque or stenosis.`, '0'],
['one line normal', `Normal coronary origins. The coronary arteries are normal, with no plaque or stenosis.`, '0'],
['structured 4A', `Coronary calcium score: LM 0, LAD 312, LCx 45, RCA 95, total 452 (85th percentile).
Left main: Patent without plaque or stenosis.
LAD: Mixed plaque in the proximal LAD causing severe (70-99%) stenosis. Positive remodeling and low-attenuation plaque are present. D1 has mild (25-49%) stenosis.
LCx: Calcified plaque with minimal (<25%) stenosis.
RCA: Calcified plaque in the mid RCA with mild (25-49%) stenosis.
CT-FFR: 0.72 distal to the LAD lesion.`, '4A/P3/HRP/I+'],
['prose', `There is moderate stenosis (50-69%) of the mid LAD due to calcified plaque. The RCA has mild stenosis. The circumflex and left main have no stenosis. Agatston score is 220. No high-risk plaque features such as positive remodeling or napkin-ring sign.`, '3/P2'],
['reverse order pair', `25-49% stenosis in the proximal LAD, 50-69% stenosis in the distal RCA. No stenosis in the left main or LCx. Calcified plaque is present. SIS is 5.`, '3/P3'],
['LM', `Left main: Calcified plaque with 50% stenosis.\nLAD: 25-49% stenosis.\nLCx: normal.\nRCA: normal.\nCAC score 1,245.`, '4B/P4'],
['3VD', `LAD: 70-99% stenosis, calcified plaque.\nLCx: severe stenosis in the mid segment.\nRCA: 80% stenosis of the proximal RCA.\nLeft main: no stenosis.\nCalcium score 3607.`, '4B/P4'],
['occlusion', `LM: normal. LAD: mild stenosis. LCx: mild stenosis. RCA: Chronic total occlusion of the mid RCA. Total Agatston score: 640.`, '5/P3'],
['subtotal', `Left main normal. LAD: subtotal occlusion of the proximal LAD. LCx normal. RCA normal. Noncalcified plaque. SIS 1`, '4A/P1'],
['stent nondx', `LM: No stenosis.\nLAD: Stent in the proximal LAD, lumen non-evaluable due to blooming artifact. Mild calcified plaque distal to the stent without stenosis.\nLCx: Mild calcified plaque without stenosis.\nRCA: Mild calcified plaque, no stenosis.`, 'N/P2/S'],
['mod + N', `LAD: 50-69% stenosis, moderate mixed plaque. RCA: The distal RCA is non-diagnostic because of motion. LCx: normal. LM: normal.`, '3/P2/N'],
['FFR neg', `Mid LAD 70-99% stenosis from calcified plaque. LM, LCx and RCA without stenosis. CAC 180. CT-FFR 0.86 (normal >0.80).`, '4A/P2/I-'],
['FFR grey', `Mid LAD 50-69% stenosis from calcified plaque. LM, LCx and RCA without stenosis. CAC 180. CT-FFR is 0.78.`, '3/P2/I+/-'],
['CTP', `Severe stenosis of the distal RCA with calcified plaque. LM, LAD and LCx: no stenosis. CAC 150. Stress CT perfusion shows no reversible perfusion defect.`, '4A/P2/I-'],
['anomalous', `Anomalous origin of the left main from the right sinus with interarterial course. No plaque or stenosis in the LM, LAD, LCx or RCA.`, '0/E'],
['graft', `Prior CABG. LIMA to LAD is patent without stenosis. SVG to RCA is occluded. LCx: mild stenosis with calcified plaque. SIS 6.`, '5/P3/G'],
['no signif', `LAD: calcified plaque, no significant stenosis. LCx normal. RCA normal. LM normal. CAC 40`, null],
['ef trap', `LVEF is 60%. LAD: minimal stenosis with calcified plaque. LM, LCX, RCA normal. CAC 12.`, '1/P1'],
['aortic traps', `LAD: normal. LCx: normal. RCA: normal. LM: normal. Calcium score 0.\nNo aortic dissection. Ascending aortic aneurysm measures 4.5 cm. Severe calcification of the aortic valve. Severe aortic stenosis.`, '0'],
['spanning', `LAD: 40-60% stenosis with mixed plaque. LM normal. LCx normal. RCA normal. SIS 2`, '3/P1'],
['list', `Mild stenosis of the LAD, LCx and RCA due to calcified plaque. Left main is normal. CAC 95.`, '2/P1'],
['list prev', `The LAD, LCx and RCA have mild stenosis from calcified plaque. Left main is normal. CAC 95.`, '2/P1'],
['neg moderate', `LAD: Scattered calcified plaque with minimal stenosis, no moderate or severe stenosis. LCx: normal. RCA: normal. LM: normal. CAC 30.`, '1/P1'],
['left dominant pda', `LCx: Dominant. PDA with 50-69% stenosis, noncalcified plaque. LAD: normal. RCA: normal. LM: normal. SIS 1.`, '3/P1'],
['plaque unstated amount', `LAD: calcified plaque with mild stenosis. LCx: normal. RCA: normal. LM: normal.`, '2/P?'],
['explicit P', `LAD: calcified plaque with mild stenosis. LCx: normal. RCA: normal. LM: normal. Overall plaque burden is moderate.`, '2/P2'],
['no stent', `No prior stents or bypass grafts. LAD: mild stenosis, calcified plaque. LCx normal. RCA normal. LM normal. CAC 50.`, '2/P1'],
['mild plaque mod stenosis', `LAD: Mild calcified plaque in the mid LAD resulting in moderate stenosis. LCx: normal. RCA: normal. LM: normal.`, '3/P1'],
['instent', `LAD: Patent stent in the mid LAD with 70-99% in-stent restenosis. LM: normal. LCx: calcified plaque, <25% stenosis. RCA: normal. CAC 420.`, '4A/P?/S'],
['stent uses SIS', `LAD: Patent stent in the mid LAD. Calcified plaque, 25-49% stenosis. LM, LCx, RCA normal. CAC 1200. SIS 4.`, '2/P2/S'],
['stent uses visual', `RCA: Patent stent. Mild calcified plaque with 1-24% stenosis. LAD: moderate calcified plaque with 25-49% stenosis. LM and LCx normal. CAC 900.`, '2/P2/S'],
['small vessel', `LAD: mild stenosis with calcified plaque; D2 is less than 1.5 mm and non-diagnostic. LCx normal. RCA normal. LM normal. CAC 60.`, '2/P1'],
['multi-line cac', `CORONARY CALCIUM SCORE:\nLM: 0\nLAD: 120\nLCx: 30\nRCA: 95\nTotal: 245\n\nCORONARY CTA:\nLM: Normal.\nLAD: Calcified plaque, mild (25-49%) stenosis.\nLCx: Calcified plaque, minimal (1-24%) stenosis.\nRCA: Calcified plaque, moderate (50-69%) stenosis.`, '3/P2'],
['stenosis then without', `The LAD demonstrates moderate stenosis without high-risk plaque features. LM, LCx and RCA are normal. Mixed plaque. SIS 3.`, '3/P2'],
['occluded neg', `No occlusion. LAD: 60% stenosis, calcified plaque. LM: normal. LCx: normal. RCA: normal. CAC 101`, '3/P2'],
['FFR heading list', `LM: normal.\nLAD: 50-69% stenosis, mixed plaque.\nLCx: normal.\nRCA: 50-69% stenosis, mixed plaque.\nCAC 310.\nCT-FFR:\nLAD: 0.74\nRCA: 0.88`, '3/P3/I+'],
['percent sign words', `LAD: 30 percent stenosis, calcified plaque. LM: normal. LCx: normal. RCA: normal. CAC 5.`, '2/P1'],
['segments listed', `Left main: No plaque or stenosis.\nLAD:\nProximal: Calcified plaque, minimal stenosis (1-24%).\nMid: Mixed plaque, moderate stenosis (50-69%).\nDistal: Normal.\nLCx: Normal.\nRCA: Normal.\nAgatston 88`, '3/P1'],
['wrapped lines', `LAD: Mixed plaque in the proximal segment causing\nmoderate (50-69%) stenosis.\nLCx: Normal.\nRCA: Normal.\nLeft main: Normal.\nCAC 77`, '3/P1'],
['no plaque but', `Left main: No plaque. LAD: No calcified plaque, but noncalcified plaque causes 25-49% stenosis. LCx: No plaque. RCA: No plaque. SIS 1`, '2/P1'],
['hrp split vessels', `LAD: spotty calcification, 25-49% stenosis. RCA: positive remodeling, calcified plaque, 25-49% stenosis. LM and LCx normal. CAC 80`, '2/P1'],
['hrp phrase', `LAD: noncalcified plaque with 50-69% stenosis and high-risk plaque features (positive remodeling, napkin-ring sign). LM, LCx, RCA normal. SIS 2`, '3/P1/HRP'],
['CTO history', `RCA: Chronically occluded in the mid segment with collaterals. LAD: 25-49% stenosis, calcified plaque. LCx: 1-24% stenosis, calcified plaque. LM: normal. CAC 900`, '5/P3'],
['lad cat words', `Severe stenosis in the mid LAD. Moderate stenosis in the proximal RCA. Minimal stenosis in the LCx. No left main stenosis. Extensive plaque burden overall.`, '4A/P4'],
['stent no ISR', `RCA: Stent in the proximal RCA is patent without in-stent restenosis. Calcified plaque elsewhere with 1-24% stenosis. LAD: 1-24% stenosis. LCx: normal. LM: normal. SIS 4`, '1/P2/S'],
['bridge', `LAD: Myocardial bridge in the mid LAD. No plaque or stenosis. LM, LCx, RCA normal.`, '0'],
['LAD ulceration percent plaque', `LAD: 50-69% stenosis; plaque is 80% calcified. LM, LCx, RCA normal. CAC 200`, '3/P2'],
['valve ca', `LM: normal. LAD: normal. LCx: normal. RCA: normal.\nAortic valve: Trileaflet, mild calcification. Aortic atherosclerosis is present.`, '0'],
['aneurysm', `RCA: Coronary artery aneurysm of the proximal RCA measuring 9 mm. No stenosis or plaque. LM, LAD, LCx: normal.`, '0/E'],
['ostial LM gt50', `Left main has greater than 50% stenosis with calcified plaque. LAD, LCx and RCA have mild stenosis. CAC 550`, '4B/P3'],
['patent lima native', `LIMA to the LAD is widely patent. Native LCx has mild stenosis and RCA has mild stenosis from calcified plaque. SIS 3. Prior bypass surgery.`, '2/P2/G'],
['A',`The left main coronary artery arises normally from the left coronary cusp and bifurcates into the LAD and LCx. It is free of disease. The LAD is a large vessel that wraps the apex. There is a noncalcified plaque in the proximal segment with 50 to 69% luminal narrowing. The mid and distal LAD are normal. The LCx is nondominant and gives off two obtuse marginal branches, without plaque. The RCA is dominant and shows scattered calcified plaque with less than 25% stenosis. Agatston score 64.`,'3/P1'],
['B',`LEFT MAIN: Short, normal in caliber. No plaque.
LEFT ANTERIOR DESCENDING: Calcified and noncalcified plaque in the proximal and mid segments. Maximum stenosis 25-49%. Diagonal branches: patent.
LEFT CIRCUMFLEX: Minimal calcified plaque, no stenosis.
RIGHT CORONARY ARTERY: No plaque. No stenosis.
TOTAL AGATSTON SCORE: 118`,'2/P2'],
['C',`Coronary arteries: Right dominant circulation.
- LM: no significant plaque or stenosis
- LAD: mixed plaque prox LAD w/ 70% stenosis
- LCx: calcified plaque w/ 30% stenosis
- RCA: calcified plaque w/ 40-50% stenosis
CACS = 389`,null],
['D',`There is severe three-vessel disease. The proximal LAD has 80-90% stenosis. The mid circumflex has 70-80% stenosis. The mid RCA has 90% stenosis. The left main has less than 25% stenosis. Heavy calcified plaque throughout. Calcium score is 1,856.`,'4B/P4'],
['E',`Status post CABG with LIMA-LAD, SVG-OM1, and SVG-RCA. The LIMA graft is patent. The SVG to OM1 is patent. The SVG to RCA is patent. Native LAD: occluded proximally. Severe native disease. SIS 10.`,null],
['F',`No coronary artery calcification. No noncalcified plaque. No coronary stenosis. Normal coronary artery origins without anomalous course.`,'0'],
['G',`LAD: Eccentric low attenuation plaque with positive remodeling and spotty calcification in the mid LAD, moderate stenosis (50-69%). LM: normal. LCx: normal. RCA: normal. SIS=1. FFRCT 0.83 in the mid LAD, distal LAD 0.79.`,null],
['H',`LM: normal. LAD: Motion artifact limits evaluation of the mid LAD, which is nondiagnostic. LCx: normal. RCA: normal. No plaque in the evaluable segments.`,'N'],
['I',`Calcium score 0 (0th percentile). LM, LAD, LCx and RCA are normal without plaque or stenosis. LVEF 65%. No pulmonary embolism. Small hiatal hernia. Pulmonary artery measures 2.8 cm.`,'0'],
['J',`RCA: 100% occlusion of the proximal RCA with bridging collaterals. LAD: 50% stenosis. LCx: 20% stenosis. LM: 10% stenosis. Diffuse calcified plaque. CAC 2200`,'5/P4'],
['K',`LAD: Mild atherosclerosis with no more than mild stenosis. LCx: Mild atherosclerosis with no more than minimal stenosis. RCA: normal. LM: normal.`,'2/P1'],
['L',`The LAD contains a moderate amount of mixed plaque resulting in mild stenosis. LCx, RCA and LM normal.`,'2/P2'],
['M',`Mid LAD stent is patent. No in-stent restenosis. Remainder of LAD normal. LCx: <25% stenosis due to calcified plaque. RCA: 25-49% stenosis due to calcified plaque. LM normal. SIS 3.`,'2/P2/S'],
['N',`LAD: 25-49% stenosis at the ostium of D1; plaque is noncalcified. LM normal. LCX normal. RCA: 1-24% stenosis with calcified plaque. CAC: 22.`,'2/P1'],
['O',`Left main: There is no stenosis. LAD: There is calcified plaque in the proximal LAD resulting in a moderate stenosis. There is no stenosis in the diagonals. LCx: No stenosis. RCA: There is noncalcified plaque in the PDA resulting in a severe stenosis. CAC 330`,'4A/P3'],
['P',`LAD: mild luminal irregularities without stenosis. LM normal. LCx normal. RCA normal. CAC 8`,'1/P1'],
['Q',`LM: normal. LAD: Calcified plaque with mild stenosis. LCx: normal. RCA: normal. CAC 90. Ascending aorta is dilated with a 50% increase. Aortic valve bioprosthesis. Renal artery stenosis cannot be excluded.`,'2/P1'],
['R',`Moderate to severe stenosis of the proximal LAD due to noncalcified plaque. LM, LCx, RCA no stenosis. SIS 1`,'4A/P1'],
['S',`LAD: Severe calcification with blooming; stenosis cannot be graded in the proximal segment. RCA: 70-99% stenosis. LCx: 1-24% stenosis. LM: no stenosis. CAC 1500`,'4A/P4/N'],
['T',`LAD: no plaque. LCx: no plaque. RCA: no plaque. LM: no plaque.`,'0'],
];
// bypass graft cases
T.push(
['PN graft test', `CAC score of 2000, SVG to R-PDA bypass is moderately stenosed. LIMA to LAD and SVG to OM1 are patent without stenosis. \nNative RCA proximal to graft is occluded. Severe LM stenosis. \nBut vessels distal to graft anastomosis are patent. `, '3/P4/G'],
['doc example 1', `Patent LIMA to LAD. Severe stenosis of the proximal LAD. LCx: 25-49% stenosis. RCA: 25-49% stenosis. LM: normal. Overall plaque burden is moderate.`, '2/P2/G'],
['doc example 2', `The SVG to the RCA is occluded. LIMA to LAD and SVG to LCX are patent. Severe plaque burden overall.`, '5/P3/G'],
['graft headings', `GRAFTS:\nLIMA to LAD: Widely patent.\nSVG to OM1: 70-99% stenosis at the mid graft body.\nSVG to RPDA: Patent.\n\nNATIVE CORONARIES:\nLM: Severe stenosis.\nLAD: Occluded proximally.\nLCx: Occluded proximally.\nRCA: Occluded proximally.\nCAC 1800`, '4A/P4/G'],
['all grafts patent', `CABG with LIMA to LAD, SVG to OM2 and SVG to PDA. All grafts are patent. Native LAD, LCx and RCA are occluded proximally. CAC 1500.`, '1/P4/G'],
['beyond', `LIMA to LAD is patent. LAD distal to the anastomosis has 50-69% stenosis. Proximal LAD is occluded. LCx: normal. RCA: normal. LM: normal. CAC 700`, '3/P3/G'],
['LM not protected', `LIMA to LAD is patent. Left main has 60% stenosis. LCx: normal. RCA: normal. CAC 700`, '4B/P3/G'],
['hyphen', `LIMA-LAD patent. SVG-OM1 occluded. SVG-RCA patent. LM normal. CAC 1200`, '5/P4/G'],
['sequential', `Sequential SVG to D1 and OM1 is patent. LIMA to LAD is patent. RCA: 1-24% stenosis. Severe left main stenosis. CAC 350`, '1/P3/G'],
['graft later', `Prior CABG with LIMA to LAD and SVG to PDA. The LIMA is widely patent. The SVG has mild stenosis at the ostium. LCx: normal. LM: normal. CAC 410`, '2/P3/G'],
['mammary words', `Left internal mammary artery graft to the LAD is patent. Saphenous vein graft to the right coronary artery demonstrates 50% stenosis. LM: normal. LCx: normal. CAC 90`, '3/P1/G'],
['ungrafted severe', `LIMA to LAD is patent without stenosis. Native RCA has severe stenosis. LCx normal. LM normal. CAC 900`, '4A/P3/G'],
['lm phrase', `Severe LM stenosis. LAD, LCx and RCA normal. CAC 50`, '4B/P1'],
['adjective', `Mid LAD is mildly stenosed. LM, LCx, RCA normal. CAC 50`, '2/P1'],
['arrow', `LIMA → LAD: patent. SVG → OM: severely stenosed proximally. Native LAD severe disease. RCA normal. SIS 9`, '4A/P4/G'],
['D1 graft only', `SVG to D1 is patent. LAD: 70-99% stenosis in the mid segment. LCx normal. RCA normal. LM normal. CAC 300`, '4A/P2/G']
);
T.push(
['1',`Status post three-vessel CABG. The LIMA graft to the mid LAD is widely patent, as is the distal anastomosis. The saphenous vein graft to the first obtuse marginal is patent with mild (25-49%) stenosis in its mid body. The SVG to the posterior descending artery is occluded at its origin. The native coronary arteries are severely diseased. CAC not reported. Extensive plaque burden overall.`,'5/P4/G'],
['2',`Bypass grafts: LIMA to LAD patent. SVG to diagonal patent. SVG to OM2 patent. SVG to RPDA patent with 30% ostial stenosis.
Native vessels: Left main 80% stenosis. LAD occluded in the proximal segment. LCx 90% proximal stenosis. RCA occluded in the mid segment.
Agatston score 2450.`,'2/P4/G'],
['3',`LIMA to LAD and SVG to PDA are patent. No stenosis in either graft. The LCx is not grafted and has 70-99% stenosis in its proximal segment. Left main: mild stenosis. CAC 1100.`,'4A/P4/G'],
['4',`The LIMA is anastomosed to the mid LAD and is patent. The LAD beyond the anastomosis is small but patent. Native proximal LAD: 100% occluded. RCA: patent stent, no in-stent restenosis. LCx: minimal stenosis. LM: no stenosis. CAC 980`,'1/P?/S/G'],
['5',`SVG to RCA: moderate stenosis (50-69%) at the distal anastomosis. LIMA to LAD: patent. LM, LCx: normal. CAC 640.`,'3/P3/G'],
['6',`No bypass grafts. LAD: moderate stenosis. LM, LCx, RCA normal. CAC 200.`,'3/P2'],
['7',`Prior CABG. All grafts are patent. Native three vessel disease with severe stenosis of the LAD, LCx and RCA. LM normal. CAC 1300`,'4B/P4/G'],
['8',`Patent LIMA-LAD and SVG-OM. SVG-PDA has severe stenosis in the mid graft. LM and proximal native vessels are heavily diseased with occlusion of the RCA. CAC 1700`,'4A/P4/G'],
['9',`The LIMA to LAD graft is atretic. LAD: 25-49% stenosis. LM, LCx and RCA: no stenosis. CAC 500.`,'2/P3/G'],
['10',`Radial artery graft to OM1 is patent. LIMA to LAD is patent. RIMA to RCA is patent. Distal LAD has 70% stenosis. Severe left main disease. CAC 800`,'4A/P3/G'],
['11',`SVG to OM1 and OM2 (sequential) is patent. LIMA to the LAD is patent. RCA is nondominant with moderate stenosis. LM occluded. CAC 1050.`,'3/P4/G'],
['12',`Native LAD is occluded proximally with patent LIMA to LAD. LCx has mild stenosis. RCA has minimal stenosis. LM normal. CAC 350`,'2/P3/G']
);
T.push(['adj before graft', `Occluded SVG to RCA with patent LIMA to LAD. LM and LCx normal. CAC 600`, '5/P3/G'],
['adj before two', `Patent LIMA to LAD and SVG to OM1. RCA: 25-49% stenosis. Severe left main stenosis. CAC 600`, '2/P3/G']);
let bad = 0;
for (const [n, t, exp] of T) {
  const a = auto(t); const g = a.code; const ok = exp === null || g === exp;
  if (!ok || process.argv[2] === n) { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, '| got', g, '| want', exp, '\n    ', JSON.stringify(Object.fromEntries(C.VESSELS.map(k => [k, a.r.v[k].cat]))), 'cac', a.r.cac, 'sis', a.r.sis, 'vis', a.r.visual, 'n', a.r.n, 'hrp', a.r.hrp, a.r.hrpStated, 'ffr', a.r.ffr, a.r.ffrQual, 'plq', a.r.plaque, 'e', a.r.eWhat); }
  if (exp === null) console.log('info', n, g, a.r.v.LAD, a.s.miss);
}
console.log(T.length - bad, 'of', T.length, 'passed');
module.exports = { auto };
