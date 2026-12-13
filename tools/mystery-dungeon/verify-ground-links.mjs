/** Cross-check imported destination references before registering them on server. */
export function verifyGroundLinks(links, terrains, markers) {
  if (links?.version !== 1 || !Array.isArray(links.links))
    throw new Error('Invalid PMDO link manifest');
  const verified=[];
  for (const link of links.links) {
    const source=terrains[link.from], destination=terrains[link.to];
    const entrances=markers[link.to]?.entryMarkers;
    const marker=entrances?.find(item=>item.id===link.entry);
    if (!source || !destination || !marker || !link.portal ||
        marker.x !== link.arrival?.x || marker.y !== link.arrival?.y ||
        !Number.isSafeInteger(marker.x) || !Number.isSafeInteger(marker.y) ||
        marker.x < 0 || marker.y < 0 || marker.x >= destination.width || marker.y >= destination.height ||
        destination.tags[marker.y*destination.width+marker.x] !== 0)
      throw new Error(`Invalid PMDO arrival: ${link.from}/${link.portal}`);
    verified.push(link);
  }
  return verified;
}
