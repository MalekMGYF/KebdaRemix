import rawAssets from './offline-assets.json';

export type OfflineAssetKind = 'model' | 'sfx' | 'blip' | 'music';

export type OfflineAssetId =
  | 'model_fino'
  | 'model_tuktuk'
  | 'model_street'
  | 'sfx_ambience'
  | 'sfx_sizzle_loop'
  | 'sfx_tuktuk_horn'
  | 'sfx_cha_ching'
  | 'sfx_raw_sizzle_burst'
  | 'sfx_knife_slice'
  | 'sfx_bag_rustle'
  | 'sfx_liquid_pour'
  | 'sfx_tahina_squish'
  | 'sfx_soda_pop_fizz'
  | 'blip_1'
  | 'blip_2'
  | 'music_afroto_kebda'
  | 'music_om_kolthom'
  | 'music_george_wasoof'
  | 'music_el_hob'
  | 'menu_groove';

export interface OfflineAssetEntry {
  id: OfflineAssetId;
  kind: OfflineAssetKind;
  local: string;
  remote: string;
}

export const OFFLINE_CACHE_NAME = 'kebda-master-offline-v3';

export const OFFLINE_ASSETS: readonly OfflineAssetEntry[] = rawAssets as OfflineAssetEntry[];

export const OFFLINE_ASSET_BY_ID: Record<OfflineAssetId, OfflineAssetEntry> =
  OFFLINE_ASSETS.reduce(
    (acc, entry) => {
      acc[entry.id] = entry;
      return acc;
    },
    {} as Record<OfflineAssetId, OfflineAssetEntry>,
  );

export function getOfflineAsset(id: OfflineAssetId): OfflineAssetEntry {
  return OFFLINE_ASSET_BY_ID[id];
}
