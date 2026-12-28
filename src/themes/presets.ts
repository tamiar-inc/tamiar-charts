// Made by scripts/presets.ts from the colors of ggsci; see THIRD-PARTY.md.
import type { Preset } from '../core/theme.ts'

const colorOther = { light: '#8b8b94', dark: '#7c7c86' } as const

/** GitHub Primer. The default. */
export const primer = {
  color1: { light: '#006edb', dark: '#006edb' },
  color2: { light: '#eb670f', dark: '#eb670f' },
  color3: { light: '#df0c24', dark: '#df0c24' },
  color4: { light: '#179b9b', dark: '#179b9b' },
  color5: { light: '#30a147', dark: '#30a147' },
  color6: { light: '#894ceb', dark: '#894ceb' },
  color7: { light: '#b88700', dark: '#b88700' },
  color8: { light: '#ce2c85', dark: '#ce2c85' },
  colorOther,
} satisfies Preset

/** Nature Reviews Cancer. */
export const npg = {
  color1: { light: '#e64b35', dark: '#e64b35' },
  color2: { light: '#2da2bb', dark: '#4dbbd5' },
  color3: { light: '#00a087', dark: '#00a087' },
  color4: { light: '#3c5488', dark: '#4b6499' },
  color5: { light: '#d37e63', dark: '#f39b7f' },
  color6: { light: '#8491b4', dark: '#8491b4' },
  color7: { light: '#61a092', dark: '#91d1c2' },
  color8: { light: '#dc0000', dark: '#dc0000' },
  colorOther,
} satisfies Preset

/** Science. */
export const aaas = {
  color1: { light: '#3b4992', dark: '#4f60ab' },
  color2: { light: '#ee0000', dark: '#ee0000' },
  color3: { light: '#008b45', dark: '#008b45' },
  color4: { light: '#631879', dark: '#8e46a6' },
  color5: { light: '#008280', dark: '#008280' },
  color6: { light: '#bb0021', dark: '#c6192a' },
  color7: { light: '#5f559b', dark: '#6f66ad' },
  color8: { light: '#a20056', dark: '#ba2769' },
  colorOther,
} satisfies Preset

/** The New England Journal of Medicine. */
export const nejm = {
  color1: { light: '#bc3c29', dark: '#bc3c29' },
  color2: { light: '#0072b5', dark: '#0072b5' },
  color3: { light: '#d87e19', dark: '#e18727' },
  color4: { light: '#20854e', dark: '#20854e' },
  color5: { light: '#7876b1', dark: '#7876b1' },
  color6: { light: '#6f99ad', dark: '#6f99ad' },
  color7: { light: '#b19046', dark: '#ffdc91' },
  color8: { light: '#ee4c97', dark: '#ee4c97' },
  colorOther,
} satisfies Preset

/** Lancet Oncology. */
export const lancet = {
  color1: { light: '#00468b', dark: '#2966ad' },
  color2: { light: '#ed0000', dark: '#ed0000' },
  color3: { light: '#35aa34', dark: '#42b540' },
  color4: { light: '#0099b4', dark: '#0099b4' },
  color5: { light: '#925e9f', dark: '#925e9f' },
  color6: { light: '#cc8265', dark: '#fdaf91' },
  color7: { light: '#ad002a', dark: '#c1253a' },
  color8: { light: '#8d9696', dark: '#adb6b6' },
  colorOther,
} satisfies Preset

/** The Journal of the American Medical Association. */
export const jama = {
  color1: { light: '#374e55', dark: '#516970' },
  color2: { light: '#d18235', dark: '#df8f44' },
  color3: { light: '#05a0d4', dark: '#00a1d5' },
  color4: { light: '#b24745', dark: '#b24745' },
  color5: { light: '#6a9f88', dark: '#79af97' },
  color6: { light: '#6a6599', dark: '#6a6599' },
  color7: { light: '#80796b', dark: '#80796b' },
  colorOther,
} satisfies Preset

/** BMJ. */
export const bmj = {
  color1: { light: '#2a6ebb', dark: '#2a6ebb' },
  color2: { light: '#c28a03', dark: '#f0ab00' },
  color3: { light: '#c50084', dark: '#c50084' },
  color4: { light: '#7d5cc6', dark: '#7d5cc6' },
  color5: { light: '#e37222', dark: '#e37222' },
  color6: { light: '#56a800', dark: '#69be28' },
  color7: { light: '#08a69d', dark: '#00b2a9' },
  color8: { light: '#cd202c', dark: '#cd202c' },
  colorOther,
} satisfies Preset

/** Journal of Clinical Oncology. */
export const jco = {
  color1: { light: '#0073c2', dark: '#0073c2' },
  color2: { light: '#b49008', dark: '#efc000' },
  color3: { light: '#868686', dark: '#868686' },
  color4: { light: '#cd534c', dark: '#cd534c' },
  color5: { light: '#6c97cc', dark: '#7aa6dc' },
  color6: { light: '#003c67', dark: '#346896' },
  color7: { light: '#8f7700', dark: '#8f7700' },
  color8: { light: '#3b3b3b', dark: '#656565' },
  colorOther,
} satisfies Preset

/** Frontiers. */
export const frontiers = {
  color1: { light: '#d51317', dark: '#d51317' },
  color2: { light: '#d68007', dark: '#f39200' },
  color3: { light: '#a79506', dark: '#efd500' },
  color4: { light: '#7ba103', dark: '#95c11f' },
  color5: { light: '#007b3d', dark: '#007b3d' },
  color6: { light: '#09a5aa', dark: '#31b7bc' },
  color7: { light: '#0094cd', dark: '#0094cd' },
  color8: { light: '#164194', dark: '#3562b8' },
  colorOther,
} satisfies Preset

/** Chromosomes of the UCSC Genome Browser. */
export const ucscgb = {
  color1: { light: '#ff0000', dark: '#ff0000' },
  color2: { light: '#d78000', dark: '#ff9900' },
  color3: { light: '#b59004', dark: '#ffcc00' },
  color4: { light: '#0aad08', dark: '#00ff00' },
  color5: { light: '#5f92f7', dark: '#6699ff' },
  color6: { light: '#cc33ff', dark: '#cc33ff' },
  color7: { light: '#949415', dark: '#99991e' },
  color8: { light: '#949494', dark: '#999999' },
  colorOther,
} satisfies Preset

/** Chromosomes of the Integrative Genomics Viewer. */
export const igv = {
  color1: { light: '#5050ff', dark: '#5050ff' },
  color2: { light: '#ce3d32', dark: '#ce3d32' },
  color3: { light: '#749b58', dark: '#749b58' },
  color4: { light: '#a19633', dark: '#f0e685' },
  color5: { light: '#466983', dark: '#466983' },
  color6: { light: '#ba6338', dark: '#ba6338' },
  color7: { light: '#489dc8', dark: '#5db1dd' },
  color8: { light: '#802268', dark: '#a04185' },
  colorOther,
} satisfies Preset

/** Integrative Genomics Viewer, two colors. */
export const igvAlternating = {
  color1: { light: '#5773cc', dark: '#5773cc' },
  color2: { light: '#c18b00', dark: '#ffb900' },
  colorOther,
} satisfies Preset

/** LocusZoom. */
export const locuszoom = {
  color1: { light: '#d43f3a', dark: '#d43f3a' },
  color2: { light: '#ce8500', dark: '#eea236' },
  color3: { light: '#4ba74c', dark: '#5cb85c' },
  color4: { light: '#27a1c2', dark: '#46b8da' },
  color5: { light: '#357ebd', dark: '#357ebd' },
  color6: { light: '#9632b8', dark: '#9936bb' },
  color7: { light: '#949494', dark: '#b8b8b8' },
  colorOther,
} satisfies Preset

/** Hallmarks of Cancer, by Hanahan and Weinberg. */
export const cosmic = {
  color1: { light: '#2e2a2b', dark: '#686364' },
  color2: { light: '#cf4e9c', dark: '#cf4e9c' },
  color3: { light: '#8c57a2', dark: '#8c57a2' },
  color4: { light: '#358db9', dark: '#358db9' },
  color5: { light: '#82581f', dark: '#865c23' },
  color6: { light: '#2f509e', dark: '#3f62b1' },
  color7: { light: '#e5614c', dark: '#e5614c' },
  color8: { light: '#8c969c', dark: '#97a1a7' },
  colorOther,
} satisfies Preset

/** Hallmarks of Cancer, by COSMIC. */
export const cosmicDark = {
  color1: { light: '#171717', dark: '#656565' },
  color2: { light: '#7d0226', dark: '#af3c4d' },
  color3: { light: '#300049', dark: '#7d529c' },
  color4: { light: '#165459', dark: '#326d72' },
  color5: { light: '#3f2327', dark: '#846367' },
  color6: { light: '#0b1948', dark: '#4d6399' },
  color7: { light: '#e71012', dark: '#e71012' },
  color8: { light: '#555555', dark: '#757575' },
  colorOther,
} satisfies Preset

/** Mutational signatures, by COSMIC. */
export const cosmicSignature = {
  color1: { light: '#389ecb', dark: '#5abceb' },
  color2: { light: '#050708', dark: '#616567' },
  color3: { light: '#d33c32', dark: '#d33c32' },
  color4: { light: '#959495', dark: '#cbcacb' },
  color5: { light: '#7f9f44', dark: '#abcd72' },
  color6: { light: '#9c817e', dark: '#edcfcc' },
  colorOther,
} satisfies Preset

/** D3, category10. The first 8 of category20 are the same. */
export const d3 = {
  color1: { light: '#1f77b4', dark: '#1f77b4' },
  color2: { light: '#ea7300', dark: '#ff7f0e' },
  color3: { light: '#2ca02c', dark: '#2ca02c' },
  color4: { light: '#d62728', dark: '#d62728' },
  color5: { light: '#9467bd', dark: '#9467bd' },
  color6: { light: '#8c564b', dark: '#8d574c' },
  color7: { light: '#da6fba', dark: '#e377c2' },
  color8: { light: '#7f7f7f', dark: '#7f7f7f' },
  colorOther,
} satisfies Preset

/** D3, category20b. */
export const d3Category20b = {
  color1: { light: '#393b79', dark: '#5a5fa1' },
  color2: { light: '#637939', dark: '#637939' },
  color3: { light: '#8c6d31', dark: '#8c6d31' },
  color4: { light: '#843c39', dark: '#994f4b' },
  color5: { light: '#7b4173', dark: '#8b5083' },
  color6: { light: '#5254a3', dark: '#666abb' },
  color7: { light: '#889d4d', dark: '#8ca252' },
  color8: { light: '#b09229', dark: '#bd9e39' },
  colorOther,
} satisfies Preset

/** D3, category20c. */
export const d3Category20c = {
  color1: { light: '#3182bd', dark: '#3182bd' },
  color2: { light: '#e6550d', dark: '#e6550d' },
  color3: { light: '#31a354', dark: '#31a354' },
  color4: { light: '#756bb1', dark: '#756bb1' },
  color5: { light: '#636363', dark: '#656565' },
  color6: { light: '#599cc3', dark: '#6baed6' },
  color7: { light: '#e5771e', dark: '#fd8d3c' },
  color8: { light: '#429146', dark: '#74c476' },
  colorOther,
} satisfies Preset

/** Observable. */
export const observable = {
  color1: { light: '#4269d0', dark: '#4269d0' },
  color2: { light: '#bf8c04', dark: '#efb118' },
  color3: { light: '#f46853', dark: '#ff725c' },
  color4: { light: '#49a490', dark: '#6cc5b0' },
  color5: { light: '#3ca951', dark: '#3ca951' },
  color6: { light: '#e16f9d', dark: '#ff8ab7' },
  color7: { light: '#a463f2', dark: '#a463f2' },
  color8: { light: '#7496ce', dark: '#97bbf5' },
  colorOther,
} satisfies Preset

/** Atlassian Design System. */
export const atlassian = {
  color1: { light: '#4688ec', dark: '#4688ec' },
  color2: { light: '#72a318', dark: '#94c748' },
  color3: { light: '#c174eb', dark: '#c97cf4' },
  color4: { light: '#cc8601', dark: '#fca700' },
  color5: { light: '#1558bc', dark: '#2061c6' },
  color6: { light: '#964ac0', dark: '#964ac0' },
  color7: { light: '#2aa0c4', dark: '#42b2d7' },
  color8: { light: '#e06c00', dark: '#e06c00' },
  colorOther,
} satisfies Preset

/** Flat UI. */
export const flatui = {
  color1: { light: '#c0392b', dark: '#c0392b' },
  color2: { light: '#d35400', dark: '#d35400' },
  color3: { light: '#d08405', dark: '#f39c12' },
  color4: { light: '#20aa5c', dark: '#27ae60' },
  color5: { light: '#16a085', dark: '#16a085' },
  color6: { light: '#2980b9', dark: '#2980b9' },
  color7: { light: '#8e44ad', dark: '#8e44ad' },
  color8: { light: '#2c3e50', dark: '#53677a' },
  colorOther,
} satisfies Preset

/** Flat UI, by Erigon. */
export const flatuiFlattastic = {
  color1: { light: '#da4453', dark: '#da4453' },
  color2: { light: '#e95546', dark: '#e95546' },
  color3: { light: '#c38a1e', dark: '#f6ba59' },
  color4: { light: '#6ea345', dark: '#8bc163' },
  color5: { light: '#0ba88a', dark: '#34bc9d' },
  color6: { light: '#25a1c6', dark: '#3bb0d6' },
  color7: { light: '#4b8ad6', dark: '#4b8ad6' },
  color8: { light: '#977bd5', dark: '#977bd5' },
  colorOther,
} satisfies Preset

/** Flat UI, by Kate Hoolahan. */
export const flatuiAussie = {
  color1: { light: '#b49002', dark: '#f9ca24' },
  color2: { light: '#d97f03', dark: '#f0932b' },
  color3: { light: '#eb4d4b', dark: '#eb4d4b' },
  color4: { light: '#5fa541', dark: '#6ab04c' },
  color5: { light: '#789b9d', dark: '#c7ecee' },
  color6: { light: '#1da4b1', dark: '#22a6b3' },
  color7: { light: '#be2edd', dark: '#be2edd' },
  color8: { light: '#4834d4', dark: '#564bea' },
  colorOther,
} satisfies Preset

/** University of Chicago. */
export const uchicago = {
  color1: { light: '#800000', dark: '#b13c30' },
  color2: { light: '#767676', dark: '#767676' },
  color3: { light: '#d18302', dark: '#ffa319' },
  color4: { light: '#8a9045', dark: '#8a9045' },
  color5: { light: '#155f83', dark: '#246b8f' },
  color6: { light: '#c16622', dark: '#c16622' },
  color7: { light: '#8f3931', dark: '#ae554b' },
  color8: { light: '#58593f', dark: '#65664c' },
  colorOther,
} satisfies Preset

/** University of Chicago, light. */
export const uchicagoLight = {
  color1: { light: '#800000', dark: '#b13c30' },
  color2: { light: '#95958e', dark: '#d6d6ce' },
  color3: { light: '#ca8604', dark: '#ffb547' },
  color4: { light: '#949865', dark: '#adb17d' },
  color5: { light: '#5b8fa8', dark: '#5b8fa8' },
  color6: { light: '#c58656', dark: '#d49464' },
  color7: { light: '#b1746f', dark: '#b1746f' },
  color8: { light: '#868775', dark: '#8a8b79' },
  colorOther,
} satisfies Preset

/** University of Chicago, dark. */
export const uchicagoDark = {
  color1: { light: '#800000', dark: '#b13c30' },
  color2: { light: '#767676', dark: '#767676' },
  color3: { light: '#cc8214', dark: '#cc8214' },
  color4: { light: '#616530', dark: '#646833' },
  color5: { light: '#0f425c', dark: '#3a6a86' },
  color6: { light: '#9a5324', dark: '#9a5324' },
  color7: { light: '#642822', dark: '#9a5951' },
  color8: { light: '#3e3e23', dark: '#707154' },
  colorOther,
} satisfies Preset

/** The Simpsons. */
export const simpsons = {
  color1: { light: '#b19103', dark: '#fed439' },
  color2: { light: '#6c95dc', dark: '#709ae1' },
  color3: { light: '#8a9197', dark: '#8a9197' },
  color4: { light: '#b18f62', dark: '#d2af81' },
  color5: { light: '#f36b3d', dark: '#fd7446' },
  color6: { light: '#8e9b5c', dark: '#d5e4a2' },
  color7: { light: '#197ec0', dark: '#197ec0' },
  color8: { light: '#e85433', dark: '#f05c3b' },
  colorOther,
} satisfies Preset

/** Futurama. */
export const futurama = {
  color1: { light: '#f56b01', dark: '#ff6f00' },
  color2: { light: '#c71000', dark: '#c91403' },
  color3: { light: '#008ea0', dark: '#008ea0' },
  color4: { light: '#8a4198', dark: '#90479e' },
  color5: { light: '#5a9599', dark: '#5a9599' },
  color6: { light: '#fc6046', dark: '#ff6348' },
  color7: { light: '#267e88', dark: '#84d7e1' },
  color8: { light: '#dc7689', dark: '#ff95a8' },
  colorOther,
} satisfies Preset

/** Rick and Morty. */
export const rickandmorty = {
  color1: { light: '#999a05', dark: '#fafd7c' },
  color2: { light: '#82491e', dark: '#91572d' },
  color3: { light: '#24325f', dark: '#526394' },
  color4: { light: '#709baf', dark: '#b7e4f9' },
  color5: { light: '#f96266', dark: '#fb6467' },
  color6: { light: '#526e2d', dark: '#526e2d' },
  color7: { light: '#e560d5', dark: '#e762d7' },
  color8: { light: '#d4802d', dark: '#e89242' },
  colorOther,
} satisfies Preset

/** Star Trek. */
export const startrek = {
  color1: { light: '#cc0c00', dark: '#cc0c00' },
  color2: { light: '#5c88da', dark: '#5c88da' },
  color3: { light: '#72a306', dark: '#84bd00' },
  color4: { light: '#b39008', dark: '#ffcd00' },
  color5: { light: '#7c878e', dark: '#7c878e' },
  color6: { light: '#06a1c9', dark: '#00b5e2' },
  color7: { light: '#06a963', dark: '#00af66' },
  colorOther,
} satisfies Preset

/** Tron Legacy. */
export const tron = {
  color1: { light: '#ff410d', dark: '#ff410d' },
  color2: { light: '#1ca2be', dark: '#6ee2ff' },
  color3: { light: '#b88f00', dark: '#f7c530' },
  color4: { light: '#6ea333', dark: '#95cc5e' },
  color5: { light: '#89979d', dark: '#d0dfe6' },
  color6: { light: '#d28305', dark: '#f79d1e' },
  color7: { light: '#748aa6', dark: '#748aa6' },
  colorOther,
} satisfies Preset
