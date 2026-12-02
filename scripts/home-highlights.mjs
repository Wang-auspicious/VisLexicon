import COLLECTIONS from '../src/data/collections.js'
import { selectCuratorPicks, selectHeatRanked, selectRecentlyChecked } from '../src/lib/curation-selectors.js'

export function selectHomeHighlights(items) {
  return [...selectCuratorPicks(items, 3), ...selectHeatRanked(items, COLLECTIONS, 7), ...selectRecentlyChecked(items, 6)]
    .map(row => row.item ?? row)
}
