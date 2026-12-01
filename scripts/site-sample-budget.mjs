export function assertSiteSample(index, release) {
  if (release?.buildMode !== 'sample') throw Error('The open-source checkout requires a sample release')
  const ids = index?.items?.map(item => item.entryId)
  if (!ids?.length || ids.length > 6 || ids.some(id => typeof id !== 'string' || !id) ||
      new Set(ids).size !== ids.length) throw Error('Expected one to six unique site sample entries')
  if (release.counts?.approvedEntries !== ids.length || release.releaseId !== index.releaseId) {
    throw Error('Site sample count or release identity mismatch')
  }
}
